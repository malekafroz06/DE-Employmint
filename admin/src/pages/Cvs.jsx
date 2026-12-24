import { useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { useAdmin } from '../context/AdminContext'
import ExcelFilter from '../components/ExcelFilter'
import { Search, ChevronLeft, ChevronRight, FileText, X, LayoutList, Rows3, ArrowRight } from 'lucide-react'

const PAGE_SIZE = 25
const NO_FILTERS = { state: null, city: null, sector: null } // null = everything

const COLUMNS = [
  { field: 'state', title: 'State' },
  { field: 'city', title: 'City' },
  { field: 'sector', title: 'Sector' },
]

const Cell = ({ value }) =>
  !value ? <span className="text-gray-300">—</span>
    : value === '(Blanks)' ? <span className="italic text-gray-400">(Blanks)</span>
    : <span>{value}</span>

export default function Cvs() {
  const { backendUrl } = useAdmin()
  const [view, setView] = useState('summary') // 'summary' | 'list'
  const [rows, setRows] = useState([])
  const [facets, setFacets] = useState({ state: [], city: [], sector: [] })
  const [pagination, setPagination] = useState({})
  const [totals, setTotals] = useState({ cvs: 0, all: 0 })
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState(NO_FILTERS)

  const fetchCvs = useCallback(async () => {
    setLoading(true)
    try {
      const params = { view, page, limit: PAGE_SIZE, search }
      if (filters.state) params.states = JSON.stringify(filters.state)
      if (filters.city) params.cities = JSON.stringify(filters.city)
      if (filters.sector) params.sectors = JSON.stringify(filters.sector)
      const { data } = await axios.get(`${backendUrl}/api/admin/cvs`, { params })
      if (data.success) {
        setRows(data.view === 'summary' ? data.groups : data.cvs)
        setFacets(data.facets)
        setPagination(data.pagination)
        setTotals({ cvs: data.totalCvs, all: data.totalAll })
      } else {
        toast.error(data.message || 'Failed to load CVs')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load CVs')
    } finally {
      setLoading(false)
    }
  }, [backendUrl, view, page, search, filters])

  useEffect(() => {
    const t = setTimeout(fetchCvs, 300)
    return () => clearTimeout(t)
  }, [fetchCvs])

  const setFilter = (field, value) => { setFilters((f) => ({ ...f, [field]: value })); setPage(1) }
  const switchView = (v) => { if (v !== view) { setRows([]); setView(v); setPage(1) } }

  // Summary row → list of exactly those CVs
  const openGroup = (g) => {
    setFilters({ state: [g.stateKey], city: [g.cityKey], sector: [g.sectorKey] })
    setRows([])
    setView('list')
    setPage(1)
  }

  const labelsOf = (values, options) => values.map((v) => options.find((o) => o.value === v)?.label || v)
  const hasFilters = COLUMNS.some(({ field }) => filters[field] !== null)
  const fileHref = (url) => (!url ? '' : /^https?:\/\//i.test(url) ? url : `${backendUrl}${url}`)
  const isSummary = view === 'summary'
  const colCount = isSummary ? 4 : 5

  const headerCell = ({ field, title }) => (
    <th key={field} className="px-5 py-3">
      <div className="flex items-center gap-2">
        {title}
        <ExcelFilter
          title={title}
          options={facets[field] || []}
          selected={filters[field]}
          onApply={(v) => setFilter(field, v)}
        />
      </div>
    </th>
  )

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            CVs <span className="text-gray-400 text-base font-normal">({totals.cvs}{hasFilters || search ? ` of ${totals.all}` : ''})</span>
          </h2>
          <p className="text-sm text-gray-500">
            {isSummary
              ? 'Number of CVs for each State, City and Sector — click a row to see those CVs.'
              : "Every CV on the portal — recruiter uploads and candidates' own — A to Z."}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          {/* View switch */}
          <div className="inline-flex p-1 bg-white border border-gray-200 rounded-xl text-sm font-medium self-start">
            {[
              { v: 'summary', label: 'Summary', icon: Rows3 },
              { v: 'list', label: 'All CVs', icon: LayoutList },
            ].map(({ v, label, icon: Icon }) => (
              <button
                key={v}
                onClick={() => switchView(v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                  view === v ? 'bg-gradient-to-r from-red-600 to-red-500 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
          <div className="relative sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Search name, email, city…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            />
          </div>
        </div>
      </div>

      {/* Active filters */}
      {hasFilters && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {COLUMNS.filter(({ field }) => filters[field]).map(({ field, title }) => (
            <span key={field} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-700 border border-red-100">
              {title}: {labelsOf(filters[field], facets[field] || []).join(', ')}
              <button onClick={() => setFilter(field, null)} aria-label={`Clear ${title} filter`}><X size={13} /></button>
            </span>
          ))}
          <button
            onClick={() => { setFilters(NO_FILTERS); setPage(1) }}
            className="text-gray-500 hover:text-gray-800 underline underline-offset-2"
          >
            Clear all filters
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                {!isSummary && <th className="px-5 py-3">Name</th>}
                {COLUMNS.map(headerCell)}
                <th className="px-5 py-3 text-right">{isSummary ? 'CVs' : 'CV'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && rows.length === 0 ? (
                <tr><td colSpan={colCount} className="text-center py-12 text-gray-400">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={colCount} className="text-center py-12 text-gray-400">No CVs found</td></tr>
              ) : isSummary ? (
                rows.map((g) => (
                  <tr
                    key={`${g.stateKey}|${g.cityKey}|${g.sectorKey}`}
                    onClick={() => openGroup(g)}
                    title="Show these CVs"
                    className={`group cursor-pointer hover:bg-red-50/50 transition-colors ${loading ? 'opacity-60' : ''}`}
                  >
                    <td className="px-5 py-3 text-gray-800"><Cell value={g.state} /></td>
                    <td className="px-5 py-3 text-gray-800"><Cell value={g.city} /></td>
                    <td className="px-5 py-3 text-gray-800"><Cell value={g.sector} /></td>
                    <td className="px-5 py-3 text-right">
                      <span className="inline-flex items-center gap-2">
                        <span className="min-w-[2.25rem] text-center px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-semibold tabular-nums">
                          {g.count}
                        </span>
                        <ArrowRight size={14} className="text-gray-300 group-hover:text-red-600 transition-colors" />
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                rows.map((c) => (
                  <tr key={`${c.source}-${c.id}`} className={`hover:bg-gray-50 transition-colors ${loading ? 'opacity-60' : ''}`}>
                    <td className="px-5 py-3 max-w-[280px]">
                      <p className="font-medium text-gray-900 truncate" title={c.name}>
                        {c.name || <span className="italic text-gray-400">No name</span>}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {c.source === 'candidate' ? 'Uploaded by candidate' : `Uploaded by ${c.uploadedBy || 'recruiter'}`}
                        {c.email && <> · {c.email}</>}
                      </p>
                    </td>
                    <td className="px-5 py-3 text-gray-700"><Cell value={c.state} /></td>
                    <td className="px-5 py-3 text-gray-700"><Cell value={c.city} /></td>
                    <td className="px-5 py-3 text-gray-700"><Cell value={c.sector} /></td>
                    <td className="px-5 py-3 text-right">
                      {c.fileUrl ? (
                        <a
                          href={fileHref(c.fileUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200"
                        >
                          <FileText size={13} /> View
                        </a>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {isSummary && rows.length > 0 && (
              <tfoot className="bg-gray-50 border-t border-gray-200">
                <tr>
                  <td colSpan={3} className="px-5 py-3 text-sm font-semibold text-gray-700">Total</td>
                  <td className="px-5 py-3 text-right">
                    <span className="inline-block min-w-[2.25rem] text-center px-2.5 py-1 mr-[22px] rounded-lg bg-red-600 text-white font-semibold tabular-nums">
                      {totals.cvs}
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {pagination.pages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100">
            <p className="text-sm text-gray-500">Page {pagination.page} of {pagination.pages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => p - 1)} disabled={page <= 1} className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"><ChevronLeft size={16} /></button>
              <button onClick={() => setPage((p) => p + 1)} disabled={page >= pagination.pages} className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50"><ChevronRight size={16} /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
