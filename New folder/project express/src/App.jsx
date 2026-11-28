import { useState } from 'react'
import './App.css'

const STORAGE_KEY = 'project-express-submissions'

function isSubmission(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    ['id', 'name', 'email', 'phone', 'subject', 'message'].every(
      (key) => typeof value[key] === 'string',
    )
  )
}

function loadSubmissions() {
  try {
    const savedSubmissions = window.localStorage.getItem(STORAGE_KEY)
    if (!savedSubmissions) {
      return { entries: [], error: '' }
    }

    const entries = JSON.parse(savedSubmissions)
    if (!Array.isArray(entries) || !entries.every(isSubmission)) {
      throw new Error('Saved submissions have an unexpected format.')
    }

    return { entries, error: '' }
  } catch (error) {
    console.error('Could not load saved submissions.', error)
    return {
      entries: [],
      error: 'Saved entries could not be loaded from this browser.',
    }
  }
}

function App() {
  const [initialData] = useState(loadSubmissions)
  const [submissions, setSubmissions] = useState(initialData.entries)
  const [storageWarning, setStorageWarning] = useState(initialData.error)
  const [formStatus, setFormStatus] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const submission = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: formData.get('name').toString().trim(),
      email: formData.get('email').toString().trim(),
      phone: formData.get('phone').toString().trim(),
      subject: formData.get('subject').toString(),
      message: formData.get('message').toString().trim(),
    }
    const updatedSubmissions = [submission, ...submissions]

    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(updatedSubmissions),
      )
    } catch (error) {
      console.error('Could not save the submission.', error)
      setFormStatus(
        'Could not save your entry in this browser. Please check available storage and try again.',
      )
      return
    }

    setSubmissions(updatedSubmissions)
    setStorageWarning('')
    setFormStatus(`Saved ${submission.name}'s details in the table.`)
    form.reset()
  }

  return (
    <main className="page-shell">
      <div className="page-content">
        <section className="contact-card" aria-labelledby="contact-title">
          <div className="contact-heading">
            <span className="eyebrow">CONTACT FORM</span>
            <h1 id="contact-title">Let&apos;s start a conversation.</h1>
            <p>
              Have a question or something in mind? Share a few details below.
            </p>
          </div>

          <form className="contact-form" onSubmit={handleSubmit}>
            <div className="field-grid">
              <div className="field">
                <label htmlFor="name">Name</label>
                <input
                  autoComplete="name"
                  id="name"
                  name="name"
                  placeholder="Your name"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="email">Email</label>
                <input
                  autoComplete="email"
                  id="email"
                  name="email"
                  placeholder="you@example.com"
                  required
                  type="email"
                />
              </div>

              <div className="field">
                <label htmlFor="phone">Phone <span>(optional)</span></label>
                <input
                  autoComplete="tel"
                  id="phone"
                  name="phone"
                  placeholder="Your phone number"
                  type="tel"
                />
              </div>

              <div className="field">
                <label htmlFor="subject">Subject</label>
                <select id="subject" name="subject" defaultValue="" required>
                  <option disabled value="">Choose a subject</option>
                  <option value="General question">General question</option>
                  <option value="Project inquiry">Project inquiry</option>
                  <option value="Support">Support</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="field field-full">
                <label htmlFor="message">Message</label>
                <textarea
                  id="message"
                  name="message"
                  placeholder="How can we help?"
                  required
                  rows="5"
                />
              </div>
            </div>

            <div className="form-footer">
              <p className="form-note">Entries are saved in this browser.</p>
              <button type="submit">Save entry <span aria-hidden="true">→</span></button>
            </div>

            <p className="form-status" aria-live="polite">{formStatus}</p>
            {storageWarning && (
              <p className="storage-warning" role="status">{storageWarning}</p>
            )}
          </form>
        </section>

        <section className="submissions-card" aria-labelledby="submissions-title">
          <div className="table-heading">
            <div>
              <span className="eyebrow">SAVED IN THIS BROWSER</span>
              <h2 id="submissions-title">Submissions</h2>
            </div>
            <span className="submission-count">
              {submissions.length} {submissions.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          {submissions.length === 0 ? (
            <p className="empty-state">
              No entries yet. Submit the form above and they will appear here.
            </p>
          ) : (
            <div className="table-scroll">
              <table className="submissions-table">
                <caption className="visually-hidden">Saved contact form submissions</caption>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Email</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Subject</th>
                    <th scope="col">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((submission) => (
                    <tr key={submission.id}>
                      <td>{submission.name}</td>
                      <td>{submission.email}</td>
                      <td>{submission.phone || '—'}</td>
                      <td>{submission.subject}</td>
                      <td className="message-cell">{submission.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

export default App
