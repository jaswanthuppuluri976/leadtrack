import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';
import { getHomeRouteForRole } from '../utils/roles';

import { MasterAdminLayout } from '../layouts/MasterAdminLayout';
import { DOLayout } from '../layouts/DOLayout';
import { AgentLayout } from '../layouts/AgentLayout';

import { Login } from '../pages/auth/Login';
import { Unauthorized } from '../pages/shared/Unauthorized';
import { Notifications } from '../pages/shared/Notifications';
import { Profile } from '../pages/shared/Profile';
import { Settings } from '../pages/shared/Settings';

import { MasterAdminDashboard } from '../pages/master-admin/Dashboard';
import { DOManagement } from '../pages/master-admin/DOManagement';
import { AgentManagement } from '../pages/master-admin/AgentManagement';
import { AllLeads } from '../pages/master-admin/AllLeads';
import { MeetingsPage } from '../pages/master-admin/Meetings';
import { TargetsPage } from '../pages/master-admin/Targets';
import { ReportsPage } from '../pages/master-admin/Reports';
import { Stages } from '../pages/master-admin/Stages';
import { Products } from '../pages/master-admin/Products';
import { LeadSources } from '../pages/master-admin/LeadSources';

import { DODashboard } from '../pages/do-admin/Dashboard';
import { MyAgents } from '../pages/do-admin/MyAgents';
import { TeamLeads } from '../pages/do-admin/TeamLeads';
import { DOMeetings } from '../pages/do-admin/Meetings';
import { DOTargets } from '../pages/do-admin/Targets';
import { StaleLeads } from '../pages/do-admin/StaleLeads';
import { DOReports } from '../pages/do-admin/Reports';

import { AgentDashboard } from '../pages/agent/Dashboard';
import { MyLeads } from '../pages/agent/MyLeads';
import { AddLead } from '../pages/agent/AddLead';
import { LeadDetails } from '../pages/agent/LeadDetails';
import { Visits } from '../pages/agent/Visits';
import { FollowUps } from '../pages/agent/FollowUps';
import { AgentMeetings } from '../pages/agent/Meetings';
import { MyPerformance } from '../pages/agent/MyPerformance';

const FullScreenLoader: React.FC = () => (
  <div className="min-h-screen bg-surface-bg flex flex-col items-center justify-center gap-3">
    <div className="w-9 h-9 rounded-full border-4 border-brand-soft border-t-brand-primary animate-spin" />
    <p className="text-xs font-medium text-ink-secondary">Loading LeadTrack…</p>
  </div>
);

const ProtectedRoute: React.FC<{
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.profile.role)) {
    return <Navigate to="/unauthorized" replace />;
  }
  return <>{children}</>;
};

const SharedShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;

  const Layout =
    user.profile.role === 'master_admin'
      ? MasterAdminLayout
      : user.profile.role === 'do_admin'
      ? DOLayout
      : AgentLayout;

  // Render inside role layout using nested Outlet wrapper below
  void Layout;
  return <>{children}</>;
};

const RoleAwareSharedLayout: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.profile.role === 'master_admin') return <MasterAdminLayout />;
  if (user.profile.role === 'do_admin') return <DOLayout />;
  return <AgentLayout />;
};

const RootRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteForRole(user.profile.role)} replace />;
};

const LoginGuard: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (user) return <Navigate to={getHomeRouteForRole(user.profile.role)} replace />;
  return <Login />;
};

export const AppRoutes: React.FC = () => {
  void SharedShell;
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginGuard />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        {/* Master Admin Routes */}
        <Route
          path="/master-admin"
          element={
            <ProtectedRoute allowedRoles={['master_admin']}>
              <MasterAdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<MasterAdminDashboard />} />
          <Route path="do-management" element={<DOManagement />} />
          <Route path="agents" element={<AgentManagement />} />
          <Route path="leads" element={<AllLeads />} />
          <Route path="meetings" element={<MeetingsPage roleScope="master_admin" />} />
          <Route path="targets" element={<TargetsPage roleScope="master_admin" />} />
          <Route path="reports" element={<ReportsPage roleScope="master_admin" />} />
          <Route path="stages" element={<Stages />} />
          <Route path="products" element={<Products />} />
          <Route path="lead-sources" element={<LeadSources />} />
        </Route>

        {/* Development Officer Routes */}
        <Route
          path="/do"
          element={
            <ProtectedRoute allowedRoles={['do_admin']}>
              <DOLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DODashboard />} />
          <Route path="agents" element={<MyAgents />} />
          <Route path="leads" element={<TeamLeads />} />
          <Route path="meetings" element={<DOMeetings />} />
          <Route path="targets" element={<DOTargets />} />
          <Route path="stale-leads" element={<StaleLeads />} />
          <Route path="reports" element={<DOReports />} />
        </Route>

        {/* Agent Routes */}
        <Route
          path="/agent"
          element={
            <ProtectedRoute allowedRoles={['agent']}>
              <AgentLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AgentDashboard />} />
          <Route path="leads" element={<MyLeads />} />
          <Route path="leads/new" element={<AddLead />} />
          <Route path="leads/:id" element={<LeadDetails />} />
          <Route path="visits" element={<Visits />} />
          <Route path="follow-ups" element={<FollowUps />} />
          <Route path="meetings" element={<AgentMeetings />} />
          <Route path="performance" element={<MyPerformance />} />
        </Route>

        {/* Shared Authenticated Routes */}
        <Route path="/shared" element={<RoleAwareSharedLayout />}>
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
};
