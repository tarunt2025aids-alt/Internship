const TASKS_API = '/api/tasks'
const FILES_API = '/api/files'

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

async function requestApi(endpoint, { method = 'GET', body, signal } = {}) {
  const isFormData = body instanceof FormData
  const response = await fetch(endpoint, {
    method,
    signal,
    ...(body && !isFormData
      ? {
          headers: { 'Content-Type': 'application/json' },
        }
      : {}),
    ...(body ? { body: isFormData ? body : JSON.stringify(body) } : {}),
  })

  if (!response.ok) {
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
