import React from 'react';
import { calculateAchievementPct } from '../../utils/formatters';

interface TargetCardProps {
  title: string;
  actual: number;
  target: number;
  formatValue?: (val: number) => string;
  subtitle?: string;
}

export const TargetCard: React.FC<TargetCardProps> = ({
  title,
  actual,
  target,
  formatValue = (v) => String(v),
  subtitle,
}) => {
  const pct = calculateAchievementPct(actual, target);
  const barWidth = Math.min(100, pct);
  const barColor =
    pct >= 100 ? 'bg-status-success' : pct >= 60 ? 'bg-brand-primary' : pct > 0 ? 'bg-status-warning' : 'bg-slate-300';

  return (
    <div className="lt-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-ink-secondary">{title}</p>
        <span
          className={`lt-badge ${
            pct >= 100
              ? 'bg-status-success-bg text-status-success'
              : pct >= 60
              ? 'bg-brand-soft text-brand-primary'
              : 'bg-status-warning-bg text-status-warning'
          }`}
        >
          {target > 0 ? `${pct}%` : 'No target'}
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-lg font-semibold text-ink-main">{formatValue(actual)}</span>
        <span className="text-xs text-ink-muted">/ {formatValue(target)}</span>
      </div>
      <div className="mt-3 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${barWidth}%` }} />
      </div>
      {subtitle && <p className="mt-1.5 text-[11px] text-ink-muted">{subtitle}</p>}
    </div>
  );
};
