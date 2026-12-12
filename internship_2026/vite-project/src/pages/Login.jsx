import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import API from '../services/api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [formData, setFormData] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [message, setMessage] = useState(location.state?.message || '')
  const [loading, setLoading] = useState(false)

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value })
    setError('')
    setMessage('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const { data } = await API.post('/auth/login', formData)
      localStorage.setItem('authToken', data.token)
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          (requestError.code === 'ERR_NETWORK'
            ? 'Cannot reach the backend. Make sure it is running on port 3000.'
            : 'Unable to log in. Please try again.'),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <p className="auth-eyebrow">Welcome back</p>
        <h1 id="login-title">Log in to your account</h1>
        <p className="auth-subtitle">Use the account you created with the SECE API.</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" value={formData.email} onChange={handleChange} autoComplete="email" required />
          </div>
          <div className="auth-field">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" value={formData.password} onChange={handleChange} autoComplete="current-password" required />
          </div>
          <Button type="submit" disabled={loading}>{loading ? 'Logging in...' : 'Log in'}</Button>
          {message && <p className="auth-success" role="status">{message}</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
        </form>

        <p className="auth-footer">Don&apos;t have an account? <Link to="/register">Create one</Link></p>
      </section>
    </main>
  )
}

export default Login
