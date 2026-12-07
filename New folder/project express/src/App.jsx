import { useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import {
  createTask as createApiTask,
  deleteFile as deleteApiFile,
  deleteTask as deleteApiTask,
  getCurrentUser,
  getWorkspaceActivity,
  getWorkspaceChatMessages,
  getFiles,
  getTasks,
  getUsers,
  login as loginApi,
  logout as logoutApi,
  register as registerApi,
  summarizeTask as summarizeApiTask,
  isWorkspaceActivity,
  isWorkspaceChatMessage,
  updateUserRole as updateApiUserRole,
  updateFile as updateApiFile,
  updateTask as updateApiTask,
  uploadFile as uploadApiFile,
} from './api.js'
import './App.css'

const ROUTES = ['tasks', 'activity', 'files', 'analytics', 'settings']
const ROUTE_LABELS = {
  tasks: 'Tasks',
  activity: 'Activity & chat',
  files: 'Files',
  analytics: 'Analytics',
  settings: 'Settings',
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

function AuthPage({ busy, error, onLogin, onRegister, onModeChange }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [adminToken, setAdminToken] = useState('')
  const isRegistering = mode === 'register'

  async function submit(event) {
    event.preventDefault()
    if (isRegistering) {
      await onRegister({
        name,
        email,
        password,
        adminToken: adminToken || undefined,
      })
      return
    }
    await onLogin({ email, password })
  }

  function changeMode(nextMode) {
    setMode(nextMode)
    onModeChange()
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
        <h1 id="auth-title">{isRegistering ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-subtitle">
          {isRegistering
            ? 'Register to join the shared workspace.'
            : 'Sign in to continue to your workspace.'}
        </p>

        <form className="auth-form" onSubmit={submit}>
          {isRegistering && (
            <label className="auth-field">
              <span>Name</span>
              <input
                autoComplete="name"
                maxLength={80}
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </label>
          )}
          <label className="auth-field">
            <span>Email</span>
            <input
              autoComplete="email"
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
              autoComplete={isRegistering ? 'new-password' : 'current-password'}
              maxLength={72}
              minLength={isRegistering ? 12 : undefined}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
            {isRegistering && <small>Use at least 12 characters.</small>}
          </label>
          {isRegistering && (
            <details className="admin-bootstrap-control">
              <summary>Initial admin setup</summary>
              <label className="auth-field">
                <span>One-time admin setup token</span>
                <input
                  autoComplete="off"
                  maxLength={256}
                  onChange={(event) => setAdminToken(event.target.value)}
                  type="password"
                  value={adminToken}
                />
                <small>Only for the configured admin email during initial setup.</small>
              </label>
            </details>
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="primary-button auth-submit" disabled={busy} type="submit">
            {busy ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegistering ? 'Already have an account?' : 'New to PulseWorks?'}
          <button
            className="text-button"
            disabled={busy}
            onClick={() => changeMode(isRegistering ? 'login' : 'register')}
            type="button"
          >
            {isRegistering ? 'Sign in' : 'Create an account'}
          </button>
        </p>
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
            <h2 id="ai-summary-title">AI Task Auto-Summarizer</h2>
            <p>Turn a long task brief into a concise summary and keep the key actions clear.</p>
          </div>
          <span className="ai-summary-badge">AI ASSIST</span>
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
            <span>{taskBrief.length}/3000 characters · 10 summaries per 15 minutes</span>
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
  loadState,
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
  const socketConnected = socketState === 'connected'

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
            Follow workspace changes and talk with your team in real time.
          </p>
        </div>
        <span className={`live-connection-pill ${socketConnected ? 'connected' : ''}`}>
          <span />
          {socketConnected ? 'Live' : 'Reconnecting'}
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
              {socketConnected ? 'Connected' : socketState === 'connecting' ? 'Connecting' : 'Offline'}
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
  const [authState, setAuthState] = useState('loading')
  const [currentUser, setCurrentUser] = useState(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [tasks, setTasks] = useState([])
  const [files, setFiles] = useState([])
  const [users, setUsers] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [filesLoadState, setFilesLoadState] = useState('loading')
  const [usersLoadState, setUsersLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [filesLoadError, setFilesLoadError] = useState('')
  const [usersLoadError, setUsersLoadError] = useState('')
  const [operationError, setOperationError] = useState('')
  const [operationBusy, setOperationBusy] = useState(false)
  const [fileOperationError, setFileOperationError] = useState('')
  const [fileOperationBusy, setFileOperationBusy] = useState(false)
  const [usersOperationError, setUsersOperationError] = useState('')
  const [usersOperationBusy, setUsersOperationBusy] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const [filesRetryCount, setFilesRetryCount] = useState(0)
  const [usersRetryCount, setUsersRetryCount] = useState(0)
  const [taskSearch, setTaskSearch] = useState('')
  const [showCompleted, setShowCompleted] = useState(true)
  const [compactView, setCompactView] = useState(false)
  const [summaryBusy, setSummaryBusy] = useState(false)
  const [summaryError, setSummaryError] = useState('')
  const [activities, setActivities] = useState([])
  const [activityLoadState, setActivityLoadState] = useState('loading')
  const [activityLoadError, setActivityLoadError] = useState('')
  const [chatMessages, setChatMessages] = useState([])
  const [chatLoadState, setChatLoadState] = useState('loading')
  const [chatLoadError, setChatLoadError] = useState('')
  const [workspaceSocketState, setWorkspaceSocketState] = useState('connecting')
  const [onlineCount, setOnlineCount] = useState(0)
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [activityRetryCount, setActivityRetryCount] = useState(0)
  const [chatRetryCount, setChatRetryCount] = useState(0)
  const workspaceSocketRef = useRef(null)
  const activePageRef = useRef(activePage)
  const isAdmin = currentUser?.role === 'admin'

  useEffect(() => {
    const controller = new AbortController()

    async function loadSession() {
      try {
        const user = await getCurrentUser({ signal: controller.signal })
        setCurrentUser(user)
        setAuthState(user ? 'authenticated' : 'unauthenticated')
      } catch (error) {
        if (error.name === 'AbortError') return
        console.error('Could not verify the current session.', error)
        setAuthError('Could not reach the authentication service. Check the API and try again.')
        setAuthState('unauthenticated')
      }
    }

    loadSession()
    return () => controller.abort()
  }, [])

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
    if (authState !== 'authenticated') return undefined
    const controller = new AbortController()

    async function fetchActivity() {
      setActivityLoadState('loading')
      setActivityLoadError('')
      try {
        const records = await getWorkspaceActivity({ signal: controller.signal })
        setActivities((current) => mergeLatestRecords(current, records))
        setActivityLoadState('success')
      } catch (error) {
        if (error.name === 'AbortError') return
        console.error('Could not load workspace activity.', error)
        setActivityLoadError('Could not load workspace activity. Check the API connection and try again.')
        setActivityLoadState('error')
      }
    }

    fetchActivity()
    return () => controller.abort()
  }, [activityRetryCount, authState])

  useEffect(() => {
    if (authState !== 'authenticated') return undefined
    const controller = new AbortController()

    async function fetchChatMessages() {
      setChatLoadState('loading')
      setChatLoadError('')
      try {
        const records = await getWorkspaceChatMessages({ signal: controller.signal })
        setChatMessages((current) => mergeLatestRecords(current, records))
        setChatLoadState('success')
      } catch (error) {
        if (error.name === 'AbortError') return
        console.error('Could not load workspace chat history.', error)
        setChatLoadError('Could not load chat history. Check the API connection and try again.')
        setChatLoadState('error')
      }
    }

    fetchChatMessages()
    return () => controller.abort()
  }, [authState, chatRetryCount])

  useEffect(() => {
    if (authState !== 'authenticated' || !currentUser) {
      return undefined
    }

    const socket = io({ withCredentials: true })
    workspaceSocketRef.current = socket

    socket.on('connect', () => setWorkspaceSocketState('connected'))
    socket.io.on('reconnect_attempt', () => setWorkspaceSocketState('connecting'))
    socket.on('disconnect', () => {
      setWorkspaceSocketState('disconnected')
      setOnlineCount(0)
    })
    socket.on('connect_error', (error) => {
      console.error('Could not connect to workspace realtime services.', error)
      setWorkspaceSocketState('disconnected')
    })
    socket.on('workspace:presence', (presence) => {
      if (Number.isInteger(presence?.online) && presence.online >= 0) {
        setOnlineCount(presence.online)
      }
    })
    socket.on('workspace:activity', (item) => {
      if (!isWorkspaceActivity(item)) return
      setActivities((current) => mergeLatestRecords(current, [item]))
      if (item.actorId !== currentUser.id && activePageRef.current !== 'activity') {
        setUnreadNotifications((count) => count + 1)
      }
    })
    socket.on('chat:message', (message) => {
      if (!isWorkspaceChatMessage(message)) return
      setChatMessages((current) => mergeLatestRecords(current, [message]))
      if (message.senderId !== currentUser.id && activePageRef.current !== 'activity') {
        setUnreadNotifications((count) => count + 1)
      }
    })

    socket.connect()
    return () => {
      socket.disconnect()
      if (workspaceSocketRef.current === socket) {
        workspaceSocketRef.current = null
      }
    }
  }, [authState, currentUser])

  useEffect(() => {
    if (authState !== 'authenticated') return undefined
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
  }, [authState, retryCount])

  useEffect(() => {
    if (authState !== 'authenticated') return undefined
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
  }, [authState, filesRetryCount])

  useEffect(() => {
    if (authState !== 'authenticated' || activePage !== 'settings' || !isAdmin) {
      return undefined
    }
    const controller = new AbortController()

    async function fetchUsers() {
      setUsersLoadState('loading')
      setUsersLoadError('')
      try {
        const validUsers = await getUsers({ signal: controller.signal })
        setUsers(validUsers)
        setUsersLoadState('success')
      } catch (error) {
        if (error.name === 'AbortError') return
        console.error('Could not load workspace users.', error)
        setUsersLoadError('Could not load users. Check the API connection, then try again.')
        setUsersLoadState('error')
      }
    }

    fetchUsers()
    return () => controller.abort()
  }, [activePage, authState, isAdmin, usersRetryCount])

  async function completeAuthentication(action, credentials) {
    setAuthBusy(true)
    setAuthError('')
    try {
      const user = await action(credentials)
      setCurrentUser(user)
      setTasks([])
      setFiles([])
      setUsers([])
      setActivities([])
      setChatMessages([])
      setUnreadNotifications(0)
      setWorkspaceSocketState('connecting')
      setAuthState('authenticated')
      return true
    } catch (error) {
      console.error('Authentication request failed.', error)
      setAuthError(error.message)
      return false
    } finally {
      setAuthBusy(false)
    }
  }

  function signIn(credentials) {
    return completeAuthentication(loginApi, credentials)
  }

  function createAccount(credentials) {
    return completeAuthentication(registerApi, credentials)
  }

  async function signOut() {
    setAuthBusy(true)
    setAuthError('')
    try {
      await logoutApi()
      setCurrentUser(null)
      setTasks([])
      setFiles([])
      setUsers([])
      setActivities([])
      setChatMessages([])
      setUnreadNotifications(0)
      setAuthState('unauthenticated')
    } catch (error) {
      console.error('Could not sign out.', error)
      setAuthError('Could not sign out. Please try again.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function changeUserRole(userId, role) {
    setUsersOperationBusy(true)
    setUsersOperationError('')
    try {
      const updatedUser = await updateApiUserRole(userId, role)
      setUsers((currentUsers) =>
        currentUsers.map((user) => user.id === userId ? updatedUser : user),
      )
    } catch (error) {
      console.error('Could not update workspace user role.', error)
      setUsersOperationError(error.message)
    } finally {
      setUsersOperationBusy(false)
    }
  }

  async function summarizeTask(text) {
    setSummaryBusy(true)
    setSummaryError('')
    try {
      return await summarizeApiTask(text)
    } catch (error) {
      console.error('Could not summarize task brief.', error)
      setSummaryError(error.message)
      return ''
    } finally {
      setSummaryBusy(false)
    }
  }

  function sendWorkspaceMessage(text) {
    const socket = workspaceSocketRef.current
    if (!socket?.connected) {
      return Promise.reject(new Error('Chat is offline. Wait for the connection to return and try again.'))
    }

    return new Promise((resolve, reject) => {
      socket.timeout(10_000).emit('chat:send', { text }, (timeoutError, response) => {
        if (timeoutError) {
          reject(new Error('Chat confirmation timed out. Check the conversation before retrying.'))
          return
        }
        if (typeof response?.error === 'string') {
          reject(new Error(response.error))
          return
        }
        if (!isWorkspaceChatMessage(response?.message)) {
          reject(new Error('Chat service returned an invalid response.'))
          return
        }
        resolve()
      })
    })
  }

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

  if (authState === 'loading') {
    return <main className="auth-loading" role="status">Checking your session…</main>
  }

  if (authState !== 'authenticated' || !currentUser) {
    return (
      <AuthPage
        busy={authBusy}
        error={authError}
        onLogin={signIn}
        onRegister={createAccount}
        onModeChange={() => setAuthError('')}
      />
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
              {loadState === 'success' ? 'Connected' : loadState === 'loading' ? 'Syncing' : 'Offline'}
            </span>
            <div className="session-user">
              <span>{currentUser.email}</span>
              <strong>{currentUser.role}</strong>
            </div>
            <button
              className="text-button sign-out-button"
              disabled={authBusy}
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
              onRetryActivity={() => setActivityRetryCount((count) => count + 1)}
              messages={chatMessages}
              chatLoadState={chatLoadState}
              chatLoadError={chatLoadError}
              onRetryChat={() => setChatRetryCount((count) => count + 1)}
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
              onRetry={() => setFilesRetryCount((count) => count + 1)}
              onUpload={uploadFile}
              onRename={renameFile}
              onDelete={removeFile}
              operationBusy={fileOperationBusy}
              operationError={fileOperationError}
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
              currentUser={currentUser}
              users={users}
              usersLoadState={usersLoadState}
              usersLoadError={usersLoadError}
              usersOperationBusy={usersOperationBusy}
              usersOperationError={usersOperationError}
              onRetryUsers={() => setUsersRetryCount((count) => count + 1)}
              onUserRoleChange={changeUserRole}
            />
          )}

          <footer className="workspace-footer">
            <span>Pulse AI · PulseWorks AI workspace</span>
            <span>Workspace data and conversations from MongoDB</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
