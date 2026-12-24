import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'primary' | 'navy' | 'success' | 'warning' | 'danger';
  onClick?: () => void;
}

const toneClasses: Record<NonNullable<StatCardProps['tone']>, { iconBg: string; iconText: string }> = {
  primary: { iconBg: 'bg-brand-soft', iconText: 'text-brand-primary' },
  navy: { iconBg: 'bg-slate-100', iconText: 'text-brand-navy' },
  success: { iconBg: 'bg-status-success-bg', iconText: 'text-status-success' },
  warning: { iconBg: 'bg-status-warning-bg', iconText: 'text-status-warning' },
  danger: { iconBg: 'bg-status-danger-bg', iconText: 'text-status-danger' },
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = 'primary',
  onClick,
}) => {
  const cls = toneClasses[tone];
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`lt-card p-4 sm:p-5 text-left w-full flex items-start justify-between gap-3 ${
        onClick ? 'hover:border-brand-border hover:shadow-elevated transition-all cursor-pointer' : ''
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-secondary truncate">{label}</p>
        <p className="mt-1.5 text-xl sm:text-2xl font-semibold text-ink-main tracking-tight truncate">
          {value}
        </p>
        {subtitle && <p className="mt-1 text-xs text-ink-muted truncate">{subtitle}</p>}
      </div>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${cls.iconBg}`}>
        <Icon className={`w-5 h-5 ${cls.iconText}`} />
      </div>
    </Comp>
  );
};
