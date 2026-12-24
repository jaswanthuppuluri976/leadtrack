import type { UserRole } from '../types';

export function getHomeRouteForRole(role: UserRole): string {
  switch (role) {
    case 'master_admin':
      return '/master-admin/dashboard';
    case 'do_admin':
      return '/do/dashboard';
    case 'agent':
      return '/agent/dashboard';
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'master_admin':
      return 'Master Admin';
    case 'do_admin':
      return 'Development Officer';
    case 'agent':
      return 'Agent';
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
