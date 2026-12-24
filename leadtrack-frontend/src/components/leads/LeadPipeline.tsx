import React from 'react';
import { Check, XCircle } from 'lucide-react';
import type { LeadStage } from '../../types';

interface LeadPipelineProps {
  stages: LeadStage[];
  currentStageId: string;
  onSelectStage?: (stage: LeadStage) => void;
  disabled?: boolean;
}

export const LeadPipeline: React.FC<LeadPipelineProps> = ({
  stages,
  currentStageId,
  onSelectStage,
  disabled = false,
}) => {
  const ordered = [...stages]
    .filter((s) => s.is_active || s.id === currentStageId)
    .sort((a, b) => a.sort_order - b.sort_order);

  const openAndWon = ordered.filter((s) => s.stage_type !== 'lost');
  const lostStages = ordered.filter((s) => s.stage_type === 'lost');
  const currentStage = ordered.find((s) => s.id === currentStageId);
  const currentIndex = openAndWon.findIndex((s) => s.id === currentStageId);
  const isLost = currentStage?.stage_type === 'lost';

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-2 -mx-1 px-1">
        <div className="flex items-center gap-1.5 min-w-max">
          {openAndWon.map((stage, idx) => {
            const isCurrent = stage.id === currentStageId;
            const isDone = !isLost && currentIndex > idx;
            const clickable = !!onSelectStage && !disabled && stage.is_active && !isCurrent;

            return (
              <React.Fragment key={stage.id}>
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && onSelectStage?.(stage)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-all whitespace-nowrap ${
                    isCurrent
                      ? 'text-white border-transparent shadow-sm'
                      : isDone
                      ? 'bg-status-success-bg text-status-success border-emerald-200'
                      : 'bg-white text-ink-secondary border-slate-200'
                  } ${clickable ? 'hover:border-brand-primary hover:text-brand-primary cursor-pointer' : 'cursor-default'}`}
                  style={isCurrent ? { backgroundColor: stage.color || '#2457A6' } : undefined}
                >
                  {isDone && <Check className="w-3.5 h-3.5" />}
                  <span>{stage.name}</span>
                </button>
                {idx < openAndWon.length - 1 && (
                  <div
                    className={`w-4 h-0.5 rounded-full ${isDone ? 'bg-status-success' : 'bg-slate-200'}`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {lostStages.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          {lostStages.map((stage) => {
            const isCurrent = stage.id === currentStageId;
            const clickable = !!onSelectStage && !disabled && stage.is_active && !isCurrent;
            return (
              <button
                key={stage.id}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onSelectStage?.(stage)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  isCurrent
                    ? 'bg-status-danger text-white border-status-danger'
                    : 'bg-white text-status-danger border-red-200 hover:bg-status-danger-bg'
                } ${!clickable ? 'opacity-90 cursor-default' : 'cursor-pointer'}`}
              >
                <XCircle className="w-3.5 h-3.5" />
                {isCurrent ? `Marked as ${stage.name}` : `Mark as ${stage.name}`}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
