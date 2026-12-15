import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import * as mongodb from 'mongodb'
import { createServer } from 'node:net'
import { once } from 'node:events'

const origin = 'http://localhost:5173'
const adminEmail = 'admin@pulse.test'
const adminToken = 'test-bootstrap-token-with-at-least-32-characters'
const password = 'secure-test-password-2026'

const collections = new Map()
let api
let baseUrl
let nextMember = 1

function matches(document, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    const actual = document[key]
    return expected instanceof mongodb.ObjectId
      ? actual?.toString() === expected.toString()
      : actual === expected
  })
}

function applyUpdate(document, update) {
  for (const [key, value] of Object.entries(update.$setOnInsert || {})) {
    if (document[key] === undefined) document[key] = value
  }
  Object.assign(document, update.$set || {})
  for (const key of Object.keys(update.$unset || {})) delete document[key]
  for (const [key, value] of Object.entries(update.$inc || {})) {
    document[key] = (document[key] || 0) + value
  }
}

class MemoryCursor {
  constructor(documents) {
    this.documents = documents
    this.sortFields = {}
    this.limitCount = Infinity
  }

  sort(fields) {
    this.sortFields = fields
    return this
  }

  limit(count) {
    this.limitCount = count
    return this
  }

  async toArray() {
    return this.documents
      .slice()
      .sort((left, right) => {
        for (const [key, direction] of Object.entries(this.sortFields)) {
          const a = left[key] instanceof Date ? left[key].getTime() : String(left[key])
          const b = right[key] instanceof Date ? right[key].getTime() : String(right[key])
          if (a !== b) return (a < b ? -1 : 1) * direction
        }
        return 0
      })
      .slice(0, this.limitCount)
  }
}

class MemoryCollection {
  constructor(documents) {
    this.documents = documents
  }

  async createIndex() {}

  async findOne(filter, options = {}) {
    const document = this.documents.find((item) => matches(item, filter))
    if (!document) return null
    return options.projection?._id ? { _id: document._id } : document
  }

  find(filter = {}) {
    return new MemoryCursor(this.documents.filter((item) => matches(item, filter)))
  }

  async insertOne(document) {
    const inserted = { ...document, _id: new mongodb.ObjectId() }
    this.documents.push(inserted)
    return { insertedId: inserted._id }
  }

  async updateOne(filter, update, options = {}) {
    let document = this.documents.find((item) => matches(item, filter))
    if (!document && options.upsert) {
      document = { ...filter }
      this.documents.push(document)
      applyUpdate(document, update)
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 }
    }
    if (!document) return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 }
    applyUpdate(document, update)
    return { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 }
  }

  async deleteOne(filter) {
    const index = this.documents.findIndex((item) => matches(item, filter))
    if (index < 0) return { deletedCount: 0 }
    this.documents.splice(index, 1)
    return { deletedCount: 1 }
  }

  async countDocuments(filter = {}) {
    return this.documents.filter((item) => matches(item, filter)).length
  }
}

class MemoryMongoClient {
  async connect() {}

  db() {
    return {
      collection(name) {
        if (!collections.has(name)) collections.set(name, [])
        return new MemoryCollection(collections.get(name))
      },
    }
  }

  async close() {}
}

async function findAvailablePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
  return port
}

async function request(pathname, { cookie, ...options } = {}) {
  const headers = new Headers(options.headers)
  headers.set('origin', origin)
  if (cookie) headers.set('cookie', cookie)
  return fetch(`${baseUrl}${pathname}`, { ...options, headers })
}

async function register(email, extra = {}) {
  const response = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Pulse Test User',
      email,
      password,
      ...extra,
    }),
  })
  const body = await response.json()
  return {
    response,
    body,
    cookie: response.headers.get('set-cookie')?.split(';', 1)[0],
  }
}

async function waitForApi() {
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/tasks`)
      if (response.status === 401) return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
  throw new Error('API did not become ready.')
}

beforeAll(async () => {
  const port = await findAvailablePort()
  baseUrl = `http://127.0.0.1:${port}`
  Object.assign(process.env, {
    NODE_ENV: 'test',
    PORT: String(port),
    MONGODB_URI: 'mongodb://memory.test/pulse',
    MONGODB_DB: 'pulse_jest',
    AUTH_JWT_SECRET: 'jest-only-secret-that-is-at-least-32-bytes',
    ADMIN_EMAILS: adminEmail,
    ADMIN_BOOTSTRAP_TOKEN: adminToken,
    APP_ORIGIN: origin,
    CLOUDINARY_CLOUD_NAME: '',
    CLOUDINARY_API_KEY: '',
    CLOUDINARY_API_SECRET: '',
    OPENAI_API_KEY: '',
    OPENAI_EMBEDDING_MODEL: 'text-embedding-3-small',
    PINECONE_API_KEY: '',
    PINECONE_INDEX_HOST: '',
  })
  jest.unstable_mockModule('mongodb', () => ({
    ...mongodb,
    MongoClient: MemoryMongoClient,
  }))
  api = await import('./index.js')
  await waitForApi()
}, 60_000)

afterAll(async () => {
  if (api) await new Promise((resolve) => api.io.close(resolve))
})

beforeEach(() => {
  nextMember += 1
})

describe('authentication routes', () => {
  it('registers, returns the session, logs out, and rejects the revoked session', async () => {
    const email = `member${nextMember}@pulse.test`
    const { response, body, cookie } = await register(email)

    expect(response.status).toBe(201)
    expect(body.user).toMatchObject({ email, role: 'member' })
    expect(cookie).toMatch(/^pulse_auth=/)

    const current = await request('/api/auth/me', { cookie })
    expect(current.status).toBe(200)
    expect((await current.json()).user.email).toBe(email)

    const logout = await request('/api/auth/logout', { method: 'POST', cookie })
    expect(logout.status).toBe(204)

    const revoked = await request('/api/auth/me', { cookie })
    expect(revoked.status).toBe(401)
  })

  it('rejects duplicate accounts and invalid credentials', async () => {
    const email = `duplicate${nextMember}@pulse.test`
    await register(email)

    const duplicate = await request('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Duplicate', email, password }),
    })
    expect(duplicate.status).toBe(409)

    const login = await request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'incorrect-password' }),
    })
    expect(login.status).toBe(401)

    const validLogin = await request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    expect(validLogin.status).toBe(200)
    expect((await validLogin.json()).user.email).toBe(email)
    expect(validLogin.headers.get('set-cookie')).toMatch(/^pulse_auth=/)
  })
})

describe('task CRUD routes', () => {
  it('requires authentication and creates, reads, updates, and deletes a task', async () => {
    const denied = await request('/api/tasks')
    expect(denied.status).toBe(401)

    const { cookie } = await register(`tasks${nextMember}@pulse.test`)
    const create = await request('/api/tasks', {
      method: 'POST',
      cookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Review launch checklist', completed: false }),
    })
    expect(create.status).toBe(201)
    const task = await create.json()
    expect(task).toMatchObject({ title: 'Review launch checklist', completed: false })

    const list = await request('/api/tasks', { cookie })
    expect(list.status).toBe(200)
    expect(await list.json()).toContainEqual(task)

    const update = await request(`/api/tasks/${task.id}`, {
      method: 'PUT',
      cookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Launch checklist reviewed', completed: true }),
    })
    expect(update.status).toBe(200)
    expect(await update.json()).toMatchObject({
      id: task.id,
      title: 'Launch checklist reviewed',
      completed: true,
    })

    const remove = await request(`/api/tasks/${task.id}`, {
      method: 'DELETE',
      cookie,
    })
    expect(remove.status).toBe(204)

    const missing = await request(`/api/tasks/${task.id}`, {
      method: 'PUT',
      cookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Missing task', completed: false }),
    })
    expect(missing.status).toBe(404)
  })

  it('validates task fields and IDs', async () => {
    const { cookie } = await register(`validation${nextMember}@pulse.test`)
    const invalidTask = await request('/api/tasks', {
      method: 'POST',
      cookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: ' ', completed: 'false' }),
    })
    expect(invalidTask.status).toBe(400)

    const invalidId = await request('/api/tasks/not-an-object-id', {
      method: 'DELETE',
      cookie,
    })
    expect(invalidId.status).toBe(400)
  })
})

describe('file CRUD routes', () => {
  it('protects file listing and reports unavailable cloud storage for uploads', async () => {
    expect((await request('/api/files')).status).toBe(401)
    const { cookie } = await register(`files${nextMember}@pulse.test`)
    const list = await request('/api/files', { cookie })
    expect(list.status).toBe(200)
    expect(await list.json()).toEqual([])

    const form = new FormData()
    form.append('file', new Blob(['test file']), 'test.txt')
    const upload = await request('/api/files', {
      method: 'POST',
      cookie,
      body: form,
    })
    expect(upload.status).toBe(503)
  })
})

describe('document Q&A routes', () => {
  it('requires an authenticated account to list or upload documents', async () => {
    expect((await request('/api/documents')).status).toBe(401)

    const form = new FormData()
    form.append('file', new Blob(['A project plan with enough readable text.']), 'plan.txt')
    const deniedUpload = await request('/api/documents', { method: 'POST', body: form })
    expect(deniedUpload.status).toBe(401)
  })

  it('reports missing provider configuration without saving document data', async () => {
    const { cookie } = await register(`documents${nextMember}@pulse.test`)
    const form = new FormData()
    form.append(
      'file',
      new Blob(['A project plan with readable requirements, milestones, and delivery dates.']),
      'plan.txt',
    )
    const upload = await request('/api/documents', {
      method: 'POST',
      cookie,
      body: form,
    })
    expect(upload.status).toBe(503)
    expect((await upload.json()).error).toMatch(/OpenAI is not configured/)

    const list = await request('/api/documents', { cookie })
    expect(list.status).toBe(200)
    expect(await list.json()).toEqual([])
  })

  it('validates document identifiers and questions', async () => {
    const { cookie } = await register(`document-validation${nextMember}@pulse.test`)
    const invalidId = await request('/api/documents/not-an-object-id/ask', {
      method: 'POST',
      cookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'What is the delivery date?' }),
    })
    expect(invalidId.status).toBe(400)

    const invalidQuestion = await request(`/api/documents/${'a'.repeat(24)}/ask`, {
      method: 'POST',
      cookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'q'.repeat(1001) }),
    })
    expect(invalidQuestion.status).toBe(400)
  })

  it('only lists and answers documents owned by the signed-in user', async () => {
    const owner = await register(`document-owner${nextMember}@pulse.test`)
    const otherUser = await register(`document-other${nextMember}@pulse.test`)
    const documentId = new mongodb.ObjectId()
    collections.get('documents').push({
      _id: documentId,
      ownerId: new mongodb.ObjectId(owner.body.user.id),
      name: 'Private notes.txt',
      contentType: 'text/plain',
      bytes: 24,
      chunkCount: 1,
      createdAt: new Date(),
    })

    const ownerList = await request('/api/documents', { cookie: owner.cookie })
    expect(await ownerList.json()).toEqual([
      expect.objectContaining({ id: documentId.toString(), name: 'Private notes.txt' }),
    ])

    const otherList = await request('/api/documents', { cookie: otherUser.cookie })
    expect(await otherList.json()).toEqual([])

    const otherQuestion = await request(`/api/documents/${documentId.toString()}/ask`, {
      method: 'POST',
      cookie: otherUser.cookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'What is in this document?' }),
    })
    expect(otherQuestion.status).toBe(404)
  })
})

describe('admin user routes', () => {
  it('restricts user management and allows an admin to change another user role', async () => {
    const member = await register(`role${nextMember}@pulse.test`)
    const forbidden = await request('/api/users', { cookie: member.cookie })
    expect(forbidden.status).toBe(403)

    const admin = await register(adminEmail, { adminToken })
    expect(admin.response.status).toBe(201)
    expect(admin.body.user.role).toBe('admin')

    const list = await request('/api/users', { cookie: admin.cookie })
    expect(list.status).toBe(200)
    expect(await list.json()).toEqual(expect.arrayContaining([
      expect.objectContaining({ email: adminEmail, role: 'admin' }),
      expect.objectContaining({ email: `role${nextMember}@pulse.test`, role: 'member' }),
    ]))

    const target = member.body.user.id
    const promote = await request(`/api/users/${target}/role`, {
      method: 'PATCH',
      cookie: admin.cookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    })
    expect(promote.status).toBe(200)
    expect((await promote.json()).role).toBe('admin')

    const demoteSelf = await request(`/api/users/${admin.body.user.id}/role`, {
      method: 'PATCH',
      cookie: admin.cookie,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'member' }),
    })
    expect(demoteSelf.status).toBe(409)
  })
})
