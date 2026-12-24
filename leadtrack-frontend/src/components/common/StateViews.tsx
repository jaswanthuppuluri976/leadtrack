import React from 'react';
import { AlertCircle, Inbox, RefreshCw, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  breadcrumb?: Array<{ label: string; to?: string }>;
  actions?: React.ReactNode;
}> = ({ title, subtitle, breadcrumb, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
    <div className="min-w-0">
      {breadcrumb && breadcrumb.length > 0 && (
        <nav className="flex items-center gap-1 text-xs text-ink-secondary mb-1 flex-wrap" aria-label="Breadcrumb">
          {breadcrumb.map((item, idx) => (
            <React.Fragment key={item.label}>
              {idx > 0 && <ChevronRight className="w-3 h-3 text-ink-muted" />}
              {item.to ? (
                <Link to={item.to} className="hover:text-brand-primary">
                  {item.label}
                </Link>
              ) : (
                <span className="text-ink-main font-medium">{item.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}
      <h1 className="text-xl sm:text-2xl font-semibold text-ink-main tracking-tight">{title}</h1>
      {subtitle && <p className="text-sm text-ink-secondary mt-0.5">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
  </div>
);

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-4 animate-pulse">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="lt-card p-5 h-24 bg-slate-100/70" />
      ))}
    </div>
    <div className="lt-card p-5 space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 bg-slate-100 rounded-lg" />
      ))}
    </div>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="lt-card px-6 py-12 text-center flex flex-col items-center">
    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
      <Inbox className="w-6 h-6 text-ink-muted" />
    </div>
    <h3 className="text-sm font-semibold text-ink-main">{title}</h3>
    <p className="text-xs text-ink-secondary mt-1 max-w-sm">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div className="lt-card px-6 py-10 text-center flex flex-col items-center border-red-200 bg-red-50/40">
    <div className="w-11 h-11 rounded-full bg-status-danger-bg flex items-center justify-center mb-3">
      <AlertCircle className="w-5 h-5 text-status-danger" />
    </div>
    <h3 className="text-sm font-semibold text-ink-main">Something went wrong</h3>
    <p className="text-xs text-ink-secondary mt-1 max-w-md">{message}</p>
    {onRetry && (
      <button type="button" onClick={onRetry} className="lt-btn-secondary mt-4">
        <RefreshCw className="w-4 h-4" />
        Try Again
      </button>
    )}
  </div>
);
