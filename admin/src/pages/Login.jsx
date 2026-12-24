import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { useAdmin } from '../context/AdminContext'
import axios from 'axios'
import { Lock, Mail, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import logo from '../assets/DELogoTransparent.png'

export default function Login() {
  const { admin, loading: authLoading, login, backendUrl } = useAdmin()
  const navigate = useNavigate()

  const [form, setForm] = useState({ email: '', password: '' })
  const [showPass, setShowPass] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Already signed in → go straight to the panel
  if (!authLoading && admin) return <Navigate to="/dashboard" replace />

  const handleChange = (field) => (e) => {
    setForm({ ...form, [field]: e.target.value })
    if (error) setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const { data } = await axios.post(`${backendUrl}/api/admin/login`, {
        email: form.email.trim(),
        password: form.password,
      })
      if (data.success) {
        login(data.admin, data.token)
        toast.success(`Welcome back, ${data.admin.name}!`)
        navigate('/dashboard', { replace: true })
      } else {
        setError(data.message || 'Invalid email or password')
      }
    } catch (err) {
      const status = err.response?.status
      setError(
        status === 401 ? 'Invalid email or password'
          : status === 429 ? err.response.data?.message || 'Too many attempts. Please try again later.'
          : err.response?.data?.message || 'Could not reach the server. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 p-8">
          {/* Brand */}
          <div className="text-center mb-8">
            <img src={logo} alt="DE-Employmint" className="h-14 mx-auto mb-4 object-contain" />
            <h1 className="text-2xl font-bold text-slate-800">Admin Panel</h1>
            <p className="text-slate-500 text-sm mt-1">Sign in to manage DE-Employmint</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  autoFocus
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm"
                  placeholder="admin@demploymint.com"
                  value={form.email}
                  onChange={handleChange('email')}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="w-full pl-10 pr-10 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 text-sm"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={handleChange('password')}
                />
                <button
                  type="button"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  onClick={() => setShowPass(!showPass)}
                >
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !form.email || !form.password}
              className="w-full bg-brand-600 hover:bg-brand-700 disabled:bg-brand-300 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-lg transition-colors text-sm"
            >
              {submitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400 mt-6">
          <ShieldCheck size={14} />
          Authorized personnel only
        </p>
      </div>
    </div>
  )
}
