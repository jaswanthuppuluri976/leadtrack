import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getMeetings, respondToMeeting } from '../../services/meetingService';
import type { Meeting, MeetingStatus } from '../../types';
import { MeetingCard } from '../../components/meetings/MeetingCard';
import { Modal } from '../../components/common/Modal';
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';

const tabs: Array<{ key: 'all' | MeetingStatus; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rescheduled', label: 'Rescheduled' },
  { key: 'declined', label: 'Declined' },
  { key: 'completed', label: 'Completed' },
];

export const MeetingsPage: React.FC<{ roleScope?: 'master_admin' | 'do_admin' }> = ({
  roleScope = 'master_admin',
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | MeetingStatus>('all');

  const [modalMode, setModalMode] = useState<'reschedule' | 'decline' | 'complete' | null>(null);
  const [target, setTarget] = useState<Meeting | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      setMeetings(await getMeetings(user));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load meetings.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAccept = async (m: Meeting) => {
    if (!user) return;
    try {
      await respondToMeeting(user, m.id, { status: 'accepted', response_reason: 'Accepted' });
      showToast('Meeting request accepted.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to accept.', 'error');
    }
  };

  const openModal = (mode: 'reschedule' | 'decline' | 'complete', m: Meeting) => {
    setTarget(m);
    setModalMode(mode);
    setDate(m.rescheduled_date ?? m.meeting_date);
    setTime(m.rescheduled_time ?? m.meeting_time);
    setReason('');
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !target || !modalMode) return;
    setSaving(true);
    try {
      if (modalMode === 'reschedule') {
        await respondToMeeting(user, target.id, {
          status: 'rescheduled',
          rescheduled_date: date,
          rescheduled_time: time,
          response_reason: reason,
        });
        showToast('Meeting rescheduled and agent notified.', 'success');
      } else if (modalMode === 'decline') {
        await respondToMeeting(user, target.id, {
          status: 'declined',
          response_reason: reason,
        });
        showToast('Meeting declined.', 'info');
      } else {
        await respondToMeeting(user, target.id, {
          status: 'completed',
          outcome: reason,
        });
        showToast('Meeting outcome recorded.', 'success');
      }
      setModalMode(null);
      setTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const visible = activeTab === 'all' ? meetings : meetings.filter((m) => m.status === activeTab);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Meetings Management"
        subtitle={
          roleScope === 'master_admin'
            ? 'Review all organization meeting requests, reschedule, decline, or record completed outcomes.'
            : 'Manage meeting requests submitted by your team agents.'
        }
      />

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const count = t.key === 'all' ? meetings.length : meetings.filter((m) => m.status === t.key).length;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${
                activeTab === t.key
                  ? 'bg-brand-primary text-white border-brand-primary'
                  : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label} ({count})
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <EmptyState title="No meetings in this category" description="Meeting requests matching this status will appear here." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visible.map((m) => (
            <MeetingCard
              key={m.id}
              meeting={m}
              canManage
              onAccept={handleAccept}
              onReschedule={(item) => openModal('reschedule', item)}
              onDecline={(item) => openModal('decline', item)}
              onComplete={(item) => openModal('complete', item)}
            />
          ))}
        </div>
      )}

      <Modal
        open={!!modalMode}
        onClose={() => setModalMode(null)}
        title={
          modalMode === 'reschedule'
            ? 'Reschedule Meeting'
            : modalMode === 'decline'
            ? 'Decline Meeting Request'
            : 'Record Meeting Outcome'
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleModalSubmit(e)} className="space-y-4">
          {modalMode === 'reschedule' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="lt-label">New Date *</label>
                <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="lt-input" />
              </div>
              <div>
                <label className="lt-label">New Time *</label>
                <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className="lt-input" />
              </div>
            </div>
          )}
          <div>
            <label className="lt-label">
              {modalMode === 'complete' ? 'Meeting Outcome *' : modalMode === 'decline' ? 'Reason for Declining *' : 'Note / Reason'}
            </label>
            <textarea
              rows={3}
              required={modalMode !== 'reschedule'}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="lt-input resize-none"
              placeholder={
                modalMode === 'complete'
                  ? 'Summarize key decisions and next steps…'
                  : modalMode === 'decline'
                  ? 'Explain why this slot cannot be accepted…'
                  : 'Optional message to agent…'
              }
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalMode(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className={modalMode === 'decline' ? 'lt-btn-danger' : 'lt-btn-primary'}>
              {saving ? 'Saving…' : 'Confirm'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default MeetingsPage;
