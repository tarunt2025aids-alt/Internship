const TASKS_API = '/api/tasks'
const FILES_API = '/api/files'
const AUTH_API = '/api/auth'
const USERS_API = '/api/users'
const WORKSPACE_API = '/api/workspace'

function isApiTask(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    /^[a-f\d]{24}$/i.test(value.id) &&
    typeof value.title === 'string' &&
    value.title.trim().length > 0 &&
    value.title.length <= 240 &&
    typeof value.completed === 'boolean'
  )
}

async function requestApi(
  endpoint,
  { method = 'GET', body, signal, allowUnauthorized = false } = {},
) {
  const isFormData = body instanceof FormData
  const response = await fetch(endpoint, {
    method,
    signal,
    credentials: 'same-origin',
    ...(body && !isFormData
      ? {
          headers: { 'Content-Type': 'application/json' },
        }
      : {}),
    ...(body ? { body: isFormData ? body : JSON.stringify(body) } : {}),
  })

  if (!response.ok) {
    if (allowUnauthorized && response.status === 401) {
      return null
    }

    const contentType = response.headers.get('content-type') || ''
    if (contentType.includes('application/json')) {
      const payload = await response.json()
      if (typeof payload.error === 'string') {
        throw new Error(payload.error)
      }
    }
    throw new Error(`API request to ${endpoint} returned ${response.status}.`)
  }

  if (response.status === 204) {
    return null
  }

  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('Tasks API did not return JSON.')
  }

  return response.json()
}

function requestTasksApi(path, options) {
  return requestApi(`${TASKS_API}${path}`, options)
}

function requestFilesApi(path, options) {
  return requestApi(`${FILES_API}${path}`, options)
}

function isApiUser(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    /^[a-f\d]{24}$/i.test(value.id) &&
    typeof value.name === 'string' &&
    typeof value.email === 'string' &&
    ['admin', 'member'].includes(value.role) &&
    typeof value.createdAt === 'string'
  )
}

function assertApiUser(value, action) {
  if (!isApiUser(value)) {
    throw new Error(`Authentication API returned an invalid user after ${action}.`)
  }
  return value
}

export async function getCurrentUser({ signal } = {}) {
  const result = await requestApi(`${AUTH_API}/me`, {
    signal,
    allowUnauthorized: true,
  })
  if (result === null) {
    return null
  }
  return assertApiUser(result.user, 'loading the session')
}

export async function register(credentials) {
  const result = await requestApi(`${AUTH_API}/register`, {
    method: 'POST',
    body: credentials,
  })
  return assertApiUser(result.user, 'registering')
}

export async function login(credentials) {
  const result = await requestApi(`${AUTH_API}/login`, {
    method: 'POST',
    body: credentials,
  })
  return assertApiUser(result.user, 'signing in')
}

export async function logout() {
  await requestApi(`${AUTH_API}/logout`, { method: 'POST' })
}

export async function getUsers({ signal } = {}) {
  const users = await requestApi(USERS_API, { signal })
  if (!Array.isArray(users) || !users.every(isApiUser)) {
    throw new Error('Users API returned an invalid response.')
  }
  return users
}

export async function updateUserRole(userId, role) {
  const user = await requestApi(`${USERS_API}/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    body: { role },
  })
  return assertApiUser(user, 'updating a user role')
}

export async function summarizeTask(text) {
  const result = await requestApi('/api/ai/summarize', {
    method: 'POST',
    body: { text },
  })
  if (
    result === null ||
    typeof result !== 'object' ||
    typeof result.summary !== 'string' ||
    !result.summary.trim()
  ) {
    throw new Error('Summarizer API returned an invalid response.')
  }
  return result.summary
}

export function isWorkspaceActivity(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    /^[a-f\d]{24}$/i.test(value.id) &&
    typeof value.type === 'string' &&
    typeof value.actorId === 'string' &&
    /^[a-f\d]{24}$/i.test(value.actorId) &&
    typeof value.actorName === 'string' &&
    typeof value.summary === 'string' &&
    typeof value.createdAt === 'string' &&
    !Number.isNaN(Date.parse(value.createdAt))
  )
}

export function isWorkspaceChatMessage(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    /^[a-f\d]{24}$/i.test(value.id) &&
    typeof value.senderId === 'string' &&
    /^[a-f\d]{24}$/i.test(value.senderId) &&
    typeof value.senderName === 'string' &&
    typeof value.text === 'string' &&
    value.text.length > 0 &&
    value.text.length <= 2000 &&
    typeof value.createdAt === 'string' &&
    !Number.isNaN(Date.parse(value.createdAt))
  )
}

export async function getWorkspaceActivity({ signal } = {}) {
  const records = await requestApi(`${WORKSPACE_API}/activity?limit=50`, { signal })
  if (!Array.isArray(records) || !records.every(isWorkspaceActivity)) {
    throw new Error('Workspace activity API returned an invalid response.')
  }
  return records
}

export async function getWorkspaceChatMessages({ signal } = {}) {
  const records = await requestApi(`${WORKSPACE_API}/chat/messages?limit=50`, { signal })
  if (!Array.isArray(records) || !records.every(isWorkspaceChatMessage)) {
    throw new Error('Workspace chat API returned an invalid response.')
  }
  return records
}

export async function getTasks({ signal } = {}) {
  const tasks = await requestTasksApi('', { signal })
  if (!Array.isArray(tasks) || !tasks.every(isApiTask)) {
    throw new Error('Tasks API returned an invalid response.')
  }

  return tasks
}

export async function createTask(title) {
  const task = await requestTasksApi('', {
    method: 'POST',
    body: { title, completed: false },
  })

  if (!isApiTask(task)) {
    throw new Error('Tasks API returned an invalid task after creating it.')
  }

  return task
}

export async function updateTask(task) {
  const updatedTask = await requestTasksApi(`/${encodeURIComponent(task.id)}`, {
    method: 'PUT',
    body: {
      title: task.title,
      completed: task.completed,
    },
  })

  if (!isApiTask(updatedTask)) {
    throw new Error('Tasks API returned an invalid task after updating it.')
  }

  return updatedTask
}

export async function deleteTask(taskId) {
  await requestTasksApi(`/${encodeURIComponent(taskId)}`, { method: 'DELETE' })
}

function isApiFile(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    /^[a-f\d]{24}$/i.test(value.id) &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    value.name.length <= 240 &&
    typeof value.url === 'string' &&
    typeof value.format === 'string' &&
    typeof value.bytes === 'number' &&
    typeof value.contentType === 'string' &&
    typeof value.createdAt === 'string'
  )
}

export async function getFiles({ signal } = {}) {
  const files = await requestFilesApi('', { signal })
  if (!Array.isArray(files) || !files.every(isApiFile)) {
    throw new Error('Files API returned an invalid response.')
  }
  return files
}

export async function uploadFile(file) {
  const formData = new FormData()
  formData.append('file', file)
  const uploadedFile = await requestFilesApi('', { method: 'POST', body: formData })
  if (!isApiFile(uploadedFile)) {
    throw new Error('Files API returned an invalid file after uploading it.')
  }
  return uploadedFile
}

export async function updateFile(fileId, name) {
  const updatedFile = await requestFilesApi(`/${encodeURIComponent(fileId)}`, {
    method: 'PUT',
    body: { name },
  })
  if (!isApiFile(updatedFile)) {
    throw new Error('Files API returned an invalid file after updating it.')
  }
  return updatedFile
}

export async function deleteFile(fileId) {
  await requestFilesApi(`/${encodeURIComponent(fileId)}`, { method: 'DELETE' })
}

function isApiDocument(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    /^[a-f\d]{24}$/i.test(value.id) &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    typeof value.contentType === 'string' &&
    Number.isFinite(value.bytes) &&
    value.bytes > 0 &&
    Number.isInteger(value.chunkCount) &&
    value.chunkCount > 0 &&
    typeof value.createdAt === 'string' &&
    !Number.isNaN(Date.parse(value.createdAt))
  )
}

export async function getDocuments({ signal } = {}) {
  const documents = await requestApi('/api/documents', { signal })
  if (!Array.isArray(documents) || !documents.every(isApiDocument)) {
    throw new Error('Documents API returned an invalid response.')
  }
  return documents
}

export async function uploadDocument(file) {
  const formData = new FormData()
  formData.append('file', file)
  const document = await requestApi('/api/documents', { method: 'POST', body: formData })
  if (!isApiDocument(document)) {
    throw new Error('Documents API returned an invalid document after uploading it.')
  }
  return document
}

export async function askDocument(documentId, question) {
  const result = await requestApi(`/api/documents/${encodeURIComponent(documentId)}/ask`, {
    method: 'POST',
    body: { question },
  })
  if (
    result === null ||
    typeof result !== 'object' ||
    typeof result.answer !== 'string' ||
    !Array.isArray(result.sources) ||
    !result.sources.every((source) =>
      source !== null &&
      typeof source === 'object' &&
      typeof source.label === 'string' &&
      typeof source.excerpt === 'string',
    )
  ) {
    throw new Error('Documents API returned an invalid answer.')
  }
  return result
}

export async function deleteDocument(documentId) {
  await requestApi(`/api/documents/${encodeURIComponent(documentId)}`, { method: 'DELETE' })
}
