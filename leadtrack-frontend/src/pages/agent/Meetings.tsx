import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getMeetings, requestMeeting } from '../../services/meetingService';
import { getLeads } from '../../services/leadService';
import type { EnrichedLead, Meeting } from '../../types';
import { MeetingCard } from '../../components/meetings/MeetingCard';
import { Modal } from '../../components/common/Modal';
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { getISTDateKey } from '../../utils/dateIST';

export const AgentMeetings: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [recipient, setRecipient] = useState<'do_admin' | 'master_admin'>('do_admin');
  const [leadId, setLeadId] = useState('');
  const [date, setDate] = useState(getISTDateKey());
  const [time, setTime] = useState('15:00');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [m, l] = await Promise.all([getMeetings(user), getLeads(user)]);
      setMeetings(m);
      setLeads(l);
      setRecipient(user.assignedDoProfile ? 'do_admin' : 'master_admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load meetings.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await requestMeeting(user, {
        lead_id: leadId || null,
        recipient_role: recipient,
        meeting_date: date,
        meeting_time: time,
        reason,
        notes,
      });
      showToast('Meeting request submitted.', 'success');
      setReason('');
      setNotes('');
      setLeadId('');
      setOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit request.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title="DO & Admin Meetings"
        subtitle="Request joint meetings and track accepted, rescheduled, declined, or completed status."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="lt-btn-primary">
            <Plus className="w-4 h-4" /> Request Meeting
          </button>
        }
      />

      {meetings.length === 0 ? (
        <EmptyState title="No meeting requests yet" description="Request a joint meeting with your DO or Master Admin for high-value discussions." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {meetings.map((m) => (
            <MeetingCard key={m.id} meeting={m} />
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Request DO / Admin Meeting" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleRequest(e)} className="space-y-4">
          <div>
            <label className="lt-label">Meeting Recipient *</label>
            <select value={recipient} onChange={(e) => setRecipient(e.target.value as 'do_admin' | 'master_admin')} className="lt-select">
              {user?.assignedDoProfile && <option value="do_admin">My DO ({user.assignedDoProfile.full_name})</option>}
              <option value="master_admin">Master Admin (Owner)</option>
            </select>
          </div>
          <div>
            <label className="lt-label">Related Lead (Optional)</label>
            <select value={leadId} onChange={(e) => setLeadId(e.target.value)} className="lt-select">
              <option value="">General discussion (no specific lead)</option>
              {leads.map((l) => <option key={l.id} value={l.id}>{l.customer_name} ({l.area})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="lt-label">Date *</label><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="lt-input" /></div>
            <div><label className="lt-label">Time *</label><input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className="lt-input" /></div>
          </div>
          <div><label className="lt-label">Reason *</label><input type="text" required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., High-value proposal review" className="lt-input" /></div>
          <div><label className="lt-label">Additional Notes</label><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="lt-input resize-none" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Sending…' : 'Submit Request'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
