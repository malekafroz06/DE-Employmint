import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Filter, Search, X } from 'lucide-react'

/**
 * Excel-style column filter.
 *
 * options:  [{ value, label, count }]  — every value in the column (with counts)
 * selected: null (no filter = everything) or an array of ticked values
 * onApply:  (null | string[]) => void
 */
export default function ExcelFilter({ title, options, selected, onApply }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [checked, setChecked] = useState(new Set())
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const btnRef = useRef(null)
  const panelRef = useRef(null)

  const active = selected !== null
  const allValues = useMemo(() => options.map((o) => o.value), [options])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
  }, [options, query])

  const openPanel = () => {
    setQuery('')
    setChecked(new Set(selected === null ? allValues : selected))
    setOpen(true)
  }

  // Position the panel under the button (fixed, so table scrolling can't clip it)
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return
    const place = () => {
      const r = btnRef.current.getBoundingClientRect()
      const width = 288
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8))
      setPos({ top: r.bottom + 6, left })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  // Close on outside click / Escape
  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (panelRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const visibleChecked = visible.filter((o) => checked.has(o.value)).length
  const allVisibleChecked = visible.length > 0 && visibleChecked === visible.length
  const someVisibleChecked = visibleChecked > 0 && !allVisibleChecked

  const toggleAll = () => {
    const next = new Set(checked)
    if (allVisibleChecked) visible.forEach((o) => next.delete(o.value))
    else visible.forEach((o) => next.add(o.value))
    setChecked(next)
  }

  const toggle = (value) => {
    const next = new Set(checked)
    next.has(value) ? next.delete(value) : next.add(value)
    setChecked(next)
  }

  // Like Excel: with a search typed, OK keeps only the ticked items that match it
  const result = query.trim()
    ? visible.filter((o) => checked.has(o.value)).map((o) => o.value)
    : allValues.filter((v) => checked.has(v))
  const canApply = result.length > 0

  const apply = () => {
    if (!canApply) return
    const everything = !query.trim() && result.length === allValues.length
    onApply(everything ? null : result)
    setOpen(false)
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openPanel())}
        title={`Filter ${title}`}
        aria-label={`Filter ${title}`}
        className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors ${
          active
            ? 'bg-red-600 border-red-600 text-white'
            : 'bg-white border-gray-300 text-gray-500 hover:text-gray-800 hover:border-gray-400'
        }`}
      >
        <Filter size={12} />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            style={{ top: pos.top, left: pos.left }}
            className="fixed z-[60] w-72 bg-white rounded-xl border border-gray-200 shadow-2xl normal-case tracking-normal font-normal text-left"
          >
            <div className="flex items-center justify-between px-3 pt-3">
              <p className="text-sm font-semibold text-gray-900">Filter {title}</p>
              {active && (
                <button
                  type="button"
                  onClick={() => { onApply(null); setOpen(false) }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                >
                  <X size={12} /> Clear filter
                </button>
              )}
            </div>

            <div className="p-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && apply()}
                  placeholder="Search"
                  className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </div>

            <div className="mx-3 border border-gray-200 rounded-lg max-h-64 overflow-y-auto py-1">
              {visible.length === 0 ? (
                <p className="px-3 py-4 text-center text-sm text-gray-400">No matches</p>
              ) : (
                <>
                  <label className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-800 font-medium hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      className="accent-red-600"
                      checked={allVisibleChecked}
                      ref={(el) => { if (el) el.indeterminate = someVisibleChecked }}
                      onChange={toggleAll}
                    />
                    {query.trim() ? '(Select All Search Results)' : '(Select All)'}
                  </label>
                  {visible.map((o) => (
                    <label
                      key={o.value}
                      className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        className="accent-red-600"
                        checked={checked.has(o.value)}
                        onChange={() => toggle(o.value)}
                      />
                      <span className={`flex-1 truncate ${o.label === '(Blanks)' ? 'italic text-gray-500' : ''}`} title={o.label}>
                        {o.label}
                      </span>
                      <span className={`text-xs tabular-nums ${o.count ? 'text-gray-500' : 'text-gray-300'}`}>{o.count}</span>
                    </label>
                  ))}
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 p-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={apply}
                disabled={!canApply}
                className="px-5 py-1.5 text-sm rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-40"
              >
                OK
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
