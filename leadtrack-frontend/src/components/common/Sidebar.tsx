import React from 'react';
import { NavLink } from 'react-router-dom';
import { X, ChevronLeft, ChevronRight, LogOut, ShieldCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  badge?: number;
}

interface SidebarProps {
  items: NavItem[];
  roleLabel: string;
  userName: string;
  userEmail: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  items,
  roleLabel,
  userName,
  userEmail,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onLogout,
}) => {
  const navContent = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full bg-brand-navy text-slate-100 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-brand-primary flex items-center justify-center shrink-0 shadow-sm">
            <svg viewBox="0 0 36 36" className="w-5 h-5" fill="none" aria-hidden="true">
              <path d="M8 26V10h4.5v12.5H20V26H8z" fill="#FFFFFF" />
              <path d="M21 26l4-10 3 6 3-8" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="30" cy="11" r="2.6" fill="#18865A" />
            </svg>
          </div>
          {(!collapsed || isMobileDrawer) && (
            <div className="leading-tight min-w-0">
              <p className="text-base font-semibold tracking-tight text-white">LeadTrack</p>
              <p className="text-[11px] text-slate-300 truncate">{roleLabel}</p>
            </div>
          )}
        </div>
        {isMobileDrawer ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={isMobileDrawer ? onCloseMobile : undefined}
              title={collapsed && !isMobileDrawer ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-primary text-white shadow-sm'
                    : 'text-slate-200/90 hover:bg-white/10 hover:text-white'
                } ${collapsed && !isMobileDrawer ? 'justify-center px-2' : ''}`
              }
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              {(!collapsed || isMobileDrawer) && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] font-semibold bg-status-warning text-white rounded-full">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer User Info & Logout */}
      <div className="p-3 border-t border-white/10 shrink-0">
        {(!collapsed || isMobileDrawer) && (
          <div className="flex items-center gap-2.5 px-2 py-2 mb-2 rounded-lg bg-white/5">
            <div className="w-8 h-8 rounded-full bg-brand-primary/80 flex items-center justify-center text-xs font-semibold text-white shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-white truncate">{userName}</p>
              <p className="text-[11px] text-slate-300 truncate">{userEmail}</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={onLogout}
          title="Sign out"
          className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors ${
            collapsed && !isMobileDrawer ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="w-[18px] h-[18px] shrink-0" />
          {(!collapsed || isMobileDrawer) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block fixed inset-y-0 left-0 z-30 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {navContent(false)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl">{navContent(true)}</div>
        </div>
      )}
    </>
  );
};
