import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import axios from 'axios'
import Quill from 'quill'
import 'quill/dist/quill.snow.css'
import { toast } from 'react-toastify'
import { useAdmin } from '../context/AdminContext'
import { ArrowLeft, Save, Building2 } from 'lucide-react'
import {
  JobChannels, SectorCategories, JobSectors, CategoryProducts, ExperienceLevels, NoticePeriods,
} from '../config/jobOptions'

const OTHER = 'Other'

const inputCls =
  'w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500'

function Field({ label, required, hint, children, className = '' }) {
  return (
    <div className={className}>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  )
}

// A dropdown of preset options plus "Other", which reveals a text box.
// `value` is always the final string that gets saved.
function SelectWithOther({ options, value, onChange, placeholder }) {
  const isPreset = options.includes(value)
  const [otherMode, setOtherMode] = useState(!isPreset && !!value)
  const selectValue = otherMode ? OTHER : isPreset ? value : ''

  return (
    <>
      <select
        className={inputCls}
        value={selectValue}
        onChange={(e) => {
          if (e.target.value === OTHER) { setOtherMode(true); onChange('') }
          else { setOtherMode(false); onChange(e.target.value) }
        }}
      >
        {!selectValue && <option value="">Select…</option>}
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
        <option value={OTHER}>Add</option>
      </select>
      {otherMode && (
        <input
          className={`${inputCls} mt-2`}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </>
  )
}

export default function EditPost() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { backendUrl } = useAdmin()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [company, setCompany] = useState(null)
  const [form, setForm] = useState(null)
  const [initialDescription, setInitialDescription] = useState('')

  const editorRef = useRef(null)
  const quillRef = useRef(null)

  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }))

  // Load the post
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await axios.get(`${backendUrl}/api/admin/jobs/${id}`)
        if (cancelled) return
        if (!data.success) throw new Error(data.message)
        const j = data.job
        setCompany(j.companyId)
        setInitialDescription(j.description || '')
        setForm({
          title: j.title || j.designation || '',
          salary: j.salary ? String(j.salary) : '',
          location: j.location || '',
          sector: j.sector || '',
          jobcategory: j.jobcategory && j.jobcategory !== 'Not specified' ? j.jobcategory : '',
          product: Array.isArray(j.product) ? j.product : [],
          level: j.level || '',
          jobchannel: j.jobchannel && j.jobchannel !== 'Not specified' ? j.jobchannel : '',
          noticeperiod: j.noticeperiod && j.noticeperiod !== 'Not specified' ? j.noticeperiod : '',
          department: j.department || '',
          ageMin: j.ageMin ? String(j.ageMin) : '',
          ageMax: j.ageMax ? String(j.ageMax) : '',
          gender: ['Any', 'Male', 'Female'].includes(j.gender) ? j.gender : 'Any',
          visible: j.visible !== false,
        })
      } catch (err) {
        if (cancelled) return
        toast.error(err.response?.data?.message || err.message || 'Failed to load post')
        navigate('/posts', { replace: true })
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [backendUrl, id, navigate])

  // Rich-text editor for the description (same editor as the recruiter form)
  useEffect(() => {
    if (loading || quillRef.current || !editorRef.current) return
    quillRef.current = new Quill(editorRef.current, {
      theme: 'snow',
      modules: {
        toolbar: [
          ['bold', 'italic', 'underline', 'strike'],
          [{ header: [1, 2, 3, false] }],
          [{ list: 'ordered' }, { list: 'bullet' }],
          [{ indent: '-1' }, { indent: '+1' }],
          [{ align: [] }],
          ['link'],
          ['clean'],
        ],
      },
      placeholder: 'Job description…',
    })
    quillRef.current.root.innerHTML = initialDescription
  }, [loading, initialDescription])

  if (loading || !form) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600" />
      </div>
    )
  }

  const categoryOptions = SectorCategories[form.sector] || []
  const presetProducts = CategoryProducts[form.jobcategory] || []
  // Keep products already on the post visible even if they aren't in the preset list
  const productChips = [...presetProducts, ...form.product.filter((p) => !presetProducts.includes(p))]

  const toggleProduct = (p) =>
    set('product')(form.product.includes(p) ? form.product.filter((x) => x !== p) : [...form.product, p])

  const handleSectorChange = (sector) => {
    setForm((f) => {
      const cats = SectorCategories[sector] || []
      const keepCategory = cats.includes(f.jobcategory)
      return { ...f, sector, jobcategory: keepCategory ? f.jobcategory : cats[0] || '', product: keepCategory ? f.product : [] }
    })
  }

  const handleCategoryChange = (jobcategory) => {
    setForm((f) => (f.jobcategory === jobcategory ? f : { ...f, jobcategory, product: [] }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const description = quillRef.current ? quillRef.current.root.innerHTML : initialDescription
    const descriptionText = quillRef.current ? quillRef.current.getText().trim() : ''
    const salaryNum = Number(form.salary)

    if (!form.title.trim()) return toast.error('Job title is required')
    if (!(salaryNum > 0)) return toast.error('Please enter a valid salary')
    if (!form.location.trim()) return toast.error('Please add at least one location')
    if (!form.level.trim()) return toast.error('Please choose an experience level')
    if (!descriptionText) return toast.error('Job description is required')
    const ageMin = form.ageMin ? Number(form.ageMin) : null
    const ageMax = form.ageMax ? Number(form.ageMax) : null
    if ([ageMin, ageMax].some((n) => n !== null && (!Number.isInteger(n) || n < 18 || n > 70))) {
      return toast.error('Age must be a whole number between 18 and 70')
    }
    if (ageMin !== null && ageMax !== null && ageMin > ageMax) {
      return toast.error('Minimum age cannot be more than maximum age')
    }

    setSaving(true)
    try {
      const { data } = await axios.put(`${backendUrl}/api/admin/jobs/${id}`, {
        title: form.title.trim(),
        designation: form.title.trim(),
        description,
        salary: salaryNum,
        location: form.location
          .split(/[,;\n]+/).map((l) => l.trim()).filter(Boolean).join(', '),
        sector: form.sector.trim(),
        jobcategory: form.jobcategory.trim(),
        product: form.product,
        level: form.level.trim(),
        jobchannel: form.jobchannel.trim(),
        noticeperiod: form.noticeperiod.trim(),
        department: form.department.trim(),
        ageMin,
        ageMax,
        gender: form.gender,
        visible: form.visible,
      })
      if (data.success) {
        toast.success('Post updated')
        navigate('/posts')
      } else {
        toast.error(data.message || 'Failed to update post')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update post')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/posts" className="p-2 rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50" title="Back to posts">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h2 className="text-xl font-bold text-gray-900">Edit Post</h2>
            <p className="text-sm text-gray-500 flex items-center gap-1.5">
              <Building2 size={14} /> {company?.name || 'Unknown company'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/posts" className="px-4 py-2 text-sm rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm rounded-xl bg-gradient-to-r from-red-600 to-red-500 text-white font-medium shadow-md shadow-red-200 hover:from-red-700 hover:to-red-600 disabled:opacity-50"
          >
            <Save size={15} />
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>

      {/* Basics */}
      <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Basic information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Job title / Designation" required className="md:col-span-2">
            <input className={inputCls} value={form.title} onChange={(e) => set('title')(e.target.value)} />
          </Field>
          <Field
            label="Salary (₹)"
            required
            hint={Number(form.salary) > 0
              ? `= ${Math.round((Number(form.salary) / 100000) * 100) / 100} LPA (annual CTC)`
              : 'Annual CTC in rupees, e.g. 300000 = 3 LPA'}
          >
            <input
              type="number"
              min="1"
              className={inputCls}
              value={form.salary}
              onChange={(e) => set('salary')(e.target.value)}
            />
          </Field>
          <Field label="Location(s)" required hint="Separate multiple locations with commas.">
            <input className={inputCls} value={form.location} onChange={(e) => set('location')(e.target.value)} />
          </Field>
          <Field label="Status" className="md:col-span-2">
            <label className="inline-flex items-center gap-3 cursor-pointer select-none">
              <button
                type="button"
                role="switch"
                aria-checked={form.visible}
                onClick={() => set('visible')(!form.visible)}
                className={`relative w-11 h-6 rounded-full transition-colors ${form.visible ? 'bg-green-500' : 'bg-gray-300'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.visible ? 'translate-x-5' : ''}`} />
              </button>
              <span className="text-sm text-gray-700">
                {form.visible ? 'Live — candidates can see and apply' : 'Hidden — not shown to candidates'}
              </span>
            </label>
          </Field>
        </div>
      </section>

      {/* Description */}
      <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6">
        <h3 className="font-semibold text-gray-900 mb-4">
          Job description <span className="text-red-500">*</span>
        </h3>
        <div className="[&_.ql-toolbar]:rounded-t-xl [&_.ql-container]:rounded-b-xl [&_.ql-editor]:min-h-[220px]">
          <div ref={editorRef} />
        </div>
      </section>

      {/* Details */}
      <section className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Job details</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <Field label="Sector">
            <SelectWithOther options={JobSectors} value={form.sector} onChange={handleSectorChange} placeholder="Add sector" />
          </Field>

          <Field label="Category">
            {categoryOptions.length > 0 ? (
              <SelectWithOther
                key={form.sector}
                options={categoryOptions}
                value={form.jobcategory}
                onChange={handleCategoryChange}
                placeholder="Add category"
              />
            ) : (
              <input
                className={inputCls}
                placeholder="Add category"
                value={form.jobcategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
              />
            )}
          </Field>

          <Field label="Experience level" required>
            <select className={inputCls} value={form.level} onChange={(e) => set('level')(e.target.value)}>
              {!form.level && <option value="">Select…</option>}
              {/* Older posts may use a level that's no longer in the list — keep it selectable */}
              {form.level && !ExperienceLevels.includes(form.level) && <option value={form.level}>{form.level}</option>}
              {ExperienceLevels.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>

          <Field label="Product" className="md:col-span-2 lg:col-span-3" hint={productChips.length ? 'Select all that apply.' : 'Separate multiple products with commas.'}>
            {productChips.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {productChips.map((p) => {
                  const on = form.product.includes(p)
                  return (
                    <button
                      type="button"
                      key={p}
                      onClick={() => toggleProduct(p)}
                      className={`px-3.5 py-1.5 rounded-full border text-sm font-medium transition-colors ${
                        on ? 'bg-red-600 border-red-600 text-white' : 'bg-white border-gray-300 text-gray-700 hover:border-red-400'
                      }`}
                    >
                      {p}
                    </button>
                  )
                })}
              </div>
            ) : (
              <input
                className={inputCls}
                placeholder="e.g. Home Loans, LAP"
                value={form.product.join(', ')}
                onChange={(e) => set('product')(e.target.value.split(',').map((p) => p.trimStart()))}
                onBlur={() => set('product')(form.product.map((p) => p.trim()).filter(Boolean))}
              />
            )}
          </Field>

          <Field label="Channel">
            <SelectWithOther options={JobChannels} value={form.jobchannel} onChange={set('jobchannel')} placeholder="Add channel" />
          </Field>

          <Field label="Notice period">
            <select className={inputCls} value={form.noticeperiod} onChange={(e) => set('noticeperiod')(e.target.value)}>
              {!form.noticeperiod && <option value="">Not specified</option>}
              {form.noticeperiod && !NoticePeriods.includes(form.noticeperiod) && (
                <option value={form.noticeperiod}>{form.noticeperiod}</option>
              )}
              {NoticePeriods.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </Field>

          <Field label="Department">
            <input
              className={inputCls}
              placeholder="e.g. Sales, Operations, HR"
              value={form.department}
              onChange={(e) => set('department')(e.target.value)}
            />
          </Field>

          <Field label="Age" hint="Years. Leave empty if there is no age limit.">
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="18"
                max="70"
                placeholder="From"
                aria-label="Minimum age"
                className={`${inputCls} min-w-0`}
                value={form.ageMin}
                onChange={(e) => set('ageMin')(e.target.value)}
              />
              <span className="text-sm text-gray-400">to</span>
              <input
                type="number"
                min="18"
                max="70"
                placeholder="To"
                aria-label="Maximum age"
                className={`${inputCls} min-w-0`}
                value={form.ageMax}
                onChange={(e) => set('ageMax')(e.target.value)}
              />
            </div>
          </Field>

          <Field label="Gender">
            <select className={inputCls} value={form.gender} onChange={(e) => set('gender')(e.target.value)}>
              {['Any', 'Male', 'Female'].map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </Field>
        </div>
      </section>
    </form>
  )
}
