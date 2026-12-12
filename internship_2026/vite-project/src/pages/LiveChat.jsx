import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { Link } from 'react-router-dom'

const LiveChat = () => {
  const [name, setName] = useState('')
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState([])
  const [connected, setConnected] = useState(false)
  const [runtimeError, setRuntimeError] = useState('')
  const [requiresLogin, setRequiresLogin] = useState(false)
  const bottomRef = useRef(null)
  const socketRef = useRef(null)

  useEffect(() => {
    const token = localStorage.getItem('authToken')
    if (!token) {
      setRequiresLogin(true)
      return undefined
    }
    let socket
    try {
      socket = io('http://localhost:3000', { autoConnect: false, auth: { token } })
    } catch (error) {
      window.setTimeout(() => setRuntimeError(`Live chat could not start: ${error.message}`), 0)
      return undefined
    }
    socketRef.current = socket
    const onConnect = () => setConnected(true)
    const onDisconnect = () => setConnected(false)
    const onConnectError = (error) => {
      setConnected(false)
      setRuntimeError(error.message || 'Unable to authenticate with the live room.')
    }
    const onChatError = (message) => setRuntimeError(message)
    const onMessage = (message) => setMessages((current) => [...current, { ...message, type: 'message' }])
    const onHistory = (history) => setMessages(history.map((message) => ({ ...message, type: 'message' })))
    const onSystem = (message) => setMessages((current) => [...current, { ...message, type: 'system' }])

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)
    socket.on('chat:error', onChatError)
    socket.on('chat:message', onMessage)
    socket.on('chat:history', onHistory)
    socket.on('chat:system', onSystem)
    try {
      socket.connect()
    } catch (error) {
      window.setTimeout(() => setRuntimeError(`Live chat connection failed: ${error.message}`), 0)
    }

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.off('chat:error', onChatError)
      socket.off('chat:message', onMessage)
      socket.off('chat:history', onHistory)
      socket.off('chat:system', onSystem)
      socket.disconnect()
      socketRef.current = null
    }
  }, [])

  const joinRoom = (event) => {
    event.preventDefault()
    const username = name.trim()
    if (username) socketRef.current?.emit('chat:join', username)
  }

  const sendMessage = (event) => {
    event.preventDefault()
    if (draft.trim() && name.trim() && connected) {
      socketRef.current?.emit('chat:message', draft)
      setDraft('')
    }
  }

  return (
    <main className="live-chat-page">
      <section className="live-chat-card">
        {runtimeError && <div className="chat-runtime-error" role="alert">{runtimeError}</div>}
        {requiresLogin && <div className="chat-runtime-error" role="alert">Please <Link to="/login">log in</Link> before joining the live room.</div>}
        <div className="live-chat-heading">
          <div><span className="ai-overline">REAL-TIME ROOM</span><h1>SECE Live Chat</h1></div>
          <span className={connected ? 'chat-status online' : 'chat-status'}>{connected ? '● Connected' : '○ Offline'}</span>
        </div>
        <form className="chat-name-form" onSubmit={joinRoom}>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your display name" maxLength={40} disabled={requiresLogin} />
          <button type="submit" disabled={!name.trim() || !connected}>Join room</button>
        </form>
        <div className="chat-messages" aria-live="polite">
          {messages.map((message, index) => (
            <div className={message.type === 'system' ? 'chat-system-message' : 'chat-message'} key={`${message.text}-${index}`}>
              {message.type === 'message' && <strong>{message.sender}</strong>}
              <span>{message.text}</span>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
        <form className="chat-send-form" onSubmit={sendMessage}>
          <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={name ? 'Write a message...' : 'Join the room first'} maxLength={500} disabled={!name.trim() || !connected} />
          <button type="submit" disabled={!draft.trim() || !name.trim() || !connected}>Send</button>
        </form>
      </section>
    </main>
  )
}

export default LiveChat
