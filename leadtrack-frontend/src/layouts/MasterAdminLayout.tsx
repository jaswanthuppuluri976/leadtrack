import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users2,
  UserCheck,
  Briefcase,
  Handshake,
  Target,
  BarChart3,
  GitBranch,
  Package,
  Megaphone,
  Settings,
} from 'lucide-react';
import { Sidebar, type NavItem } from '../components/common/Sidebar';
import { Topbar } from '../components/common/Topbar';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useAuth } from '../context/AuthContext';

export const MasterAdminLayout: React.FC = () => {
  const { user, logout, offlineLeads } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const navItems: NavItem[] = [
    { label: 'Dashboard', to: '/master-admin/dashboard', icon: LayoutDashboard },
    { label: 'DO Management', to: '/master-admin/do-management', icon: Users2 },
    { label: 'Agents', to: '/master-admin/agents', icon: UserCheck },
    { label: 'All Leads', to: '/master-admin/leads', icon: Briefcase },
    { label: 'Meetings', to: '/master-admin/meetings', icon: Handshake },
    { label: 'Targets', to: '/master-admin/targets', icon: Target },
    { label: 'Reports', to: '/master-admin/reports', icon: BarChart3 },
    { label: 'Stages', to: '/master-admin/stages', icon: GitBranch },
    { label: 'Products', to: '/master-admin/products', icon: Package },
    { label: 'Lead Sources', to: '/master-admin/lead-sources', icon: Megaphone },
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
        roleLabel="Master Admin"
        userName={user?.profile.full_name ?? 'Owner'}
        userEmail={user?.profile.email ?? ''}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={() => setConfirmLogout(true)}
      />

      <div className={`min-h-screen flex flex-col transition-all duration-200 ${collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}>
        <Topbar title="Master Admin Workspace" onOpenMobileMenu={() => setMobileOpen(true)} />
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
