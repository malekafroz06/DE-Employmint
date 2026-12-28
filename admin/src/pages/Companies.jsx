import { useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { useAdmin } from '../context/AdminContext'
import { Search, Trash2, ChevronLeft, ChevronRight } from 'lucide-react'
import CompanyCell from '../components/CompanyCell'

const formatDate = (value) =>
  new Date(value).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })

const timeAgo = (value) => {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`
  const months = Math.floor(days / 30)
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`
  const years = Math.floor(days / 365)
  return `${years} year${years === 1 ? '' : 's'} ago`
}

export default function Companies() {
  const { backendUrl } = useAdmin()
  const [companies, setCompanies] = useState([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({})
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)

  const fetchCompanies = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await axios.get(`${backendUrl}/api/admin/companies`, {
        params: { page, limit: 10, search },
      })
      if (data.success) {
        setCompanies(data.companies)
        setPagination(data.pagination)
      }
    } catch {
      toast.error('Failed to fetch companies')
    } finally {
      setLoading(false)
    }
  }, [backendUrl, page, search])

  useEffect(() => {
    const timeout = setTimeout(fetchCompanies, 300)
    return () => clearTimeout(timeout)
  }, [fetchCompanies])

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this company? This will also delete all their jobs, applications, and sub-users.')) return
    setDeletingId(id)
    try {
      const { data } = await axios.delete(`${backendUrl}/api/admin/companies/${id}`)
      if (data.success) {
        toast.success('Company deleted')
        fetchCompanies()
      }
    } catch {
      toast.error('Failed to delete company')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-800">Companies <span className="text-slate-400 text-base font-normal">({pagination.total ?? 0})</span></h2>
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="Search name, email, contact, location…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="text-left px-5 py-3 font-medium text-slate-600">Company</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600 hidden sm:table-cell">Email</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600 hidden md:table-cell">Phone</th>
                <th className="text-center px-5 py-3 font-medium text-slate-600">Job Posts</th>
                <th className="text-center px-5 py-3 font-medium text-slate-600">Applications</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600 hidden md:table-cell">Last Login</th>
                <th className="text-left px-5 py-3 font-medium text-slate-600 hidden lg:table-cell">Joined</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr><td colSpan={8} className="text-center py-12 text-slate-400">Loading…</td></tr>
              ) : companies.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-slate-400">No companies found</td></tr>
              ) : companies.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-5 py-3.5">
                    <CompanyCell {...c} />
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 hidden sm:table-cell">{c.email}</td>
                  <td className="px-5 py-3.5 text-slate-500 hidden md:table-cell">{c.phone || '—'}</td>
                  <td className="px-5 py-3.5 text-center">
                    <span className="inline-flex min-w-[2rem] justify-center rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                      {c.jobCount ?? 0}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <span className="inline-flex min-w-[2rem] justify-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {c.applicationCount ?? 0}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 hidden md:table-cell whitespace-nowrap">
                    {c.lastLoginAt ? (
                      <>
                        <p className="text-slate-600">{formatDate(c.lastLoginAt)}</p>
                        <p className="text-xs text-slate-400">{timeAgo(c.lastLoginAt)}</p>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">Not recorded yet</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-slate-400 hidden lg:table-cell">
                    {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => handleDelete(c._id)}
                      disabled={deletingId === c._id}
                      className="text-slate-400 hover:text-red-500 transition-colors disabled:opacity-40"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagination.pages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100">
            <p className="text-sm text-slate-500">Page {pagination.page} of {pagination.pages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => p - 1)} disabled={page === 1} className="p-1.5 rounded border border-slate-200 disabled:opacity-40 hover:bg-slate-50">
                <ChevronLeft size={16} />
              </button>
              <button onClick={() => setPage(p => p + 1)} disabled={page >= pagination.pages} className="p-1.5 rounded border border-slate-200 disabled:opacity-40 hover:bg-slate-50">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
