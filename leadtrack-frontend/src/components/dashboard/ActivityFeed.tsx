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
import type { LeadActivity } from '../../types';
import { formatISTDateTime } from '../../utils/dateIST';

const iconFor = (t: LeadActivity['activity_type']) => {
  switch (t) {
    case 'created':
      return <FilePlus2 className="w-3.5 h-3.5 text-brand-primary" />;
    case 'stage_change':
      return <GitCommitHorizontal className="w-3.5 h-3.5 text-status-success" />;
    case 'visit':
      return <MapPin className="w-3.5 h-3.5 text-teal-600" />;
    case 'meeting':
      return <Handshake className="w-3.5 h-3.5 text-brand-navy" />;
    case 'follow_up':
      return <CalendarClock className="w-3.5 h-3.5 text-status-warning" />;
    case 'reassignment':
      return <ArrowRightLeft className="w-3.5 h-3.5 text-purple-600" />;
    case 'note':
      return <MessageSquareText className="w-3.5 h-3.5 text-indigo-600" />;
    default:
      return <Pencil className="w-3.5 h-3.5 text-ink-secondary" />;
  }
};

export const ActivityFeed: React.FC<{
  activities: Array<LeadActivity & { customer_name?: string }>;
  emptyText?: string;
}> = ({ activities, emptyText = 'No recent activity recorded.' }) => {
  if (activities.length === 0) {
    return <p className="text-xs text-ink-muted py-4 text-center">{emptyText}</p>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {activities.map((a) => (
        <li key={a.id} className="py-3 flex items-start gap-3">
          <span className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
            {iconFor(a.activity_type)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-ink-main">
              {a.title}
              {a.customer_name && (
                <span className="text-ink-secondary font-normal"> · {a.customer_name}</span>
              )}
            </p>
            {a.description && (
              <p className="text-xs text-ink-secondary mt-0.5 line-clamp-2">{a.description}</p>
            )}
            <p className="text-[11px] text-ink-muted mt-1">
              {a.created_by_name ?? 'User'} · {formatISTDateTime(a.created_at)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
};
