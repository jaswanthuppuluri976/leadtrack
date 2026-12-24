import React from 'react';
import { SlidersHorizontal, RotateCcw } from 'lucide-react';

interface FilterPanelProps {
  children: React.ReactNode;
  onReset?: () => void;
  activeCount?: number;
  title?: string;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  children,
  onReset,
  activeCount = 0,
  title = 'Filters',
}) => {
  return (
    <div className="lt-card p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-secondary uppercase tracking-wider">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{title}</span>
          {activeCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-brand-soft text-brand-primary text-[10px]">
              {activeCount}
            </span>
          )}
        </div>
        {onReset && activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-primary hover:underline"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">{children}</div>
    </div>
  );
};
