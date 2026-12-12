import { useState } from 'react'
import { ArrowUp, Bot, Copy, Lightbulb, LoaderCircle, Sparkles } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const API_URL = `${window.location.protocol}//${window.location.hostname}:3000/api/ai/ask`

const examples = [
  'Explain ACID properties with a simple database example',
  'Give me a beginner-friendly study plan for cybersecurity',
  'Summarize the difference between authentication and authorization',
]

const AI = () => {
  const [prompt, setPrompt] = useState('')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  const askAI = async (event) => {
    event.preventDefault()
    const trimmedPrompt = prompt.trim()

    if (!trimmedPrompt || loading) return

    setLoading(true)
    setError('')
    setAnswer('')

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmedPrompt }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'The AI request could not be completed.')
      }

      setAnswer(data.answer || 'The AI returned an empty response.')
    } catch (requestError) {
      setError(
        requestError.message.includes('Failed to fetch')
          ? 'Could not connect to the backend. Make sure the server is running on port 3000.'
          : requestError.message,
      )
    } finally {
      setLoading(false)
    }
  }

  const copyAnswer = async () => {
    if (!answer) return
    await navigator.clipboard.writeText(answer)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <main className="ai-page">
      <section className="ai-hero">
        <div className="ai-badge"><Sparkles size={15} /> SECE AI LAB</div>
        <h1>Learn faster with your AI study partner.</h1>
        <p>Ask questions, break down difficult concepts, and turn complex topics into clear next steps.</p>
      </section>

      <section className="ai-workspace">
        <div className="ai-prompt-card">
          <div className="ai-card-heading">
            <div className="ai-icon"><Bot size={20} /></div>
            <div>
              <h2>Ask SECE AI</h2>
              <p>Your question stays in this workspace.</p>
            </div>
          </div>

          <form onSubmit={askAI}>
            <label htmlFor="ai-prompt">What would you like to understand?</label>
            <textarea
              id="ai-prompt"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Ask about databases, programming, cybersecurity, or any topic..."
              rows={7}
              disabled={loading}
            />
            <div className="ai-form-footer">
              <span>{prompt.length}/2000</span>
              <button type="submit" disabled={!prompt.trim() || loading}>
                {loading ? <><LoaderCircle className="spin" size={17} /> Thinking...</> : <>Ask AI <ArrowUp size={17} /></>}
              </button>
            </div>
          </form>

          <div className="ai-examples">
            <div className="ai-examples-title"><Lightbulb size={16} /> Try an example</div>
            {examples.map((example) => (
              <button key={example} type="button" onClick={() => setPrompt(example)} disabled={loading}>
                {example}
              </button>
            ))}
          </div>
        </div>

        <div className="ai-answer-card">
          <div className="ai-answer-heading">
            <div>
              <span className="ai-overline">RESPONSE</span>
              <h2>{answer ? 'Here is what I found' : 'Your answer will appear here'}</h2>
            </div>
            {answer && <button className="copy-button" type="button" onClick={copyAnswer}><Copy size={16} /> {copied ? 'Copied' : 'Copy'}</button>}
          </div>

          {error && <div className="ai-error">{error}</div>}
          {loading && <div className="ai-empty"><LoaderCircle className="spin" size={24} /><p>Thinking through your question...</p></div>}
          {!loading && !answer && !error && <div className="ai-empty"><Sparkles size={28} /><p>Start with a question on the left.</p></div>}
          {!loading && answer && <div className="ai-answer"><ReactMarkdown remarkPlugins={[remarkGfm]}>{answer}</ReactMarkdown></div>}
        </div>
      </section>
    </main>
  )
}

export default AI
