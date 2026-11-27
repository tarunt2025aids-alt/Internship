import { useState } from 'react'
import './App.css'

function App() {
  const [submittedName, setSubmittedName] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const name = formData.get('name')
    setSubmittedName(typeof name === 'string' ? name.trim() : '')
  }

  return (
    <main className="page-shell">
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
                <option value="general">General question</option>
                <option value="project">Project inquiry</option>
                <option value="support">Support</option>
                <option value="other">Other</option>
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
            <p className="form-note">Your details are only used to respond to your message.</p>
            <button type="submit">Send message <span aria-hidden="true">→</span></button>
          </div>

          <p className="form-status" aria-live="polite">
            {submittedName
              ? `Thanks, ${submittedName}. This demo form isn't connected to a message service yet.`
              : ''}
          </p>
        </form>
      </section>
    </main>
  )
}

export default App
