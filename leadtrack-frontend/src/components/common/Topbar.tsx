import React from 'react';
import { Link } from 'react-router-dom';
import {
  Menu,
  Bell,
  WifiOff,
  Download,
  RefreshCw,
  User,
  Database,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { isSupabaseConfigured } from '../../lib/supabase';
import { getInitials } from '../../utils/roles';

interface TopbarProps {
  onOpenMobileMenu?: () => void;
  title?: string;
  showMenuButton?: boolean;
}

export const Topbar: React.FC<TopbarProps> = ({
  onOpenMobileMenu,
  title = 'LeadTrack',
  showMenuButton = true,
}) => {
  const { user, unreadNotifications, isOnline, offlineLeads, syncingOffline, syncOfflineLeads } = useAuth();
  const { canInstall, promptInstall } = usePWAInstall();

  const pendingOffline = offlineLeads.length;

  return (
    <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200/80 px-4 lg:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {showMenuButton && onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 -ml-2 text-ink-secondary hover:text-ink-main hover:bg-slate-100 rounded-lg"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base font-semibold text-ink-main truncate">{title}</span>
          {!isSupabaseConfigured && (
            <span
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-brand-soft text-brand-primary border border-brand-border"
              title="Connected to local persistent demo database. Configure .env with Supabase keys for cloud PostgreSQL + RLS."
            >
              <Database className="w-3 h-3" />
              Demo Mode
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {!isOnline && (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-status-warning-bg text-status-warning border border-amber-200">
            <WifiOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Offline</span>
          </span>
        )}

        {pendingOffline > 0 && isOnline && (
          <button
            type="button"
            onClick={() => void syncOfflineLeads()}
            disabled={syncingOffline}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-brand-soft text-brand-primary hover:bg-blue-100 transition-colors"
            title="Sync offline saved leads"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingOffline ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Sync ({pendingOffline})</span>
            <span className="sm:hidden">{pendingOffline}</span>
          </button>
        )}

        {canInstall && (
          <button
            type="button"
            onClick={() => void promptInstall()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-brand-border bg-brand-soft text-brand-primary hover:bg-blue-100 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Install App
          </button>
        )}

        <Link
          to="/shared/notifications"
          className="relative p-2 text-ink-secondary hover:text-ink-main hover:bg-slate-100 rounded-lg transition-colors"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
          {unreadNotifications > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-status-danger text-white text-[10px] font-semibold">
              {unreadNotifications > 9 ? '9+' : unreadNotifications}
            </span>
          )}
        </Link>

        <Link
          to="/shared/profile"
          className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-brand-navy text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {user ? getInitials(user.profile.full_name) : <User className="w-4 h-4" />}
          </div>
          <div className="hidden md:block leading-tight text-left">
            <p className="text-xs font-medium text-ink-main max-w-[140px] truncate">
              {user?.profile.full_name ?? 'Account'}
            </p>
            <p className="text-[11px] text-ink-secondary capitalize">
              {user?.profile.role === 'master_admin'
                ? 'Master Admin'
                : user?.profile.role === 'do_admin'
                ? 'DO Admin'
                : 'Agent'}
            </p>
          </div>
        </Link>
      </div>
    </header>
  );
};
