import { Building2, User, BadgeCheck, MapPin } from 'lucide-react'

// Company logo + name, with the employer's contact person, designation and
// location underneath. Used on the Companies and Posts tables.
export default function CompanyCell({ name, image, contactPersonName, contactPersonDesignation, location }) {
  const details = [
    { icon: User, value: contactPersonName, className: 'text-slate-600' },
    { icon: BadgeCheck, value: contactPersonDesignation, className: 'text-slate-500' },
    { icon: MapPin, value: location, className: 'text-slate-500' },
  ]

  return (
    <div className="flex items-start gap-3">
      {image ? (
        <img src={image} alt={name || ''} className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
      ) : (
        <div className="w-9 h-9 rounded-full bg-brand-100 flex items-center justify-center text-brand-600 flex-shrink-0">
          <Building2 size={16} />
        </div>
      )}
      <div className="min-w-0 space-y-0.5">
        <p className="font-semibold text-slate-800 truncate max-w-[260px]" title={name}>{name || '—'}</p>
        {details.map(({ icon: Icon, value, className }, i) => (
          <p key={i} className={`flex items-center gap-1.5 text-xs ${className}`}>
            <Icon size={12} className="text-slate-400 flex-shrink-0" />
            <span className="truncate max-w-[230px]" title={value || undefined}>{value || '—'}</span>
          </p>
        ))}
      </div>
    </div>
  )
}
