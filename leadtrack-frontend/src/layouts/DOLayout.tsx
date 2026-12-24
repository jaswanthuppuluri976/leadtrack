import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UserCheck,
  Briefcase,
  Handshake,
  Target,
  AlertTriangle,
  BarChart3,
  Settings,
} from 'lucide-react';
import { Sidebar, type NavItem } from '../components/common/Sidebar';
import { Topbar } from '../components/common/Topbar';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useAuth } from '../context/AuthContext';

export const DOLayout: React.FC = () => {
  const { user, logout, offlineLeads } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const navItems: NavItem[] = [
    { label: 'Dashboard', to: '/do/dashboard', icon: LayoutDashboard },
    { label: 'My Agents', to: '/do/agents', icon: UserCheck },
    { label: 'Team Leads', to: '/do/leads', icon: Briefcase },
    { label: 'Meetings', to: '/do/meetings', icon: Handshake },
    { label: 'Targets', to: '/do/targets', icon: Target },
    { label: 'Stale Leads', to: '/do/stale-leads', icon: AlertTriangle },
    { label: 'Reports', to: '/do/reports', icon: BarChart3 },
    { label: 'Settings', to: '/shared/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    await logout(true);
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-surface-bg">
      <Sidebar
        items={navItems}
        roleLabel="Development Officer"
        userName={user?.profile.full_name ?? 'DO Admin'}
        userEmail={user?.profile.email ?? ''}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={() => setConfirmLogout(true)}
      />

      <div className={`min-h-screen flex flex-col transition-all duration-200 ${collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}>
        <Topbar
          title={user?.doRecord?.branch_area ? `DO Portal · ${user.doRecord.branch_area}` : 'Development Officer Portal'}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
        title="Sign out of LeadTrack?"
        message={
          offlineLeads.length > 0
            ? `You have ${offlineLeads.length} unsynchronized offline record(s). Signing out will clear cached private data on this device.`
            : 'Are you sure you want to end your current session?'
        }
        confirmLabel="Sign Out"
      />
    </div>
  );
};
