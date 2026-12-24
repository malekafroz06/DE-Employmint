import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAdmin } from '../context/AdminContext'
import {
  LayoutDashboard,
  Users,
  Building2,
  Briefcase,
  FileText,
  MessageSquare,
  LogOut,
  Menu,
  X,
  ChevronRight,
  FileUser,
} from 'lucide-react'
import { useState } from 'react'
import logo from '../assets/DELogoTransparent.png'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/users', label: 'Users', icon: Users },
  { to: '/companies', label: 'Companies', icon: Building2 },
  { to: '/posts', label: 'Posts', icon: Briefcase },
  { to: '/cvs', label: 'CVs', icon: FileUser },
  { to: '/applications', label: 'Applications', icon: FileText },
  { to: '/inquiries', label: 'Inquiries', icon: MessageSquare },
]

// Sidebar styled to match the recruiter dashboard in the main app (client/src/pages/Dashboard.jsx)
function Sidebar({ admin, onNavigate, onLogout, onClose }) {
  return (
    <aside className="relative w-64 sm:w-72 h-full bg-white flex flex-col justify-between border-r border-gray-200 shadow-xl">
      {onClose && (
        <button
          onClick={onClose}
          aria-label="Close menu"
          className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-700 z-10"
        >
          <X size={20} />
        </button>
      )}

      <div className="p-4 sm:p-5 flex-1 overflow-y-auto">
        {/* Brand */}
        <div className="flex items-center gap-2.5 mb-5 sm:mb-6">
          <img src={logo} alt="Logo" className="h-8 sm:h-9 w-auto object-contain flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-gray-900 font-bold text-sm sm:text-base leading-tight truncate">DE employmint</p>
            <p className="text-[10px] sm:text-[11px] font-medium text-gray-600 tracking-wide truncate">Admin Panel</p>
          </div>
        </div>

        <p className="px-2 mb-2 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-gray-400">
          Menu
        </p>

        <nav className="space-y-1 sm:space-y-1.5">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-sm font-medium ${
                  isActive
                    ? 'bg-gradient-to-r from-red-600 to-red-500 text-white shadow-md shadow-red-200'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0 transition-colors duration-200 ${
                      isActive ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500 group-hover:text-gray-800'
                    }`}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="text-sm sm:text-[15px] truncate">{label}</span>
                  {isActive && <ChevronRight size={16} className="ml-auto text-white/80 flex-shrink-0" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* User + Sign out */}
      <div className="border-t border-gray-100 p-4 sm:p-5">
        <div className="flex items-center gap-3 p-2 rounded-xl">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white text-sm sm:text-base font-bold uppercase shadow-md flex-shrink-0 bg-gradient-to-br from-red-500 to-red-600">
            {admin?.name?.[0] || 'A'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate text-gray-900">{admin?.name}</p>
            <p className="text-xs truncate text-gray-500">{admin?.email}</p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="mt-3 flex items-center justify-center gap-2 text-sm font-medium text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 hover:text-red-700 w-full py-2 rounded-xl transition-all duration-200"
        >
          <LogOut size={15} />
          Sign out
        </button>
      </div>
    </aside>
  )
}

export default function Layout() {
  const { admin, logout } = useAdmin()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#f3f4f7]">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-shrink-0">
        <Sidebar admin={admin} onLogout={handleLogout} />
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="flex-shrink-0">
            <Sidebar
              admin={admin}
              onLogout={handleLogout}
              onNavigate={() => setSidebarOpen(false)}
              onClose={() => setSidebarOpen(false)}
            />
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Top bar (mobile) */}
        <div className="lg:hidden flex items-center px-4 py-3 border-b border-gray-200 bg-white flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="p-2 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-100"
          >
            <Menu size={20} />
          </button>
        </div>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
