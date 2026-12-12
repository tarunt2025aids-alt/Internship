import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import API from '../services/api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

function Register() {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value })
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setLoading(true)
    setError('')
    try {
      await API.post('/auth/register', formData)
      navigate('/login', { replace: true, state: { message: 'Account created successfully. Please log in.' } })
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          (requestError.code === 'ERR_NETWORK'
            ? 'Cannot reach the backend. Make sure it is running on port 3000.'
            : 'Unable to create your account. Please try again.'),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="register-title">
        <p className="auth-eyebrow">Get started</p>
        <h1 id="register-title">Create your account</h1>
        <p className="auth-subtitle">Register to use the SECE application.</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" type="text" value={formData.name} onChange={handleChange} autoComplete="name" required />
          </div>
          <div className="auth-field">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" value={formData.email} onChange={handleChange} autoComplete="email" required />
          </div>
          <div className="auth-field">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" value={formData.password} onChange={handleChange} autoComplete="new-password" minLength={8} required />
          </div>
          <Button type="submit" disabled={loading}>{loading ? 'Creating account...' : 'Create account'}</Button>
          {error && <p className="auth-error" role="alert">{error}</p>}
        </form>

        <p className="auth-footer">Already have an account? <Link to="/login">Log in</Link></p>
      </section>
    </main>
  )
}

export default Register
