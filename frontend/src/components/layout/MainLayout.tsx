import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useThemeContext } from '../../context/ThemeContext';
import clsx from 'clsx';
import NotificationBell from '../common/NotificationBell';
import {
  HiOutlineViewGrid, HiOutlineCube, HiOutlineTag, HiOutlineTruck,
  HiOutlineSwitchHorizontal, HiOutlineShoppingCart, HiOutlineOfficeBuilding,
  HiOutlineUsers, HiOutlineClipboardList, HiOutlineMenu, HiOutlineX,
  HiOutlineSun, HiOutlineMoon, HiOutlineLogout, HiOutlineChevronDown,
  HiOutlineCog, HiOutlineBriefcase,
} from 'react-icons/hi';

const navSections = [
  {
    label: 'Overview',
    items: [
      { path: '/', icon: HiOutlineViewGrid, label: 'Dashboard' },
    ],
  },
  {
    label: 'Inventory Management',
    items: [
      { path: '/materials', icon: HiOutlineCube, label: 'Materials' },
      { path: '/categories', icon: HiOutlineTag, label: 'Categories' },
      { path: '/warehouses', icon: HiOutlineOfficeBuilding, label: 'Warehouses', roles: ['admin', 'manager'] },
      { path: '/departments', icon: HiOutlineBriefcase, label: 'Departments', roles: ['admin', 'manager'] },
    ],
  },
  {
    label: 'Supply Chain',
    items: [
      { path: '/suppliers', icon: HiOutlineTruck, label: 'Suppliers' },
      { path: '/purchase-orders', icon: HiOutlineShoppingCart, label: 'Purchase Orders' },
      { path: '/transactions', icon: HiOutlineSwitchHorizontal, label: 'Transactions' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { path: '/users', icon: HiOutlineUsers, label: 'Users', roles: ['admin', 'manager'] },
      { path: '/audit', icon: HiOutlineClipboardList, label: 'Audit Log', roles: ['admin'] },
      { path: '/settings', icon: HiOutlineCog, label: 'Settings', roles: ['admin'] },
    ],
  },
];

export default function MainLayout() {
  const { user, logout, hasRole } = useAuth();
  const { mode, toggleTheme } = useThemeContext();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };
  const initials = user ? (user.first_name[0] + user.last_name[0]).toUpperCase() : '?';
  // Display avatar from user object (backend) or localStorage fallback
  const avatarUrl = user?.avatar_url || (user?.id ? (localStorage.getItem(`user_${user.id}_avatar`) || '') : '');

  const filteredSections = navSections
    .map(section => ({
      ...section,
      items: section.items.filter(item => !item.roles || item.roles.some(r => hasRole(r))),
    }))
    .filter(section => section.items.length > 0);

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-border">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <HiOutlineCube className="text-primary-500" size={24} />
          <span>MMS</span>
        </h2>
      </div>
      <nav className="flex-1 p-3 overflow-y-auto">
        {filteredSections.map((section, si) => (
          <div key={section.label} className={si > 0 ? 'mt-4' : ''}>
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-text-secondary/60 select-none">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map(item => (
                <NavLink key={item.path} to={item.path} end={item.path === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) => clsx(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    isActive ? 'bg-primary-500 text-white' : 'text-text-secondary hover:bg-surface-alt hover:text-text-primary'
                  )}>
                  <item.icon size={20} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="flex h-screen bg-surface-alt overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col bg-surface border-r border-border shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[260px] bg-surface border-r border-border z-50">
            <div className="flex justify-end p-2">
              <button onClick={() => setMobileOpen(false)} className="p-2 rounded-lg hover:bg-surface-alt"><HiOutlineX size={20} /></button>
            </div>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-surface border-b border-border flex items-center justify-between px-4 shrink-0">
          <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-surface-alt">
            <HiOutlineMenu size={22} />
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-2">
            <NotificationBell />
            <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-surface-alt" title="Toggle theme">
              {mode === 'dark' ? <HiOutlineSun size={20} /> : <HiOutlineMoon size={20} />}
            </button>
            {user && (
              <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium',
                user.role === 'admin' ? 'bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400'
                  : user.role === 'manager' ? 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400'
                    : 'bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400'
              )}>{user.role}</span>
            )}
            <div className="relative">
              <button onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface-alt">
                {avatarUrl
                  ? <img src={avatarUrl} alt="avatar" className="w-8 h-8 rounded-full object-cover" />
                  : <div className="w-8 h-8 rounded-full bg-primary-500 text-white flex items-center justify-center text-xs font-medium">{initials}</div>
                }
                <HiOutlineChevronDown size={16} className="text-text-secondary" />
              </button>
              {dropdownOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setDropdownOpen(false)} />
                  <div className="absolute right-0 mt-1 w-48 bg-surface rounded-lg border border-border shadow-lg z-40 py-1">
                    <div className="px-3 py-2 border-b border-border">
                      <p className="text-sm font-medium">{user?.first_name} {user?.last_name}</p>
                      <p className="text-xs text-text-secondary">{user?.email}</p>
                    </div>
                    <button onClick={() => { setDropdownOpen(false); navigate('/profile'); }} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-text-secondary hover:bg-surface-alt">
                      <HiOutlineCog size={16} /> Profile Settings
                    </button>
                    <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-error-500 hover:bg-surface-alt">
                      <HiOutlineLogout size={16} /> Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
