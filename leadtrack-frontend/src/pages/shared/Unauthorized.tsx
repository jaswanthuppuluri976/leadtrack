import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getHomeRouteForRole } from '../../utils/roles';

export const Unauthorized: React.FC = () => {
  const { user } = useAuth();
  const home = user ? getHomeRouteForRole(user.profile.role) : '/login';

  return (
    <div className="min-h-screen bg-surface-bg flex items-center justify-center p-6">
      <div className="lt-card max-w-md w-full p-8 text-center">
        <div className="w-14 h-14 rounded-full bg-status-danger-bg flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-7 h-7 text-status-danger" />
        </div>
        <h1 className="text-xl font-semibold text-ink-main">Access Restricted</h1>
        <p className="text-sm text-ink-secondary mt-2">
          You do not have permission to view this page. Your access is limited to your assigned role and team scope.
        </p>
        <Link to={home} className="lt-btn-primary mt-6 inline-flex">
          <ArrowLeft className="w-4 h-4" />
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
};
