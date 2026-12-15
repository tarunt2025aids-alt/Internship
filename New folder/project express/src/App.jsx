import { useEffect, useMemo, useRef, useState } from 'react'
import {
  askDocument,
  deleteDocument,
  getCurrentUser,
  getDocuments,
  login as loginDocumentUser,
  logout as logoutDocumentUser,
  register as registerDocumentUser,
  uploadDocument,
} from './api.js'
import './App.css'

const ROUTES = ['tasks', 'activity', 'files', 'documents', 'analytics', 'settings']
const DEMO_TASKS_STORAGE_KEY = 'pulse-ai-demo-tasks'
const DEMO_TASKS = [
  { id: 'demo-task-1', title: 'Review the product roadmap', completed: false },
  { id: 'demo-task-2', title: 'Share the weekly team update', completed: false },
  { id: 'demo-task-3', title: 'Organize project notes', completed: true },
]
const ROUTE_LABELS = {
  tasks: 'Tasks',
  activity: 'Activity & chat',
  files: 'Files',
  documents: 'Documents & Q&A',
  analytics: 'Analytics',
  settings: 'Settings',
}

function createDemoId() {
  return `demo-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function parseDemoTasks(serializedTasks) {
  const parsedTasks = JSON.parse(serializedTasks)
  if (
    !Array.isArray(parsedTasks) ||
    !parsedTasks.every((task) =>
      task !== null &&
      typeof task === 'object' &&
      typeof task.id === 'string' &&
      task.id.length > 0 &&
      typeof task.title === 'string' &&
      task.title.trim().length > 0 &&
      task.title.length <= 240 &&
      typeof task.completed === 'boolean',
    )
  ) {
    throw new Error('Saved demo task data has an invalid format.')
  }
  return parsedTasks
}

function getDemoTasks() {
  const serializedTasks = window.localStorage.getItem(DEMO_TASKS_STORAGE_KEY)
  return serializedTasks === null
    ? DEMO_TASKS.map((task) => ({ ...task }))
    : parseDemoTasks(serializedTasks)
}

function saveDemoTasks(tasks) {
  const serializedTasks = JSON.stringify(tasks)
  if (window.localStorage.getItem(DEMO_TASKS_STORAGE_KEY) !== serializedTasks) {
    window.localStorage.setItem(DEMO_TASKS_STORAGE_KEY, serializedTasks)
  }
}

function mergeLatestRecords(current, incoming) {
  const records = new Map()
  for (const record of [...incoming, ...current]) {
    records.set(record.id, record)
  }
  return [...records.values()]
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .slice(0, 50)
}

function getRouteFromHash() {
  const route = window.location.hash.replace(/^#\/?/, '').split('/')[0]
  return ROUTES.includes(route) ? route : 'tasks'
}

function Icon({ name }) {
  if (name === 'documents') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z" />
        <path d="M13 3v7h7M8 14h8M8 17h5" />
      </svg>
    )
  }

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

  if (name === 'activity') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 12h4l2.2-6 4.1 12 2.2-6H21" />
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

function AuthPage({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function submit(event) {
    event.preventDefault()
    await onLogin({ email })
  }

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="auth-title">
        <a className="auth-brand" href="#/tasks">
          <span className="pulse-mark" aria-hidden="true">
            <svg viewBox="0 0 28 28">
              <path d="M3 15h5l3-8 5 15 3-8h6" />
            </svg>
          </span>
          <span>Pulse<span className="brand-ai"> AI</span></span>
        </a>
        <p className="overline">PULSEWORKS AI WORKSPACE</p>
        <h1 id="auth-title">Welcome back</h1>
        <p className="auth-subtitle">Enter any email and password to open the demo workspace.</p>

        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field">
            <span>Email</span>
            <input
              autoComplete="off"
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label className="auth-field">
            <span>Password</span>
            <input
              autoComplete="off"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          <button className="primary-button auth-submit" type="submit">Sign in</button>
        </form>
      </section>
    </main>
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
  onSummarizeTask,
  summaryBusy,
  summaryError,
}) {
  const [formOpen, setFormOpen] = useState(false)
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [taskBrief, setTaskBrief] = useState('')
  const [taskSummary, setTaskSummary] = useState('')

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

  async function submitTaskSummary(event) {
    event.preventDefault()
    setTaskSummary('')
    const summary = await onSummarizeTask(taskBrief)
    if (summary) {
      setTaskSummary(summary)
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

      <section className="panel ai-summary-panel" aria-labelledby="ai-summary-title">
        <div className="panel-heading">
          <div>
            <h2 id="ai-summary-title">Quick task summary</h2>
            <p>Create a short summary in this browser without sending your text anywhere.</p>
          </div>
          <span className="ai-summary-badge">LOCAL ONLY</span>
        </div>
        <form className="ai-summary-form" onSubmit={submitTaskSummary}>
          <label htmlFor="task-brief">Task brief</label>
          <textarea
            id="task-brief"
            maxLength={3000}
            placeholder="Paste or describe the task, requirements, and important dates…"
            required
            rows={4}
            value={taskBrief}
            onChange={(event) => setTaskBrief(event.target.value)}
          />
          <div className="ai-summary-form-footer">
            <span>{taskBrief.length}/3000 characters · processed locally</span>
            <button className="primary-button" disabled={summaryBusy} type="submit">
              {summaryBusy ? 'Summarizing…' : 'Summarize brief'}
            </button>
          </div>
        </form>
        {summaryError && <p className="ai-summary-error" role="alert">{summaryError}</p>}
        {taskSummary && (
          <div className="ai-summary-result" aria-live="polite">
            <h3>Summary</h3>
            <p>{taskSummary}</p>
          </div>
        )}
      </section>

      <section className="panel task-panel" aria-labelledby="task-list-title">
        <div className="panel-heading task-panel-heading">
          <div>
            <h2 id="task-list-title">All tasks</h2>
            <p>Demo tasks sync between tabs open at this same address.</p>
          </div>
          <div className="task-panel-actions">
            <span className={`connection-pill ${loadState}`}>
              <span />
              {loadState === 'success'
                ? 'Demo data'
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
          <div className="task-loading" role="status">Loading demo tasks…</div>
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
            <p>Create a task to add the first item to this demo.</p>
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
                  <span>Demo task · {task.id.slice(0, 8)}</span>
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
          <p className="page-subtitle">Preview and manage files in this browser session.</p>
        </div>
      </section>

      <form className="file-upload-form" onSubmit={submitUpload}>
        <label htmlFor="upload-file">Upload a file</label>
        <div className="file-upload-controls">
          <input id="upload-file" name="upload-file" type="file" required />
          <button className="primary-button" disabled={operationBusy} type="submit">
            {operationBusy ? 'Adding…' : 'Add to demo'}
          </button>
        </div>
        <p>Files are kept in this tab only and are not uploaded or saved.</p>
      </form>

      <section className="panel files-panel" aria-labelledby="file-list-title">
        <div className="panel-heading files-panel-heading">
          <div>
            <h2 id="file-list-title">Uploaded files</h2>
            <p>{files.length} {files.length === 1 ? 'file' : 'files'} in this workspace</p>
          </div>
          <span className={`connection-pill ${loadState}`}>
            <span />
            {loadState === 'success' ? 'Demo data' : loadState === 'loading' ? 'Loading' : 'Offline'}
          </span>
        </div>

        {operationBusy && <div className="file-operation-status" role="status">Saving file changes…</div>}
        {operationError && <div className="file-operation-error" role="alert">{operationError}</div>}
        {loadState === 'loading' && <div className="task-loading" role="status">Loading demo files…</div>}
        {loadState === 'error' && (
          <div className="api-error" role="alert">
            <span>{loadError}</span>
            <button className="text-button" type="button" onClick={onRetry}>Try again</button>
          </div>
        )}
        {loadState === 'success' && files.length === 0 && (
          <div className="task-empty">
            <h3>No files uploaded yet.</h3>
            <p>Add a file to preview it in this tab.</p>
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

function DocumentsPage() {
  const [authState, setAuthState] = useState('loading')
  const [authMode, setAuthMode] = useState('login')
  const [documentUser, setDocumentUser] = useState(null)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [documents, setDocuments] = useState([])
  const [documentsLoading, setDocumentsLoading] = useState(false)
  const [selectedDocumentId, setSelectedDocumentId] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [sources, setSources] = useState([])
  const [action, setAction] = useState('')
  const [authError, setAuthError] = useState('')
  const [documentError, setDocumentError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true
    async function loadSession() {
      setAuthState('loading')
      setAuthError('')
      try {
        const user = await getCurrentUser()
        if (!active) return
        if (!user) {
          setDocumentUser(null)
          setAuthState('unauthenticated')
          return
        }
        setDocumentUser(user)
        setAuthState('authenticated')
        setDocumentsLoading(true)
        try {
          const records = await getDocuments()
          if (active) {
            setDocuments(records)
            setDocumentError('')
          }
        } catch (error) {
          if (active) setDocumentError(error.message)
        } finally {
          if (active) setDocumentsLoading(false)
        }
      } catch (error) {
        if (active) {
          setAuthError(error.message)
          setAuthState('error')
        }
      }
    }

    loadSession()
    return () => {
      active = false
    }
  }, [retryCount])

  async function refreshDocuments() {
    setDocumentsLoading(true)
    setDocumentError('')
    try {
      const records = await getDocuments()
      setDocuments(records)
    } catch (error) {
      setDocumentError(error.message)
    } finally {
      setDocumentsLoading(false)
    }
  }

  async function submitAuthentication(event) {
    event.preventDefault()
    setAction('auth')
    setAuthError('')
    try {
      const user = authMode === 'register'
        ? await registerDocumentUser({ name: displayName, email, password })
        : await loginDocumentUser({ email, password })
      setDocumentUser(user)
      setAuthState('authenticated')
      setPassword('')
      await refreshDocuments()
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAction('')
    }
  }

  async function signOutDocumentUser() {
    setAction('signout')
    setAuthError('')
    try {
      await logoutDocumentUser()
      setDocumentUser(null)
      setDocuments([])
      setSelectedDocumentId('')
      setAnswer('')
      setSources([])
      setAuthState('unauthenticated')
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAction('')
    }
  }

  async function submitUpload(event) {
    event.preventDefault()
    const form = event.currentTarget
    const file = form.elements.namedItem('document-file').files[0]
    if (!file) return

    setAction('upload')
    setDocumentError('')
    try {
      const document = await uploadDocument(file)
      setDocuments((current) => [document, ...current])
      setSelectedDocumentId(document.id)
      setAnswer('')
      setSources([])
      form.reset()
    } catch (error) {
      setDocumentError(error.message)
    } finally {
      setAction('')
    }
  }

  async function submitQuestion(event) {
    event.preventDefault()
    if (!selectedDocumentId) return

    setAction('ask')
    setDocumentError('')
    setAnswer('')
    setSources([])
    try {
      const result = await askDocument(selectedDocumentId, question)
      setAnswer(result.answer)
      setSources(result.sources)
    } catch (error) {
      setDocumentError(error.message)
    } finally {
      setAction('')
    }
  }

  async function removeDocument(document) {
    if (!window.confirm(`Delete "${document.name}" and its indexed content?`)) return

    setAction('delete')
    setDocumentError('')
    try {
      await deleteDocument(document.id)
      setDocuments((current) => current.filter((item) => item.id !== document.id))
      if (selectedDocumentId === document.id) {
        setSelectedDocumentId('')
        setAnswer('')
        setSources([])
      }
    } catch (error) {
      setDocumentError(error.message)
    } finally {
      setAction('')
    }
  }

  const selectedDocument = documents.find((document) => document.id === selectedDocumentId)

  if (authState === 'loading') {
    return <div className="task-loading" role="status">Connecting to the document service…</div>
  }

  if (authState === 'error') {
    return (
      <section className="documents-auth-card" aria-labelledby="documents-auth-title">
        <p className="overline">DOCUMENT WORKSPACE</p>
        <h1 id="documents-auth-title">Connect to the API</h1>
        <p>Start the backend and check its MongoDB configuration, then retry.</p>
        <div className="file-operation-error" role="alert">{authError}</div>
        <button className="primary-button" onClick={() => setRetryCount((count) => count + 1)} type="button">
          Retry connection
        </button>
      </section>
    )
  }

  if (authState === 'unauthenticated') {
    return (
      <section className="documents-auth-card" aria-labelledby="documents-auth-title">
        <p className="overline">PRIVATE DOCUMENT WORKSPACE</p>
        <h1 id="documents-auth-title">{authMode === 'register' ? 'Create an account' : 'Sign in to Documents'}</h1>
        <p>This area uses a separate backend account; your browser-only demo session stays unchanged.</p>
        <form className="documents-auth-form" onSubmit={submitAuthentication}>
          {authMode === 'register' && (
            <label>
              <span>Name</span>
              <input
                autoComplete="name"
                maxLength={80}
                onChange={(event) => setDisplayName(event.target.value)}
                required
                value={displayName}
              />
            </label>
          )}
          <label>
            <span>Email</span>
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            <span>Password</span>
            <input
              autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
              maxLength={72}
              minLength={authMode === 'register' ? 12 : undefined}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          {authError && <p className="file-operation-error" role="alert">{authError}</p>}
          <button className="primary-button" disabled={action === 'auth'} type="submit">
            {action === 'auth' ? 'Connecting…' : authMode === 'register' ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <button
          className="text-button documents-auth-switch"
          onClick={() => {
            setAuthMode((mode) => mode === 'login' ? 'register' : 'login')
            setAuthError('')
          }}
          type="button"
        >
          {authMode === 'register' ? 'I already have an account' : 'Create a document account'}
        </button>
      </section>
    )
  }

  return (
    <>
      <section className="page-intro">
        <div>
          <p className="overline">PRIVATE DOCUMENT WORKSPACE</p>
          <h1>Documents &amp; Q&amp;A</h1>
          <p className="page-subtitle">Upload a PDF or text document, then ask questions grounded in its contents.</p>
        </div>
        <div className="documents-account">
          <span>{documentUser?.email}</span>
          <button className="text-button" disabled={action === 'signout'} onClick={signOutDocumentUser} type="button">
            Sign out
          </button>
        </div>
      </section>

      <p className="documents-privacy-note">
        Documents are private to your account. Their text is sent to the server-configured OpenAI and Pinecone services for processing.
      </p>

      <form className="file-upload-form" onSubmit={submitUpload}>
        <label htmlFor="document-file">Add a document</label>
        <div className="file-upload-controls">
          <input
            accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
            id="document-file"
            name="document-file"
            required
            type="file"
          />
          <button className="primary-button" disabled={Boolean(action)} type="submit">
            {action === 'upload' ? 'Processing…' : 'Upload & index'}
          </button>
        </div>
        <p>PDF, TXT, and Markdown · up to 10 MB · text-based PDFs only</p>
      </form>

      {documentError && <div className="documents-error" role="alert">{documentError}</div>}

      <section className="panel documents-panel" aria-labelledby="documents-list-title">
        <div className="panel-heading files-panel-heading">
          <div>
            <h2 id="documents-list-title">Your documents</h2>
            <p>{documents.length} {documents.length === 1 ? 'document' : 'documents'}</p>
          </div>
          <button className="text-button" disabled={documentsLoading} onClick={refreshDocuments} type="button">
            {documentsLoading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
        {documentsLoading && <div className="task-loading" role="status">Loading documents…</div>}
        {!documentsLoading && documents.length === 0 && (
          <div className="task-empty">
            <h3>No documents yet.</h3>
            <p>Upload a PDF or text file to start asking questions.</p>
          </div>
        )}
        {documents.length > 0 && (
          <div className="documents-list">
            {documents.map((document) => (
              <article className={`document-row ${selectedDocumentId === document.id ? 'document-row-selected' : ''}`} key={document.id}>
                <button
                  aria-pressed={selectedDocumentId === document.id}
                  className="document-select"
                  onClick={() => {
                    setSelectedDocumentId(document.id)
                    setAnswer('')
                    setSources([])
                  }}
                  type="button"
                >
                  <strong>{document.name}</strong>
                  <span>{document.contentType} · {formatFileSize(document.bytes)} · {document.chunkCount} sections</span>
                </button>
                <button
                  aria-label={`Delete document: ${document.name}`}
                  className="delete-task-button"
                  disabled={Boolean(action)}
                  onClick={() => removeDocument(document)}
                  type="button"
                >
                  ×
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedDocument && (
        <section className="panel document-question-panel" aria-labelledby="document-question-title">
          <div className="panel-heading">
            <div>
              <h2 id="document-question-title">Ask about {selectedDocument.name}</h2>
              <p>Answers use relevant passages from this document.</p>
            </div>
          </div>
          <form className="document-question-form" onSubmit={submitQuestion}>
            <label className="visually-hidden" htmlFor="document-question">Your question</label>
            <textarea
              id="document-question"
              maxLength={1000}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="What are the main decisions in this document?"
              required
              rows={3}
              value={question}
            />
            <button className="primary-button" disabled={!question.trim() || Boolean(action)} type="submit">
              {action === 'ask' ? 'Searching…' : 'Ask document'}
            </button>
          </form>
          {answer && (
            <div className="document-answer" aria-live="polite">
              <h3>Answer</h3>
              <p>{answer}</p>
              {sources.length > 0 && (
                <div className="document-sources">
                  <h4>Sources</h4>
                  {sources.map((source) => (
                    <blockquote key={source.label}>
                      <strong>{source.label}</strong>
                      <p>{source.excerpt}</p>
                    </blockquote>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}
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
            {loadState === 'success' ? 'Local demo data' : loadState === 'loading' ? 'Loading demo tasks' : 'Demo data unavailable'}
          </div>
        </section>
      </div>
    </>
  )
}

function UserManagementPanel({
  currentUser,
  users,
  loadState,
  loadError,
  operationError,
  operationBusy,
  onRetry,
  onRoleChange,
}) {
  return (
    <section className="panel user-management-panel" aria-labelledby="user-management-title">
      <div className="panel-heading">
        <div>
          <h2 id="user-management-title">Team access</h2>
          <p>Admins can manage roles. Members can use the shared workspace.</p>
        </div>
      </div>
      {operationBusy && <p className="user-management-status" role="status">Saving role changes…</p>}
      {operationError && <p className="user-management-error" role="alert">{operationError}</p>}
      {loadState === 'loading' && <p className="user-management-status" role="status">Loading users…</p>}
      {loadState === 'error' && (
        <div className="user-management-error user-management-error-detail" role="alert">
          <span>{loadError}</span>
          <button className="text-button" onClick={onRetry} type="button">Try again</button>
        </div>
      )}
      {loadState === 'success' && users.length === 0 && (
        <p className="user-management-status">No registered users.</p>
      )}
      {loadState === 'success' && users.length > 0 && (
        <div className="user-management-list">
          {users.map((user) => (
            <div className="user-management-row" key={user.id}>
              <div>
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
              <select
                aria-label={`Role for ${user.email}`}
                disabled={operationBusy || user.id === currentUser.id}
                onChange={(event) => onRoleChange(user.id, event.target.value)}
                value={user.role}
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function SettingsPage({
  showCompleted,
  onShowCompletedChange,
  compactView,
  onCompactViewChange,
  currentUser,
  users,
  usersLoadState,
  usersLoadError,
  usersOperationBusy,
  usersOperationError,
  onRetryUsers,
  onUserRoleChange,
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
            <h2 id="api-settings-title">Demo mode</h2>
            <p>This workspace runs in your browser and does not use a login API or database.</p>
          </div>
          <span className="connection-pill success">
            <span />
            Local
          </span>
        </div>
        <dl className="api-details">
          <div><dt>Sign in</dt><dd>Any email and password</dd></div>
          <div><dt>Credentials</dt><dd>Not saved</dd></div>
          <div><dt>Task sync</dt><dd>Tabs at the same address only</dd></div>
          <div><dt>This address</dt><dd>{window.location.origin}</dd></div>
          <div><dt>Other demo data</dt><dd>Current tab only</dd></div>
        </dl>
        <p className="safe-data-note">
          Credentials are never stored. Tasks are saved only in this browser; do not enter a real password.
        </p>
      </section>

      {currentUser.role === 'admin' && (
        <UserManagementPanel
          currentUser={currentUser}
          users={users}
          loadState={usersLoadState}
          loadError={usersLoadError}
          operationBusy={usersOperationBusy}
          operationError={usersOperationError}
          onRetry={onRetryUsers}
          onRoleChange={onUserRoleChange}
        />
      )}
    </>
  )
}

function ActivityPage({
  activities,
  activityLoadState,
  activityLoadError,
  onRetryActivity,
  messages,
  chatLoadState,
  chatLoadError,
  onRetryChat,
  socketState,
  onlineCount,
  currentUser,
  onSendMessage,
}) {
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const latestMessageRef = useRef(null)
  const socketConnected = socketState === 'connected' || socketState === 'demo'

  useEffect(() => {
    latestMessageRef.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  async function submitMessage(event) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending) return

    setSending(true)
    setSendError('')
    try {
      await onSendMessage(text)
      setDraft('')
    } catch (error) {
      setSendError(error.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <section className="page-intro">
        <div>
          <p className="overline">LIVE WORKSPACE</p>
          <h1>Activity &amp; chat</h1>
          <p className="page-subtitle">
          Preview demo updates and try the local chat.
          </p>
        </div>
        <span className={`live-connection-pill ${socketConnected ? 'connected' : ''}`}>
          <span />
          {socketState === 'demo' ? 'Demo' : socketConnected ? 'Live' : 'Reconnecting'}
        </span>
      </section>

      <div className="workspace-live-grid">
        <section className="panel activity-feed-panel" aria-labelledby="activity-feed-title">
          <div className="panel-heading">
            <div>
              <h2 id="activity-feed-title">Workspace activity</h2>
              <p>Recent task, file, and member updates.</p>
            </div>
            <span className="activity-count">{activities.length} recent</span>
          </div>
          {activityLoadError && (
            <div className="live-panel-error" role="alert">
              <p>{activityLoadError}</p>
              <button className="text-button" onClick={onRetryActivity} type="button">
                Try again
              </button>
            </div>
          )}
          {activityLoadState === 'loading' && (
            <p className="live-panel-message" role="status">Loading workspace activity…</p>
          )}
          {activityLoadState === 'success' && activities.length === 0 && (
            <p className="live-panel-message">Workspace changes will appear here.</p>
          )}
          {activities.length > 0 && (
            <ol className="activity-feed-list">
              {activities.map((item) => (
                <li className="activity-feed-item" key={item.id}>
                  <span className={`activity-event-icon ${item.type.split('.')[0]}`} aria-hidden="true">
                    {item.type.startsWith('task.')
                      ? 'T'
                      : item.type.startsWith('file.')
                        ? 'F'
                        : 'U'}
                  </span>
                  <div className="activity-event-copy">
                    <p><strong>{item.actorName}</strong> {item.summary}</p>
                    <time dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleString()}
                    </time>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel workspace-chat-panel" aria-labelledby="workspace-chat-title">
          <div className="panel-heading">
            <div>
              <h2 id="workspace-chat-title">Workspace chat</h2>
              <p>{onlineCount} {onlineCount === 1 ? 'member' : 'members'} online</p>
            </div>
            <span className={`chat-connection-status ${socketConnected ? 'connected' : ''}`}>
              <span />
              {socketState === 'demo' ? 'Demo' : socketConnected ? 'Connected' : socketState === 'connecting' ? 'Connecting' : 'Offline'}
            </span>
          </div>
          {chatLoadError && (
            <div className="live-panel-error" role="alert">
              <p>{chatLoadError}</p>
              <button className="text-button" onClick={onRetryChat} type="button">
                Try again
              </button>
            </div>
          )}
          <div className="chat-message-list" role="log" aria-live="polite" aria-label="Workspace chat messages">
            {chatLoadState === 'loading' && (
              <p className="live-panel-message" role="status">Loading messages…</p>
            )}
            {chatLoadState === 'success' && messages.length === 0 && (
              <p className="live-panel-message">Start the conversation with your workspace.</p>
            )}
            {[...messages].reverse().map((message) => (
              <article
                className={`chat-message ${message.senderId === currentUser.id ? 'own-message' : ''}`}
                key={message.id}
              >
                <div className="chat-message-meta">
                  <strong>{message.senderName}</strong>
                  <time dateTime={message.createdAt}>
                    {new Date(message.createdAt).toLocaleTimeString([], {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </time>
                </div>
                <p>{message.text}</p>
              </article>
            ))}
            <span ref={latestMessageRef} />
          </div>
          <form className="workspace-chat-form" onSubmit={submitMessage}>
            <label htmlFor="workspace-chat-draft">Message your workspace</label>
            <textarea
              id="workspace-chat-draft"
              maxLength={2000}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message…"
              required
              rows={3}
              value={draft}
            />
            {sendError && <p className="chat-send-error" role="alert">{sendError}</p>}
            <div className="chat-form-footer">
              <span>{draft.length}/2000</span>
              <button
                className="primary-button"
                disabled={!socketConnected || sending || !draft.trim()}
                type="submit"
              >
                {sending ? 'Sending…' : 'Send message'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </>
  )
}

function App() {
  const [activePage, setActivePage] = useState(getRouteFromHash)
  const [authState, setAuthState] = useState('unauthenticated')
  const [currentUser, setCurrentUser] = useState(null)
  const [tasks, setTasks] = useState([])
  const [files, setFiles] = useState([])
  const [users, setUsers] = useState([])
  const loadState = 'success'
  const filesLoadState = 'success'
  const usersLoadState = 'success'
  const loadError = ''
  const filesLoadError = ''
  const usersLoadError = ''
  const [operationError, setOperationError] = useState('')
  const operationBusy = false
  const [taskSyncEnabled, setTaskSyncEnabled] = useState(false)
  const [fileOperationError, setFileOperationError] = useState('')
  const fileOperationBusy = false
  const usersOperationError = ''
  const usersOperationBusy = false
  const [taskSearch, setTaskSearch] = useState('')
  const [showCompleted, setShowCompleted] = useState(true)
  const [compactView, setCompactView] = useState(false)
  const [summaryBusy, setSummaryBusy] = useState(false)
  const [summaryError, setSummaryError] = useState('')
  const [activities, setActivities] = useState([])
  const activityLoadState = 'success'
  const activityLoadError = ''
  const [chatMessages, setChatMessages] = useState([])
  const chatLoadState = 'success'
  const chatLoadError = ''
  const workspaceSocketState = 'demo'
  const [onlineCount, setOnlineCount] = useState(0)
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const demoFileUrlsRef = useRef(new Set())
  const activePageRef = useRef(activePage)

  useEffect(() => {
    function syncRoute() {
      const route = getRouteFromHash()
      activePageRef.current = route
      setActivePage(route)
      if (route === 'activity') {
        setUnreadNotifications(0)
      }
    }

    window.addEventListener('hashchange', syncRoute)
    return () => window.removeEventListener('hashchange', syncRoute)
  }, [])

  useEffect(() => {
    const fileUrls = demoFileUrlsRef.current
    return () => {
      for (const url of fileUrls) {
        URL.revokeObjectURL(url)
      }
    }
  }, [])

  useEffect(() => {
    if (authState !== 'authenticated' || !taskSyncEnabled) return undefined

    function syncTasksFromAnotherTab(event) {
      if (event.key !== DEMO_TASKS_STORAGE_KEY || event.newValue === null) return
      try {
        setTasks(parseDemoTasks(event.newValue))
        setOperationError('')
      } catch (error) {
        console.error('Could not sync demo tasks from another tab.', error)
        setOperationError('Could not sync shared tasks. The saved browser data is invalid.')
      }
    }

    window.addEventListener('storage', syncTasksFromAnotherTab)
    return () => window.removeEventListener('storage', syncTasksFromAnotherTab)
  }, [authState, taskSyncEnabled])

  function addActivity(type, summary) {
    if (!currentUser) return
    const activity = {
      id: createDemoId(),
      type,
      actorId: currentUser.id,
      actorName: currentUser.name,
      summary,
      createdAt: new Date().toISOString(),
    }
    setActivities((current) => mergeLatestRecords(current, [activity]))
  }

  function signIn({ email }) {
    let sharedTasks = DEMO_TASKS.map((task) => ({ ...task }))
    let canSyncTasks = true
    try {
      sharedTasks = getDemoTasks()
    } catch (error) {
      console.error('Could not load shared demo tasks.', error)
      canSyncTasks = false
      setOperationError('Could not load shared tasks from this browser. Cross-tab sync is unavailable.')
    }
    if (canSyncTasks) {
      try {
        saveDemoTasks(sharedTasks)
      } catch (error) {
        console.error('Could not initialize shared demo tasks.', error)
        canSyncTasks = false
        setOperationError('Could not save shared tasks in this browser. Cross-tab sync is unavailable.')
      }
    }
    const normalizedEmail = email.trim()
    const name = normalizedEmail.split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
    const user = {
      id: createDemoId(),
      name: name || 'Demo User',
      email: normalizedEmail,
      role: 'member',
      createdAt: new Date().toISOString(),
    }
    const now = new Date().toISOString()
    setCurrentUser(user)
    setTasks(sharedTasks)
    setTaskSyncEnabled(canSyncTasks)
    setFiles([])
    setUsers([])
    setActivities([{
      id: createDemoId(),
      type: 'user.joined',
      actorId: user.id,
      actorName: user.name,
      summary: 'started a demo session',
      createdAt: now,
    }])
    setChatMessages([])
    setOnlineCount(1)
    setUnreadNotifications(0)
    setAuthState('authenticated')
    return true
  }

  function updateSharedTasks(updatedTasks) {
    setTasks(updatedTasks)
    if (!taskSyncEnabled) return

    try {
      saveDemoTasks(updatedTasks)
      setOperationError('')
    } catch (error) {
      console.error('Could not save demo tasks in browser storage.', error)
      setOperationError('Could not save shared tasks in this browser. Cross-tab sync is unavailable.')
    }
  }

  function signOut() {
    for (const url of demoFileUrlsRef.current) {
      URL.revokeObjectURL(url)
    }
    demoFileUrlsRef.current.clear()
    setCurrentUser(null)
    setTasks([])
    setFiles([])
    setUsers([])
    setActivities([])
    setChatMessages([])
    setUnreadNotifications(0)
    setOperationError('')
    setTaskSyncEnabled(false)
    setAuthState('unauthenticated')
  }

  function changeUserRole(userId, role) {
    setUsers((currentUsers) =>
      currentUsers.map((user) => user.id === userId ? { ...user, role } : user),
    )
  }

  async function summarizeTask(text) {
    setSummaryBusy(true)
    setSummaryError('')
    const words = text.trim().split(/\s+/)
    const summary = `${words.slice(0, 35).join(' ')}${words.length > 35 ? '…' : ''}`
    setSummaryBusy(false)
    return summary
  }

  function sendWorkspaceMessage(text) {
    if (!currentUser) return Promise.reject(new Error('Sign in to send a demo message.'))
    const message = {
      id: createDemoId(),
      senderId: currentUser.id,
      senderName: currentUser.name,
      text,
      createdAt: new Date().toISOString(),
    }
    setChatMessages((current) => mergeLatestRecords(current, [message]))
    return Promise.resolve()
  }

  function toggleTask(task) {
    const updatedTask = { ...task, completed: !task.completed }
    updateSharedTasks(
      tasks.map((currentTask) =>
        currentTask.id === task.id ? updatedTask : currentTask,
      ),
    )
    addActivity(
      updatedTask.completed ? 'task.completed' : 'task.reopened',
      `${updatedTask.completed ? 'completed' : 'reopened'} task "${updatedTask.title}"`,
    )
  }

  function createTask(title) {
    const createdTask = { id: createDemoId(), title, completed: false }
    updateSharedTasks([createdTask, ...tasks])
    addActivity('task.created', `created task "${title}"`)
    return true
  }

  function removeTask(task) {
    updateSharedTasks(tasks.filter((currentTask) => currentTask.id !== task.id))
    addActivity('task.deleted', `deleted task "${task.title}"`)
  }

  function uploadFile(file) {
    if (file.size > 10 * 1024 * 1024) {
      setFileOperationError('Files must be 10 MB or smaller.')
      return false
    }
    const url = URL.createObjectURL(file)
    demoFileUrlsRef.current.add(url)
    const demoFile = {
      id: createDemoId(),
      name: file.name,
      url,
      format: file.name.split('.').pop() || 'file',
      bytes: file.size,
      contentType: file.type,
      createdAt: new Date().toISOString(),
    }
    setFileOperationError('')
    setFiles((currentFiles) => [demoFile, ...currentFiles])
    addActivity('file.created', `added file "${file.name}" to the demo`)
    return true
  }

  function renameFile(fileId, name) {
    setFiles((currentFiles) =>
      currentFiles.map((file) => file.id === fileId ? { ...file, name } : file),
    )
    setFileOperationError('')
    return true
  }

  function removeFile(file) {
    if (demoFileUrlsRef.current.has(file.url)) {
      URL.revokeObjectURL(file.url)
      demoFileUrlsRef.current.delete(file.url)
    }
    setFiles((currentFiles) => currentFiles.filter((currentFile) => currentFile.id !== file.id))
    addActivity('file.deleted', `removed file "${file.name}" from the demo`)
  }

  if (authState !== 'authenticated' || !currentUser) {
    return (
      <AuthPage onLogin={signIn} />
    )
  }

  const currentPageTitle = ROUTE_LABELS[activePage]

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
              <span>{ROUTE_LABELS[route]}</span>
              {route === 'tasks' && tasks.length > 0 && (
                <span className="nav-count">{tasks.length}</span>
              )}
              {route === 'activity' && unreadNotifications > 0 && (
                <span className="nav-count notification-count">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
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
              <strong>{currentUser.name}</strong>
              <span>{currentUser.role}</span>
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
            <span className={`topbar-status ${loadState}`}>
              <span />
              {loadState === 'success' ? 'Demo mode' : loadState === 'loading' ? 'Loading' : 'Offline'}
            </span>
            <div className="session-user">
              <span>{currentUser.email}</span>
              <strong>{currentUser.role}</strong>
            </div>
            <button
              className="text-button sign-out-button"
              onClick={signOut}
              type="button"
            >
              Sign out
            </button>
          </div>
        </header>

        <div className="page-container">
          {activePage === 'tasks' && (
            <TasksPage
              tasks={tasks}
              loadState={loadState}
              loadError={loadError}
              onRetry={() => {}}
              onToggleTask={toggleTask}
              onCreateTask={createTask}
              onDeleteTask={removeTask}
              operationBusy={operationBusy}
              operationError={operationError}
              showCompleted={showCompleted}
              compactView={compactView}
              taskSearch={taskSearch}
              onShowCompletedChange={(event) => setShowCompleted(event.target.checked)}
              onSummarizeTask={summarizeTask}
              summaryBusy={summaryBusy}
              summaryError={summaryError}
            />
          )}
          {activePage === 'activity' && (
            <ActivityPage
              activities={activities}
              activityLoadState={activityLoadState}
              activityLoadError={activityLoadError}
              onRetryActivity={() => {}}
              messages={chatMessages}
              chatLoadState={chatLoadState}
              chatLoadError={chatLoadError}
              onRetryChat={() => {}}
              socketState={workspaceSocketState}
              onlineCount={onlineCount}
              currentUser={currentUser}
              onSendMessage={sendWorkspaceMessage}
            />
          )}
          {activePage === 'files' && (
            <FilesPage
              files={files}
              loadState={filesLoadState}
              loadError={filesLoadError}
              onRetry={() => {}}
              onUpload={uploadFile}
              onRename={renameFile}
              onDelete={removeFile}
              operationBusy={fileOperationBusy}
              operationError={fileOperationError}
            />
          )}
          {activePage === 'documents' && <DocumentsPage />}
          {activePage === 'analytics' && (
            <AnalyticsPage tasks={tasks} loadState={loadState} />
          )}
          {activePage === 'settings' && (
            <SettingsPage
              showCompleted={showCompleted}
              onShowCompletedChange={() => setShowCompleted((value) => !value)}
              compactView={compactView}
              onCompactViewChange={() => setCompactView((value) => !value)}
              currentUser={currentUser}
              users={users}
              usersLoadState={usersLoadState}
              usersLoadError={usersLoadError}
              usersOperationBusy={usersOperationBusy}
              usersOperationError={usersOperationError}
              onRetryUsers={() => {}}
              onUserRoleChange={changeUserRole}
            />
          )}

          <footer className="workspace-footer">
            <span>Pulse AI · PulseWorks AI workspace</span>
            <span>Demo tasks sync between tabs at this address</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
