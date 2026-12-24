import React from 'react';
import {
  ArrowRightLeft,
  CalendarClock,
  FilePlus2,
  GitCommitHorizontal,
  Handshake,
  MapPin,
  MessageSquareText,
  Pencil,
} from 'lucide-react';
import type { LeadActivity, LeadStageHistory } from '../../types';
import { formatISTDateTime } from '../../utils/dateIST';

interface LeadHistoryProps {
  history: LeadStageHistory[];
  activities: LeadActivity[];
}

const iconForType = (type: LeadActivity['activity_type']) => {
  switch (type) {
    case 'created':
      return <FilePlus2 className="w-3.5 h-3.5 text-brand-primary" />;
    case 'stage_change':
      return <GitCommitHorizontal className="w-3.5 h-3.5 text-status-success" />;
    case 'note':
      return <MessageSquareText className="w-3.5 h-3.5 text-indigo-600" />;
    case 'visit':
      return <MapPin className="w-3.5 h-3.5 text-teal-600" />;
    case 'follow_up':
      return <CalendarClock className="w-3.5 h-3.5 text-status-warning" />;
    case 'meeting':
      return <Handshake className="w-3.5 h-3.5 text-brand-navy" />;
    case 'reassignment':
      return <ArrowRightLeft className="w-3.5 h-3.5 text-purple-600" />;
    default:
      return <Pencil className="w-3.5 h-3.5 text-ink-secondary" />;
  }
};

export const LeadHistory: React.FC<LeadHistoryProps> = ({ history, activities }) => {
  return (
    <div className="space-y-6">
      {/* Stage Transition Audit Table */}
      <div>
        <h4 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-2.5">
          Stage Transition Audit ({history.length})
        </h4>
        {history.length === 0 ? (
          <p className="text-xs text-ink-muted">No stage transitions recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-3 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
              >
                <div>
                  <span className="font-medium text-ink-main">
                    {h.old_stage_id ? `${h.old_stage_name} → ${h.new_stage_name}` : `Created in ${h.new_stage_name}`}
                  </span>
                  {h.note && <p className="text-ink-secondary mt-0.5">{h.note}</p>}
                </div>
                <div className="text-ink-muted sm:text-right shrink-0">
                  <p className="font-medium text-ink-secondary">{h.changed_by_name ?? 'User'}</p>
                  <p>{formatISTDateTime(h.created_at)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Full Activity Timeline */}
      <div>
        <h4 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-3">
          Activity Timeline ({activities.length})
        </h4>
        {activities.length === 0 ? (
          <p className="text-xs text-ink-muted">No activity recorded yet.</p>
        ) : (
          <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
            {activities.map((a) => (
              <div key={a.id} className="relative">
                <span className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-white border border-slate-200 flex items-center justify-center shadow-sm">
                  {iconForType(a.activity_type)}
                </span>
                <div className="bg-white border border-slate-200/80 rounded-lg p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-ink-main">{a.title}</p>
                    <span className="text-[11px] text-ink-muted">{formatISTDateTime(a.created_at)}</span>
                  </div>
                  {a.description && (
                    <p className="text-xs text-ink-secondary mt-1 whitespace-pre-wrap">{a.description}</p>
                  )}
                  <p className="text-[11px] text-ink-muted mt-1.5">By {a.created_by_name ?? 'User'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
