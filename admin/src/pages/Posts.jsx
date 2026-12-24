import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { useAdmin } from '../context/AdminContext'
import { Search, Trash2, ChevronLeft, ChevronRight, Eye, EyeOff, Pencil, AlertTriangle } from 'lucide-react'

const formatSalary = (n) => (n ? `₹${Number(n).toLocaleString('en-IN')}` : '—')
const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export default function Posts() {
  const { backendUrl } = useAdmin()
  const navigate = useNavigate()
  const [posts, setPosts] = useState([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({})
  const [loading, setLoading] = useState(true)
  const [actionId, setActionId] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null) // post object

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await axios.get(`${backendUrl}/api/admin/jobs`, {
        params: { page, limit: 10, search },
      })
      if (data.success) {
        setPosts(data.jobs)
        setPagination(data.pagination)
      } else {
        toast.error(data.message || 'Failed to fetch posts')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch posts')
    } finally {
      setLoading(false)
    }
  }, [backendUrl, page, search])

  useEffect(() => {
    const timeout = setTimeout(fetchPosts, 300)
    return () => clearTimeout(timeout)
  }, [fetchPosts])

  const handleDelete = async () => {
    const post = confirmDelete
    if (!post) return
    setActionId(post._id)
    try {
      const { data } = await axios.delete(`${backendUrl}/api/admin/jobs/${post._id}`)
      if (data.success) {
        toast.success('Post deleted')
        setConfirmDelete(null)
        // Step back a page if we just deleted the last post on this one
        if (posts.length === 1 && page > 1) setPage((p) => p - 1)
        else fetchPosts()
      } else {
        toast.error(data.message || 'Failed to delete post')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete post')
    } finally {
      setActionId(null)
    }
  }

  const handleToggle = async (id) => {
    setActionId(id)
    try {
      const { data } = await axios.patch(`${backendUrl}/api/admin/jobs/${id}/visibility`)
      if (data.success) {
        toast.success(data.message)
        setPosts((prev) => prev.map((p) => (p._id === id ? { ...p, visible: data.visible } : p)))
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change visibility')
    } finally {
      setActionId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            Posts <span className="text-gray-400 text-base font-normal">({pagination.total ?? 0})</span>
          </h2>
          <p className="text-sm text-gray-500">Every job post on the portal — edit, hide or delete any of them.</p>
        </div>
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
            placeholder="Search by job title…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                <th className="px-5 py-3">Post</th>
                <th className="px-5 py-3 hidden sm:table-cell">Company</th>
                <th className="px-5 py-3 hidden md:table-cell">Experience</th>
                <th className="px-5 py-3 hidden lg:table-cell">Location</th>
                <th className="px-5 py-3 hidden lg:table-cell">Salary</th>
                <th className="px-5 py-3 hidden xl:table-cell">Posted</th>
                <th className="px-5 py-3 text-center">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={8} className="text-center py-12 text-gray-400">Loading…</td></tr>
              ) : posts.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-gray-400">No posts found</td></tr>
              ) : posts.map((p) => (
                <tr key={p._id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3.5 max-w-[220px]">
                    <p className="font-medium text-gray-900 truncate" title={p.title}>{p.title}</p>
                    {p.jobcategory && p.jobcategory !== 'Not specified' && (
                      <p className="text-xs text-gray-500 truncate">{p.jobcategory}</p>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-gray-600 hidden sm:table-cell">
                    <div className="flex items-center gap-2">
                      {p.companyId?.image && <img src={p.companyId.image} className="w-6 h-6 rounded-full object-cover" alt="" />}
                      <span className="truncate max-w-[140px]">{p.companyId?.name || '—'}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-gray-600 hidden md:table-cell whitespace-nowrap">{p.level || '—'}</td>
                  <td className="px-5 py-3.5 text-gray-600 hidden lg:table-cell truncate max-w-[160px]" title={p.location}>{p.location || '—'}</td>
                  <td className="px-5 py-3.5 text-gray-600 hidden lg:table-cell whitespace-nowrap">{formatSalary(p.salary)}</td>
                  <td className="px-5 py-3.5 text-gray-500 hidden xl:table-cell whitespace-nowrap">{formatDate(p.date)}</td>
                  <td className="px-5 py-3.5 text-center">
                    <button
                      onClick={() => handleToggle(p._id)}
                      disabled={actionId === p._id}
                      title={p.visible ? 'Live — click to hide' : 'Hidden — click to make live'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors disabled:opacity-40 ${
                        p.visible
                          ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                          : 'bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200'
                      }`}
                    >
                      {p.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                      {p.visible ? 'Live' : 'Hidden'}
                    </button>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => navigate(`/posts/${p._id}/edit`)}
                        title="Edit post"
                        className="p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => setConfirmDelete(p)}
                        disabled={actionId === p._id}
                        title="Delete post"
                        className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagination.pages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100">
            <p className="text-sm text-gray-500">Page {pagination.page} of {pagination.pages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => p - 1)} disabled={page === 1} className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"><ChevronLeft size={16} /></button>
              <button onClick={() => setPage((p) => p + 1)} disabled={page >= pagination.pages} className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"><ChevronRight size={16} /></button>
            </div>
          </div>
        )}
      </div>

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => actionId || setConfirmDelete(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="text-red-600" size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">Delete this post?</h3>
                <p className="text-sm text-gray-600 mt-1">
                  <span className="font-medium">{confirmDelete.title}</span>
                  {confirmDelete.companyId?.name && <> at {confirmDelete.companyId.name}</>} will be removed
                  for good, together with <span className="font-medium">all its applications</span>. This can't be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setConfirmDelete(null)}
                disabled={!!actionId}
                className="px-4 py-2 text-sm rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={!!actionId}
                className="px-4 py-2 text-sm rounded-xl bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {actionId ? 'Deleting…' : 'Delete post'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
