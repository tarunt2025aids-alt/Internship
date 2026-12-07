import { useEffect, useMemo, useState } from 'react'
import {
  createTask as createApiTask,
  deleteFile as deleteApiFile,
  deleteTask as deleteApiTask,
  getFiles,
  getTasks,
  updateFile as updateApiFile,
  updateTask as updateApiTask,
  uploadFile as uploadApiFile,
} from './api.js'
import './App.css'

const ROUTES = ['tasks', 'files', 'analytics', 'settings']

function getRouteFromHash() {
  const route = window.location.hash.replace(/^#\/?/, '').split('/')[0]
  return ROUTES.includes(route) ? route : 'tasks'
}

function Icon({ name }) {
  if (name === 'files') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z" />
        <path d="M13 3v7h7M8 14h8M8 17h8" />
      </svg>
    )
  }

  if (name === 'tasks') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="4" width="16" height="17" rx="3" />
        <path d="M8 9h8M8 13h8M8 17h5M9 3v3M15 3v3" />
      </svg>
    )
  }

  if (name === 'analytics') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.4.8l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.8l-1.6.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.4-.8l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.8l1.6-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.7Z" />
    </svg>
  )
}

function StatCard({ label, value, note, icon, tone }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}>
        <Icon name={icon} />
      </div>
      <p>{label}</p>
      <strong>{value}</strong>
      <span>{note}</span>
    </article>
  )
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      className={`toggle ${checked ? 'toggle-on' : ''}`}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
    >
      <span />
    </button>
  )
}

function TasksPage({
  tasks,
  loadState,
  loadError,
  onRetry,
  onToggleTask,
  onCreateTask,
  onDeleteTask,
  operationBusy,
  operationError,
  showCompleted,
  compactView,
  taskSearch,
  onShowCompletedChange,
}) {
  const [formOpen, setFormOpen] = useState(false)
  const [newTaskTitle, setNewTaskTitle] = useState('')

  const visibleTasks = useMemo(() => {
    const query = taskSearch.trim().toLowerCase()

    return tasks.filter((task) => {
      const matchesStatus = showCompleted || !task.completed
      const matchesSearch = task.title.toLowerCase().includes(query)
      return matchesStatus && matchesSearch
    })
  }, [showCompleted, taskSearch, tasks])

  async function submitNewTask(event) {
    event.preventDefault()
    const title = newTaskTitle.trim()
    if (!title) {
      return
    }

    const created = await onCreateTask(title)
    if (created) {
      setNewTaskTitle('')
      setFormOpen(false)
    }
  }

  return (
    <>
      <section className="page-intro">
        <div>
          <p className="overline">YOUR TEAM, IN RHYTHM</p>
          <h1>Tasks</h1>
          <p className="page-subtitle">
            Keep the important work moving, one step at a time.
          </p>
        </div>
        <button
          className="primary-button"
          type="button"
          onClick={() => setFormOpen((isOpen) => !isOpen)}
        >
          <span aria-hidden="true">＋</span> New task
        </button>
      </section>

      {formOpen && (
        <form className="new-task-form" onSubmit={submitNewTask}>
          <label htmlFor="new-task-title">What needs to get done?</label>
          <div className="new-task-controls">
            <input
              autoFocus
              id="new-task-title"
              maxLength={120}
              placeholder="Add a task to your workspace"
              required
              value={newTaskTitle}
              onChange={(event) => setNewTaskTitle(event.target.value)}
            />
            <button className="primary-button" type="submit" disabled={operationBusy}>
              {operationBusy ? 'Saving…' : 'Add task'}
            </button>
            <button
              className="text-button"
              type="button"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <section className="stats-grid" aria-label="Task summary">
        <StatCard
          icon="tasks"
          label="Total tasks"
          note="In this workspace"
          tone="violet"
          value={tasks.length}
        />
        <StatCard
          icon="tasks"
          label="Completed"
          note="Nice work"
          tone="green"
          value={tasks.filter((task) => task.completed).length}
        />
        <StatCard
          icon="analytics"
          label="In progress"
          note="Ready for a next step"
          tone="amber"
          value={tasks.filter((task) => !task.completed).length}
        />
        <StatCard
          icon="analytics"
          label="Completion"
          note="Across all tasks"
          tone="blue"
          value={`${tasks.length ? Math.round((tasks.filter((task) => task.completed).length / tasks.length) * 100) : 0}%`}
        />
      </section>

      <section className="panel task-panel" aria-labelledby="task-list-title">
        <div className="panel-heading task-panel-heading">
          <div>
            <h2 id="task-list-title">All tasks</h2>
            <p>Task changes are saved to the MongoDB database.</p>
          </div>
          <div className="task-panel-actions">
            <span className={`connection-pill ${loadState}`}>
              <span />
              {loadState === 'success'
                ? 'API connected'
                : loadState === 'loading'
                  ? 'Connecting'
                  : 'Offline'}
            </span>
            <label className="completed-filter">
              <input
                type="checkbox"
                checked={showCompleted}
                onChange={onShowCompletedChange}
              />
              Show completed
            </label>
          </div>
        </div>

        {operationBusy && (
          <div className="task-operation-status" role="status">Saving task changes…</div>
        )}
        {operationError && (
          <div className="task-operation-error" role="alert">{operationError}</div>
        )}

        {loadState === 'loading' && (
          <div className="task-loading" role="status">Loading tasks from the API…</div>
        )}

        {loadState === 'error' && (
          <div className="api-error" role="alert">
            <span>{loadError}</span>
            <button className="text-button" type="button" onClick={onRetry}>
              Try again
            </button>
          </div>
        )}

        {loadState === 'success' && tasks.length === 0 && (
          <div className="task-empty">
            <h3>No tasks yet.</h3>
            <p>Create a task to add the first record to MongoDB.</p>
          </div>
        )}

        {tasks.length > 0 && (
          <div className={`task-list ${compactView ? 'compact-list' : ''}`}>
            {visibleTasks.length > 0 ? visibleTasks.map((task) => (
              <article
                className={`task-row ${task.completed ? 'task-complete' : ''}`}
                key={task.id}
              >
                <input
                  aria-label={`${task.completed ? 'Mark incomplete' : 'Mark complete'}: ${task.title}`}
                  checked={task.completed}
                  disabled={operationBusy}
                  type="checkbox"
                  onChange={() => onToggleTask(task)}
                />
                <div className="task-content">
                  <h3>{task.title}</h3>
                  <span>MongoDB · {task.id.slice(0, 8)}</span>
                </div>
                <span className={`task-status ${task.completed ? 'status-done' : 'status-open'}`}>
                  {task.completed ? 'Completed' : 'In progress'}
                </span>
                <button
                  aria-label={`Delete task: ${task.title}`}
                  className="delete-task-button"
                  disabled={operationBusy}
                  onClick={() => onDeleteTask(task)}
                  type="button"
                >
                  ×
                </button>
              </article>
            )) : (
              <div className="task-empty">
                <h3>No tasks match your view.</h3>
                <p>Change your search or show completed tasks.</p>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  )
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function FilesPage({
  files,
  loadState,
  loadError,
  onRetry,
  onUpload,
  onRename,
  onDelete,
  operationBusy,
  operationError,
}) {
  const [editingFileId, setEditingFileId] = useState('')
  const [fileName, setFileName] = useState('')

  async function submitUpload(event) {
    event.preventDefault()
    const form = event.currentTarget
    const file = form.elements.namedItem('upload-file').files[0]
    if (file && await onUpload(file)) {
      form.reset()
    }
  }

  async function submitRename(event, file) {
    event.preventDefault()
    if (await onRename(file.id, fileName)) {
      setEditingFileId('')
      setFileName('')
    }
  }

  return (
    <>
      <section className="page-intro">
        <div>
          <p className="overline">YOUR WORKSPACE, IN ONE PLACE</p>
          <h1>Files</h1>
          <p className="page-subtitle">Upload files to Cloudinary and manage their saved links.</p>
        </div>
      </section>

      <form className="file-upload-form" onSubmit={submitUpload}>
        <label htmlFor="upload-file">Upload a file</label>
        <div className="file-upload-controls">
          <input id="upload-file" name="upload-file" type="file" required />
          <button className="primary-button" disabled={operationBusy} type="submit">
            {operationBusy ? 'Uploading…' : 'Upload to Cloudinary'}
          </button>
        </div>
        <p>Files are limited to 10 MB. The uploaded link and file details are saved in MongoDB.</p>
      </form>

      <section className="panel files-panel" aria-labelledby="file-list-title">
        <div className="panel-heading files-panel-heading">
          <div>
            <h2 id="file-list-title">Uploaded files</h2>
            <p>{files.length} {files.length === 1 ? 'file' : 'files'} in this workspace</p>
          </div>
          <span className={`connection-pill ${loadState}`}>
            <span />
            {loadState === 'success' ? 'API connected' : loadState === 'loading' ? 'Connecting' : 'Offline'}
          </span>
        </div>

        {operationBusy && <div className="file-operation-status" role="status">Saving file changes…</div>}
        {operationError && <div className="file-operation-error" role="alert">{operationError}</div>}
        {loadState === 'loading' && <div className="task-loading" role="status">Loading files from the API…</div>}
        {loadState === 'error' && (
          <div className="api-error" role="alert">
            <span>{loadError}</span>
            <button className="text-button" type="button" onClick={onRetry}>Try again</button>
          </div>
        )}
        {loadState === 'success' && files.length === 0 && (
          <div className="task-empty">
            <h3>No files uploaded yet.</h3>
            <p>Upload a file to store it in Cloudinary and save its link here.</p>
          </div>
        )}
        {files.length > 0 && (
          <div className="file-list">
            {files.map((file) => (
              <article className="file-row" key={file.id}>
                <div className="file-details">
                  {editingFileId === file.id ? (
                    <form className="file-rename-form" onSubmit={(event) => submitRename(event, file)}>
                      <input
                        aria-label={`New name for ${file.name}`}
                        maxLength={240}
                        required
                        value={fileName}
                        onChange={(event) => setFileName(event.target.value)}
                      />
                      <button className="text-button" disabled={operationBusy} type="submit">Save</button>
                      <button className="text-button" disabled={operationBusy} onClick={() => setEditingFileId('')} type="button">Cancel</button>
                    </form>
                  ) : (
                    <a href={file.url} rel="noreferrer" target="_blank">{file.name}</a>
                  )}
                  <span>{file.contentType || file.format || 'File'} · {formatFileSize(file.bytes)}</span>
                </div>
                <div className="file-actions">
                  <button
                    className="text-button"
                    disabled={operationBusy}
                    onClick={() => {
                      setEditingFileId(file.id)
                      setFileName(file.name)
                    }}
                    type="button"
                  >
                    Rename
                  </button>
                  <button
                    aria-label={`Delete file: ${file.name}`}
                    className="delete-task-button"
                    disabled={operationBusy}
                    onClick={() => onDelete(file)}
                    type="button"
                  >
                    ×
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

function AnalyticsPage({ tasks, loadState }) {
  const completed = tasks.filter((task) => task.completed).length
  const open = tasks.length - completed
  const completionRate = tasks.length
    ? Math.round((completed / tasks.length) * 100)
    : 0

  return (
    <>
      <section className="page-intro">
        <div>
          <p className="overline">SIGNALS, NOT NOISE</p>
          <h1>Analytics</h1>
          <p className="page-subtitle">
            A clear view of your team’s task progress.
          </p>
        </div>
        <span className="period-pill">Current workspace</span>
      </section>

      <section className="stats-grid" aria-label="Workspace analytics">
        <StatCard icon="tasks" label="Total tasks" note="Current dataset" tone="violet" value={tasks.length} />
        <StatCard icon="tasks" label="Completed" note="Marked done" tone="green" value={completed} />
        <StatCard icon="analytics" label="Open" note="Still in progress" tone="amber" value={open} />
        <StatCard icon="analytics" label="Completion rate" note="Of all loaded tasks" tone="blue" value={`${completionRate}%`} />
      </section>

      <div className="analytics-grid">
        <section className="panel completion-panel">
          <div className="panel-heading">
            <div>
              <h2>Completion overview</h2>
              <p>Based on the tasks currently loaded in this workspace.</p>
            </div>
            <span className="chart-menu" aria-hidden="true">···</span>
          </div>
          {loadState === 'loading' ? (
            <div className="task-loading">Waiting for task data…</div>
          ) : (
            <div className="completion-content">
              <div
                className="completion-ring"
                style={{
                  background: `conic-gradient(#765be8 ${completionRate}%, #e9e6f4 0)`,
                }}
                aria-label={`${completionRate}% complete`}
              >
                <div>
                  <strong>{completionRate}%</strong>
                  <span>complete</span>
                </div>
              </div>
              <div className="completion-legend">
                <div><span className="legend-dot done-dot" />Completed<strong>{completed}</strong></div>
                <div><span className="legend-dot open-dot" />In progress<strong>{open}</strong></div>
                <p>{loadState === 'error' ? 'Task data could not be loaded.' : 'Progress updates when tasks are checked off.'}</p>
              </div>
            </div>
          )}
        </section>

        <section className="panel distribution-panel">
          <div className="panel-heading">
            <div>
              <h2>Task distribution</h2>
              <p>Current status breakdown</p>
            </div>
          </div>
          <div className="distribution-row">
            <div className="distribution-label"><span>Completed</span><strong>{completed}</strong></div>
            <div className="distribution-track"><span className="distribution-done" style={{ width: `${completionRate}%` }} /></div>
          </div>
          <div className="distribution-row">
            <div className="distribution-label"><span>In progress</span><strong>{open}</strong></div>
            <div className="distribution-track"><span className="distribution-open" style={{ width: `${tasks.length ? 100 - completionRate : 0}%` }} /></div>
          </div>
          <div className="analytics-source">
            <span className={`source-indicator ${loadState}`} />
            {loadState === 'success' ? 'Live data from MongoDB' : loadState === 'loading' ? 'Connecting to task API' : 'API connection unavailable'}
          </div>
        </section>
      </div>
    </>
  )
}

function SettingsPage({
  showCompleted,
  onShowCompletedChange,
  compactView,
  onCompactViewChange,
  loadState,
}) {
  return (
    <>
      <section className="page-intro">
        <div>
          <p className="overline">MAKE IT YOURS</p>
          <h1>Settings</h1>
          <p className="page-subtitle">
            Tune your workspace to the way you work.
          </p>
        </div>
      </section>

      <section className="panel settings-panel" aria-labelledby="preferences-title">
        <div className="panel-heading">
          <div>
            <h2 id="preferences-title">Task preferences</h2>
            <p>These preferences apply to your current browser session.</p>
          </div>
        </div>
        <div className="settings-list">
          <div className="setting-row">
            <div>
              <h3>Show completed tasks</h3>
              <p>Keep completed work visible in your task list.</p>
            </div>
            <Toggle
              checked={showCompleted}
              label="Show completed tasks"
              onChange={onShowCompletedChange}
            />
          </div>
          <div className="setting-row">
            <div>
              <h3>Compact task list</h3>
              <p>Use less vertical space for each task.</p>
            </div>
            <Toggle
              checked={compactView}
              label="Compact task list"
              onChange={onCompactViewChange}
            />
          </div>
        </div>
      </section>

      <section className="panel api-settings-panel" aria-labelledby="api-settings-title">
        <div className="panel-heading">
          <div>
            <h2 id="api-settings-title">Database connection</h2>
            <p>Task and file records are stored in MongoDB through the Express API.</p>
          </div>
          <span className={`connection-pill ${loadState}`}>
            <span />
            {loadState === 'success' ? 'Connected' : loadState === 'loading' ? 'Connecting' : 'Offline'}
          </span>
        </div>
        <dl className="api-details">
          <div><dt>Database</dt><dd>MongoDB</dd></div>
          <div><dt>Methods</dt><dd>GET · POST · PUT · DELETE</dd></div>
          <div><dt>Credentials</dt><dd>Server-side only</dd></div>
          <div><dt>Endpoints</dt><dd>/api/tasks · /api/files</dd></div>
        </dl>
        <p className="safe-data-note">
          Configure MongoDB and Cloudinary on the server. Their credentials are
          never sent to the browser; task and file names are rendered as plain text.
        </p>
      </section>
    </>
  )
}

function App() {
  const [activePage, setActivePage] = useState(getRouteFromHash)
  const [tasks, setTasks] = useState([])
  const [files, setFiles] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [filesLoadState, setFilesLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [filesLoadError, setFilesLoadError] = useState('')
  const [operationError, setOperationError] = useState('')
  const [operationBusy, setOperationBusy] = useState(false)
  const [fileOperationError, setFileOperationError] = useState('')
  const [fileOperationBusy, setFileOperationBusy] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const [filesRetryCount, setFilesRetryCount] = useState(0)
  const [taskSearch, setTaskSearch] = useState('')
  const [showCompleted, setShowCompleted] = useState(true)
  const [compactView, setCompactView] = useState(false)

  useEffect(() => {
    function syncRoute() {
      setActivePage(getRouteFromHash())
    }

    window.addEventListener('hashchange', syncRoute)
    return () => window.removeEventListener('hashchange', syncRoute)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function fetchTasks() {
      setLoadState('loading')
      setLoadError('')

      try {
        const validTasks = await getTasks({ signal: controller.signal })
        setTasks(validTasks)
        setLoadState('success')
      } catch (error) {
        if (error.name === 'AbortError') {
          return
        }

        console.error('Could not load tasks from the API.', error)
        setLoadError('Could not load tasks. Check the API and MongoDB connection, then try again.')
        setLoadState('error')
      }
    }

    fetchTasks()
    return () => controller.abort()
  }, [retryCount])

  useEffect(() => {
    const controller = new AbortController()

    async function fetchFiles() {
      setFilesLoadState('loading')
      setFilesLoadError('')
      try {
        const validFiles = await getFiles({ signal: controller.signal })
        setFiles(validFiles)
        setFilesLoadState('success')
      } catch (error) {
        if (error.name === 'AbortError') return
        console.error('Could not load files from the API.', error)
        setFilesLoadError('Could not load files. Check the API and MongoDB connection, then try again.')
        setFilesLoadState('error')
      }
    }

    fetchFiles()
    return () => controller.abort()
  }, [filesRetryCount])

  async function toggleTask(task) {
    setOperationBusy(true)
    setOperationError('')
    try {
      const updatedTask = await updateApiTask({ ...task, completed: !task.completed })
      setTasks((currentTasks) =>
        currentTasks.map((currentTask) =>
          currentTask.id === task.id ? updatedTask : currentTask,
        ),
      )
    } catch (error) {
      console.error('Could not update task in MongoDB.', error)
      setOperationError('Could not update this task. Please try again.')
    } finally {
      setOperationBusy(false)
    }
  }

  async function createTask(title) {
    setOperationBusy(true)
    setOperationError('')
    try {
      const createdTask = await createApiTask(title)
      setTasks((currentTasks) => [createdTask, ...currentTasks])
      return true
    } catch (error) {
      console.error('Could not create task in MongoDB.', error)
      setOperationError('Could not create this task. Please try again.')
      return false
    } finally {
      setOperationBusy(false)
    }
  }

  async function removeTask(task) {
    setOperationBusy(true)
    setOperationError('')
    try {
      await deleteApiTask(task.id)
      setTasks((currentTasks) =>
        currentTasks.filter((currentTask) => currentTask.id !== task.id),
      )
    } catch (error) {
      console.error('Could not delete task from MongoDB.', error)
      setOperationError('Could not delete this task. Please try again.')
    } finally {
      setOperationBusy(false)
    }
  }

  async function uploadFile(file) {
    setFileOperationBusy(true)
    setFileOperationError('')
    try {
      const uploadedFile = await uploadApiFile(file)
      setFiles((currentFiles) => [uploadedFile, ...currentFiles])
      return true
    } catch (error) {
      console.error('Could not upload file to Cloudinary.', error)
      setFileOperationError('Could not upload this file. Check the Cloudinary configuration and try again.')
      return false
    } finally {
      setFileOperationBusy(false)
    }
  }

  async function renameFile(fileId, name) {
    setFileOperationBusy(true)
    setFileOperationError('')
    try {
      const updatedFile = await updateApiFile(fileId, name)
      setFiles((currentFiles) =>
        currentFiles.map((file) => file.id === fileId ? updatedFile : file),
      )
      return true
    } catch (error) {
      console.error('Could not rename file in MongoDB.', error)
      setFileOperationError('Could not rename this file. Please try again.')
      return false
    } finally {
      setFileOperationBusy(false)
    }
  }

  async function removeFile(file) {
    setFileOperationBusy(true)
    setFileOperationError('')
    try {
      await deleteApiFile(file.id)
      setFiles((currentFiles) => currentFiles.filter((currentFile) => currentFile.id !== file.id))
    } catch (error) {
      console.error('Could not delete file from Cloudinary and MongoDB.', error)
      setFileOperationError('Could not delete this file. Please try again.')
    } finally {
      setFileOperationBusy(false)
    }
  }

  const currentPageTitle = activePage[0].toUpperCase() + activePage.slice(1)

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="pulse-brand" href="#/tasks" aria-label="Pulse AI workspace home">
          <span className="pulse-mark" aria-hidden="true">
            <svg viewBox="0 0 28 28">
              <path d="M3 15h5l3-8 5 15 3-8h6" />
            </svg>
          </span>
          <span>Pulse<span className="brand-ai"> AI</span></span>
        </a>

        <div className="workspace-switcher">
          <div className="workspace-avatar">PW</div>
          <div className="workspace-copy">
            <span>WORKSPACE</span>
            <strong>PulseWorks AI</strong>
          </div>
          <span className="switcher-chevron" aria-hidden="true">⌄</span>
        </div>

        <nav className="sidebar-nav" aria-label="Workspace navigation">
          <p className="nav-section-label">WORKSPACE</p>
          {ROUTES.map((route) => (
            <a
              className={`nav-link ${activePage === route ? 'nav-link-active' : ''}`}
              href={`#/${route}`}
              key={route}
              aria-current={activePage === route ? 'page' : undefined}
            >
              <Icon name={route} />
              <span>{route[0].toUpperCase() + route.slice(1)}</span>
              {route === 'tasks' && tasks.length > 0 && (
                <span className="nav-count">{tasks.length}</span>
              )}
            </a>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-spark" aria-hidden="true">✦</div>
            <strong>A little momentum</strong>
            <p>Small steps add up to meaningful progress.</p>
          </div>
          <div className="profile-row">
            <div className="profile-avatar">PW</div>
            <div>
              <strong>Workspace owner</strong>
              <span>PulseWorks AI</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>PulseWorks AI</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{currentPageTitle}</strong>
          </div>
          <div className="topbar-actions">
            {activePage === 'tasks' && (
              <label className="task-search">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="10.8" cy="10.8" r="6.8" />
                  <path d="m16 16 4.5 4.5" />
                </svg>
                <input
                  aria-label="Search tasks"
                  type="search"
                  placeholder="Search tasks"
                  value={taskSearch}
                  onChange={(event) => setTaskSearch(event.target.value)}
                />
              </label>
            )}
            {activePage === 'files' && (
              <FilesPage
                files={files}
                loadState={filesLoadState}
                loadError={filesLoadError}
                onRetry={() => setFilesRetryCount((count) => count + 1)}
                onUpload={uploadFile}
                onRename={renameFile}
                onDelete={removeFile}
                operationBusy={fileOperationBusy}
                operationError={fileOperationError}
              />
            )}
            <span className={`topbar-status ${loadState}`}>
              <span />
              {loadState === 'success' ? 'Connected' : loadState === 'loading' ? 'Syncing' : 'Offline'}
            </span>
            <div className="user-avatar" aria-label="PulseWorks AI user">PW</div>
          </div>
        </header>

        <div className="page-container">
          {activePage === 'tasks' && (
            <TasksPage
              tasks={tasks}
              loadState={loadState}
              loadError={loadError}
              onRetry={() => setRetryCount((count) => count + 1)}
              onToggleTask={toggleTask}
              onCreateTask={createTask}
              onDeleteTask={removeTask}
              operationBusy={operationBusy}
              operationError={operationError}
              showCompleted={showCompleted}
              compactView={compactView}
              taskSearch={taskSearch}
              onShowCompletedChange={(event) => setShowCompleted(event.target.checked)}
            />
          )}
          {activePage === 'analytics' && (
            <AnalyticsPage tasks={tasks} loadState={loadState} />
          )}
          {activePage === 'settings' && (
            <SettingsPage
              showCompleted={showCompleted}
              onShowCompletedChange={() => setShowCompleted((value) => !value)}
              compactView={compactView}
              onCompactViewChange={() => setCompactView((value) => !value)}
              loadState={loadState}
            />
          )}

          <footer className="workspace-footer">
            <span>Pulse AI · PulseWorks AI workspace</span>
            <span>Task and file data from MongoDB</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
