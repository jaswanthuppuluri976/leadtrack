import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  PlusCircle,
  MapPin,
  CalendarClock,
  Handshake,
  BarChart3,
  Settings,
} from 'lucide-react';
import { Sidebar, type NavItem } from '../components/common/Sidebar';
import { Topbar } from '../components/common/Topbar';
import { MobileNavbar } from '../components/common/MobileNavbar';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useAuth } from '../context/AuthContext';

export const AgentLayout: React.FC = () => {
  const { user, logout, offlineLeads } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const navItems: NavItem[] = [
    { label: 'Dashboard', to: '/agent/dashboard', icon: LayoutDashboard },
    { label: 'My Leads', to: '/agent/leads', icon: Users },
    { label: 'Add New Lead', to: '/agent/leads/new', icon: PlusCircle },
    { label: 'Visits', to: '/agent/visits', icon: MapPin },
    { label: 'Follow-ups', to: '/agent/follow-ups', icon: CalendarClock },
    { label: 'DO Meetings', to: '/agent/meetings', icon: Handshake },
    { label: 'My Performance', to: '/agent/performance', icon: BarChart3 },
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
        roleLabel={user?.assignedDoProfile ? `Agent · ${user.assignedDoProfile.full_name}` : 'Direct Agent'}
        userName={user?.profile.full_name ?? 'Agent'}
        userEmail={user?.profile.email ?? ''}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={() => setConfirmLogout(true)}
      />

      <div className={`min-h-screen flex flex-col transition-all duration-200 ${collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}>
        <Topbar title="Agent Workspace" onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-6 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
        <MobileNavbar />
      </div>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
        title={offlineLeads.length > 0 ? 'Unsynchronized Offline Leads' : 'Sign out of LeadTrack?'}
        message={
          offlineLeads.length > 0
            ? `WARNING: You have ${offlineLeads.length} unsynchronized offline lead(s) stored on this device. If you sign out now, those pending records and private cached data will be cleared.`
            : 'Signing out clears private cached session data from this device. Continue?'
        }
        confirmLabel={offlineLeads.length > 0 ? 'Discard & Sign Out' : 'Sign Out'}
      />
    </div>
  );
};
