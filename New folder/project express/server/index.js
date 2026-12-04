import 'dotenv/config'
import express from 'express'
import { MongoClient, ObjectId } from 'mongodb'
import path from 'node:path'

const app = express()
const port = Number(process.env.PORT) || 3001
const mongoUri = process.env.MONGODB_URI
const databaseName = process.env.MONGODB_DB || 'pulse_ai'
const mongoClient = mongoUri ? new MongoClient(mongoUri) : null

app.use(express.json({ limit: '10kb' }))

function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

function parseTaskFields(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'A task object is required.')
  }

  const title = typeof body.title === 'string' ? body.title.trim() : ''
  if (!title || title.length > 240) {
    throw httpError(400, 'Task title must be between 1 and 240 characters.')
  }
  if (typeof body.completed !== 'boolean') {
    throw httpError(400, 'Task completed must be a boolean.')
  }

  return { title, completed: body.completed }
}

function parseTaskId(value) {
  if (!/^[a-f\d]{24}$/i.test(value)) {
    throw httpError(400, 'Task ID is invalid.')
  }
  return new ObjectId(value)
}

function serializeTask(task) {
  return {
    id: task._id.toString(),
    title: task.title,
    completed: task.completed,
  }
}

async function startServer() {
  if (!mongoUri || !mongoClient) {
    throw new Error('MONGODB_URI is required. Copy .env.example to .env and configure it.')
  }

  await mongoClient.connect()
  const tasks = mongoClient.db(databaseName).collection('tasks')

  app.get('/api/tasks', async (_request, response) => {
    const records = await tasks.find({}).sort({ createdAt: -1, _id: -1 }).toArray()
    response.json(records.map(serializeTask))
  })

  app.post('/api/tasks', async (request, response) => {
    const fields = parseTaskFields(request.body)
    const now = new Date()
    const record = { ...fields, createdAt: now, updatedAt: now }
    const result = await tasks.insertOne(record)
    response.status(201).json(serializeTask({ ...record, _id: result.insertedId }))
  })

  app.put('/api/tasks/:id', async (request, response) => {
    const id = parseTaskId(request.params.id)
    const fields = parseTaskFields(request.body)
    const result = await tasks.updateOne(
      { _id: id },
      { $set: { ...fields, updatedAt: new Date() } },
    )
    if (result.matchedCount === 0) {
      throw httpError(404, 'Task was not found.')
    }

    const updatedTask = await tasks.findOne({ _id: id })
    response.json(serializeTask(updatedTask))
  })

  app.delete('/api/tasks/:id', async (request, response) => {
    const id = parseTaskId(request.params.id)
    const result = await tasks.deleteOne({ _id: id })
    if (result.deletedCount === 0) {
      throw httpError(404, 'Task was not found.')
    }

    response.status(204).end()
  })

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API route was not found.' })
  })

  const distDirectory = path.resolve('dist')
  app.use(express.static(distDirectory))
  app.get(/^(?!\/api(?:\/|$)).*/, (_request, response, next) => {
    response.sendFile(path.join(distDirectory, 'index.html'), (error) => {
      if (error) {
        next(error)
      }
    })
  })

  app.use((error, _request, response, next) => {
    if (response.headersSent) {
      next(error)
      return
    }

    const status = Number.isInteger(error.status) ? error.status : 500
    if (status >= 500) {
      console.error('API request failed.', error)
    }
    response.status(status).json({
      error: status >= 500 ? 'Internal server error.' : error.message,
    })
  })

  const server = app.listen(port, () => {
    console.log(`Pulse AI API listening on http://localhost:${port}`)
  })

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close(() => {
        mongoClient.close().catch((error) => {
          console.error('Could not close the MongoDB connection cleanly.', error)
          process.exitCode = 1
        })
      })
    })
  }
}

startServer().catch(async (error) => {
  console.error('Could not start the Pulse AI API.', error)
  if (mongoClient) {
    await mongoClient.close()
  }
  process.exitCode = 1
})
