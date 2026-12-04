const TASKS_API = '/api/tasks'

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

async function requestTasksApi(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`${TASKS_API}${path}`, {
    method,
    signal,
    ...(body
      ? {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {}),
  })

  if (!response.ok) {
    throw new Error(`Tasks API returned ${response.status}.`)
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
