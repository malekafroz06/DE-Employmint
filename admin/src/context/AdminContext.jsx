import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import axios from 'axios'

const AdminContext = createContext(null)

const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000'

// Set the header before the first render so the session check below already sends it
const savedToken = localStorage.getItem('adminToken') || ''
if (savedToken) axios.defaults.headers.common['admin-token'] = savedToken

export function AdminProvider({ children }) {
  const [admin, setAdmin] = useState(null)
  const [token, setToken] = useState(savedToken)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(() => {
    setAdmin(null)
    setToken('')
    localStorage.removeItem('adminToken')
    localStorage.removeItem('adminUser') // left over from the old temporary login
    delete axios.defaults.headers.common['admin-token']
  }, [])

  const login = (adminData, adminToken) => {
    setAdmin(adminData)
    setToken(adminToken)
    localStorage.setItem('adminToken', adminToken)
    axios.defaults.headers.common['admin-token'] = adminToken
  }

  // Sign-in expired or revoked (any admin API answering 401) → back to the login page
  useEffect(() => {
    const id = axios.interceptors.response.use(
      (res) => res,
      (err) => {
        const url = err.config?.url || ''
        if (err.response?.status === 401 && url.includes('/api/admin/') && !url.endsWith('/api/admin/login')) {
          logout()
        }
        return Promise.reject(err)
      }
    )
    return () => axios.interceptors.response.eject(id)
  }, [logout])

  // Check the saved session once on load
  useEffect(() => {
    if (!savedToken) { setLoading(false); return }
    axios.get(`${backendUrl}/api/admin/profile`)
      .then(({ data }) => (data.success ? setAdmin(data.admin) : logout()))
      .catch(() => logout())
      .finally(() => setLoading(false))
  }, [logout])

  return (
    <AdminContext.Provider value={{ admin, token, loading, login, logout, backendUrl }}>
      {children}
    </AdminContext.Provider>
  )
}

export const useAdmin = () => useContext(AdminContext)
