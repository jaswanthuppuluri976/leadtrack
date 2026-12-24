import React from 'react';
import { Calendar, Clock, User, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import type { Meeting, MeetingStatus } from '../../types';
import { formatISTDate } from '../../utils/dateIST';

const badgeStyles: Record<MeetingStatus, string> = {
  pending: 'bg-status-warning-bg text-status-warning border-amber-200',
  accepted: 'bg-brand-soft text-brand-primary border-brand-border',
  rescheduled: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  declined: 'bg-status-danger-bg text-status-danger border-red-200',
  completed: 'bg-status-success-bg text-status-success border-emerald-200',
};

interface MeetingCardProps {
  meeting: Meeting;
  canManage?: boolean;
  onAccept?: (m: Meeting) => void;
  onReschedule?: (m: Meeting) => void;
  onDecline?: (m: Meeting) => void;
  onComplete?: (m: Meeting) => void;
}

export const MeetingCard: React.FC<MeetingCardProps> = ({
  meeting,
  canManage = false,
  onAccept,
  onReschedule,
  onDecline,
  onComplete,
}) => {
  return (
    <div className="lt-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-ink-main">{meeting.reason}</h4>
          <div className="flex items-center gap-2 flex-wrap mt-1 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1">
              <User className="w-3.5 h-3.5 text-ink-muted" />
              {meeting.agent_name ?? 'Agent'} → {meeting.recipient_name ?? 'Officer'}
            </span>
            {meeting.customer_name && (
              <span className="px-2 py-0.5 bg-slate-100 rounded text-[11px] font-medium text-ink-main">
                Lead: {meeting.customer_name}
              </span>
            )}
          </div>
        </div>
        <span className={`lt-badge border capitalize shrink-0 ${badgeStyles[meeting.status]}`}>
          {meeting.status}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-ink-muted" />
          {formatISTDate(meeting.meeting_date)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-ink-muted" />
          {meeting.meeting_time}
        </span>
      </div>

      {meeting.notes && <p className="text-xs text-ink-secondary bg-slate-50 p-2.5 rounded-lg">{meeting.notes}</p>}

      {meeting.status === 'rescheduled' && meeting.rescheduled_date && (
        <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900">
          <p className="font-medium">
            Rescheduled to {formatISTDate(meeting.rescheduled_date)} at {meeting.rescheduled_time}
          </p>
          {meeting.response_reason && <p className="mt-0.5 text-indigo-700">{meeting.response_reason}</p>}
        </div>
      )}

      {meeting.status === 'declined' && meeting.response_reason && (
        <div className="p-2.5 rounded-lg bg-status-danger-bg border border-red-200 text-xs text-red-900">
          <span className="font-medium">Reason declined: </span>
          {meeting.response_reason}
        </div>
      )}

      {meeting.status === 'completed' && meeting.outcome && (
        <div className="p-2.5 rounded-lg bg-status-success-bg border border-emerald-200 text-xs text-emerald-900">
          <span className="font-medium">Outcome: </span>
          {meeting.outcome}
        </div>
      )}

      {canManage && (meeting.status === 'pending' || meeting.status === 'accepted' || meeting.status === 'rescheduled') && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {meeting.status === 'pending' && onAccept && (
            <button
              type="button"
              onClick={() => onAccept(meeting)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-brand-primary text-white hover:bg-brand-primary-hover"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Accept
            </button>
          )}
          {onReschedule && (
            <button
              type="button"
              onClick={() => onReschedule(meeting)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-300 text-ink-main hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reschedule
            </button>
          )}
          {meeting.status === 'pending' && onDecline && (
            <button
              type="button"
              onClick={() => onDecline(meeting)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-red-200 text-status-danger hover:bg-status-danger-bg"
            >
              <XCircle className="w-3.5 h-3.5" />
              Decline
            </button>
          )}
          {(meeting.status === 'accepted' || meeting.status === 'rescheduled') && onComplete && (
            <button
              type="button"
              onClick={() => onComplete(meeting)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-status-success text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Record Outcome
            </button>
          )}
        </div>
      )}
    </div>
  );
};
