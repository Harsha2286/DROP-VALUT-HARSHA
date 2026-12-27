import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CloudUpload,
  FolderOpen,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { formatBytes } from '../utils/format';

const navItems = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/files', label: 'My Files', icon: FolderOpen, end: false },
  { to: '/shares', label: 'Share Links', icon: Link2, end: false },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
];

export const DashboardLayout: React.FC = () => {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const storageUsed = profile?.storage_used ?? 0;
  const storageLimit = profile?.storage_limit ?? 1073741824;
  const usedPercent = Math.min(100, storageLimit > 0 ? Math.round((storageUsed / storageLimit) * 100) : 0);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-5 flex items-center justify-between">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <Logo />
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-2 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-vault-violet/25 to-vault-blue/15 text-white border border-vault-violet/40 shadow-glow'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`
            }
          >
            <item.icon className="w-4 h-4 shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Storage indicator */}
      <div className="mx-3 mb-3 p-4 rounded-2xl bg-navy-950/70 border border-white/[0.08]">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="text-slate-300 font-medium">Storage Used</span>
          <span className="font-mono text-cyan-300">{usedPercent}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-vault-violet via-vault-blue to-vault-cyan transition-all duration-500"
            style={{ width: `${usedPercent}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-400 mt-2">
          {formatBytes(storageUsed)} of {formatBytes(storageLimit)}
        </p>
      </div>

      {/* User card */}
      <div className="p-3 border-t border-white/[0.07]">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">
              {profile?.full_name || user?.email?.split('@')[0] || 'Vault User'}
            </p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-navy-950 text-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-white/[0.07] bg-navy-900/50 backdrop-blur-xl sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-navy-900 border-r border-white/10 h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-white/[0.07] bg-navy-950/75 backdrop-blur-xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-white/[0.07]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="hidden sm:inline text-xs font-mono uppercase tracking-wider text-slate-500">
              DropVault Workspace
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/files?upload=1"
              className="btn-primary text-xs sm:text-sm py-2 px-3.5"
            >
              <CloudUpload className="w-4 h-4" />
              <span className="hidden sm:inline">Quick Upload</span>
            </Link>
            <Link
              to="/analytics"
              className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-300 hover:text-white hover:border-white/20 transition-colors"
              title="Download activity"
            >
              <Bell className="w-4 h-4" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
