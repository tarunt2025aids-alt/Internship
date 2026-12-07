import 'dotenv/config'
import express from 'express'
import { MongoClient, ObjectId } from 'mongodb'
import { v2 as cloudinary } from 'cloudinary'
import multer from 'multer'
import path from 'node:path'

const app = express()
const port = Number(process.env.PORT) || 3001
const mongoUri = process.env.MONGODB_URI
const databaseName = process.env.MONGODB_DB || 'pulse_ai'
const mongoClient = mongoUri ? new MongoClient(mongoUri) : null
const cloudinaryConfig = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
}
const cloudinaryConfigured = Object.values(cloudinaryConfig).every(Boolean)
const uploadFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
})

app.use(express.json({ limit: '10kb' }))

if (cloudinaryConfigured) {
  cloudinary.config(cloudinaryConfig)
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

function requireCloudinaryConfig() {
  if (!cloudinaryConfigured) {
    throw httpError(503, 'Cloudinary is not configured on the server.')
  }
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

function parseFileName(value) {
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name || name.length > 240) {
    throw httpError(400, 'File name must be between 1 and 240 characters.')
  }
  return name
}

function parseFileId(value) {
  if (!/^[a-f\d]{24}$/i.test(value)) {
    throw httpError(400, 'File ID is invalid.')
  }
  return new ObjectId(value)
}

function serializeFile(file) {
  return {
    id: file._id.toString(),
    name: file.name,
    url: file.url,
    format: file.format,
    bytes: file.bytes,
    contentType: file.contentType,
    createdAt: file.createdAt.toISOString(),
    updatedAt: file.updatedAt.toISOString(),
  }
}

function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'pulse-ai',
        resource_type: 'auto',
        use_filename: true,
        unique_filename: true,
      },
      (error, result) => {
        if (error) {
          reject(error)
          return
        }
        if (!result) {
          reject(new Error('Cloudinary returned no upload result.'))
          return
        }
        resolve(result)
      },
    )
    stream.end(file.buffer)
  })
}

async function deleteFromCloudinary(publicId, resourceType) {
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
  })
  if (!['ok', 'not found'].includes(result.result)) {
    throw new Error('Cloudinary did not confirm the file deletion.')
  }
}

async function startServer() {
  if (!mongoUri || !mongoClient) {
    throw new Error('MONGODB_URI is required. Copy .env.example to .env and configure it.')
  }
  await mongoClient.connect()
  const database = mongoClient.db(databaseName)
  const tasks = database.collection('tasks')
  const files = database.collection('files')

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

  app.get('/api/files', async (_request, response) => {
    const records = await files.find({}).sort({ createdAt: -1, _id: -1 }).toArray()
    response.json(records.map(serializeFile))
  })

  app.post('/api/files', uploadFile.single('file'), async (request, response) => {
    if (!request.file) {
      throw httpError(400, 'A file is required.')
    }
    requireCloudinaryConfig()

    const name = parseFileName(request.file.originalname)
    const cloudFile = await uploadToCloudinary(request.file)
    if (
      typeof cloudFile.secure_url !== 'string' ||
      typeof cloudFile.public_id !== 'string' ||
      typeof cloudFile.resource_type !== 'string' ||
      !Number.isFinite(cloudFile.bytes)
    ) {
      throw new Error('Cloudinary returned incomplete file details.')
    }
    const now = new Date()
    const record = {
      name,
      url: cloudFile.secure_url,
      publicId: cloudFile.public_id,
      resourceType: cloudFile.resource_type,
      format: cloudFile.format || '',
      bytes: cloudFile.bytes,
      contentType: request.file.mimetype,
      createdAt: now,
      updatedAt: now,
    }

    try {
      const result = await files.insertOne(record)
      response.status(201).json(serializeFile({ ...record, _id: result.insertedId }))
    } catch (error) {
      try {
        await deleteFromCloudinary(record.publicId, record.resourceType)
      } catch (cleanupError) {
        console.error('Could not remove an unrecorded Cloudinary upload.', cleanupError)
      }
      throw error
    }
  })

  app.put('/api/files/:id', async (request, response) => {
    const id = parseFileId(request.params.id)
    const name = parseFileName(request.body?.name)
    const result = await files.updateOne(
      { _id: id },
      { $set: { name, updatedAt: new Date() } },
    )
    if (result.matchedCount === 0) {
      throw httpError(404, 'File was not found.')
    }

    const updatedFile = await files.findOne({ _id: id })
    response.json(serializeFile(updatedFile))
  })

  app.delete('/api/files/:id', async (request, response) => {
    const id = parseFileId(request.params.id)
    const file = await files.findOne({ _id: id })
    if (!file) {
      throw httpError(404, 'File was not found.')
    }
    requireCloudinaryConfig()

    await deleteFromCloudinary(file.publicId, file.resourceType)
    await files.deleteOne({ _id: id })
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

    const status = error instanceof multer.MulterError
      ? error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      : Number.isInteger(error.status) ? error.status : 500
    if (status >= 500) {
      console.error('API request failed.', error)
    }
    response.status(status).json({
      error: status >= 500
        ? 'Internal server error.'
        : error instanceof multer.MulterError
          ? error.code === 'LIMIT_FILE_SIZE'
            ? 'Files must be 10 MB or smaller.'
            : 'Only one file can be uploaded at a time.'
          : error.message,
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
