import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { createFollowUp, getFollowUps, getLeads, updateFollowUpStatus } from '../../services/leadService';
import type { EnrichedLead, FollowUp } from '../../types';
import { Modal } from '../../components/common/Modal';
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { formatISTDate, getISTDateKey } from '../../utils/dateIST';

export const FollowUps: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const today = getISTDateKey();

  const [items, setItems] = useState<FollowUp[]>([]);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [tab, setTab] = useState<'today' | 'upcoming' | 'overdue' | 'completed'>('today');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<FollowUp | null>(null);
  const [leadId, setLeadId] = useState('');
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('11:00');
  const [notes, setNotes] = useState('');
  const [outcome, setOutcome] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [f, l] = await Promise.all([getFollowUps(user), getLeads(user)]);
      setItems(f);
      setLeads(l);
      if (!leadId && l[0]) setLeadId(l[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load follow-ups.');
    } finally {
      setLoading(false);
    }
  }, [user, leadId]);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = {
    today: items.filter((f) => f.status === 'pending' && f.scheduled_date === today),
    upcoming: items.filter((f) => f.status === 'pending' && f.scheduled_date > today),
    overdue: items.filter((f) => f.status === 'pending' && f.scheduled_date < today),
    completed: items.filter((f) => f.status === 'completed'),
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await createFollowUp(user, { lead_id: leadId, scheduled_date: date, scheduled_time: time, notes });
      showToast('Follow-up scheduled.', 'success');
      setNotes('');
      setAddOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to schedule.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !completeTarget) return;
    setSaving(true);
    try {
      await updateFollowUpStatus(user, completeTarget.id, 'completed', outcome);
      showToast('Follow-up marked completed.', 'success');
      setOutcome('');
      setCompleteTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const visible = groups[tab];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Follow-ups"
        subtitle="Stay on top of Today's, Upcoming, Overdue, and Completed customer follow-ups (IST)."
        actions={
          <button type="button" onClick={() => setAddOpen(true)} disabled={leads.length === 0} className="lt-btn-primary">
            <Plus className="w-4 h-4" /> Schedule Follow-up
          </button>
        }
      />

      <div className="flex gap-2 overflow-x-auto pb-1">
        {([
          { k: 'today', label: "Today's", count: groups.today.length },
          { k: 'upcoming', label: 'Upcoming', count: groups.upcoming.length },
          { k: 'overdue', label: 'Overdue', count: groups.overdue.length },
          { k: 'completed', label: 'Completed', count: groups.completed.length },
        ] as const).map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
              tab === t.k
                ? 'bg-brand-primary text-white border-brand-primary'
                : 'bg-white text-ink-secondary border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState title={`No ${tab} follow-ups`} description="Scheduled follow-ups in this category will appear here." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((f) => (
            <div key={f.id} className="lt-card p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/agent/leads/${f.lead_id}`)}
                  className="text-left group"
                >
                  <p className="text-sm font-semibold text-ink-main group-hover:text-brand-primary">{f.customer_name}</p>
                  <p className="text-xs text-ink-muted">{f.customer_mobile}</p>
                </button>
                <span
                  className={`lt-badge shrink-0 ${
                    tab === 'overdue'
                      ? 'bg-status-danger-bg text-status-danger'
                      : tab === 'completed'
                      ? 'bg-status-success-bg text-status-success'
                      : 'bg-brand-soft text-brand-primary'
                  }`}
                >
                  {tab === 'overdue' && <AlertTriangle className="w-3 h-3" />}
                  {tab === 'completed' && <CheckCircle2 className="w-3 h-3" />}
                  {formatISTDate(f.scheduled_date)}
                </span>
              </div>
              {f.scheduled_time && (
                <p className="text-xs text-ink-secondary inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {f.scheduled_time}</p>
              )}
              {f.notes && <p className="text-xs text-ink-secondary bg-slate-50 p-2.5 rounded-lg">{f.notes}</p>}
              {f.outcome && <p className="text-xs text-status-success font-medium">Outcome: {f.outcome}</p>}
              {f.status === 'pending' && (
                <div className="pt-1 flex justify-end">
                  <button type="button" onClick={() => { setOutcome(''); setCompleteTarget(f); }} className="lt-btn-secondary py-1.5 px-3 text-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-status-success" /> Mark Complete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Schedule Follow-up" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleAdd(e)} className="space-y-4">
          <div>
            <label className="lt-label">Customer *</label>
            <select required value={leadId} onChange={(e) => setLeadId(e.target.value)} className="lt-select">
              {leads.map((l) => <option key={l.id} value={l.id}>{l.customer_name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="lt-label">Date *</label><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="lt-input" /></div>
            <div><label className="lt-label">Time</label><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="lt-input" /></div>
          </div>
          <div><label className="lt-label">Notes</label><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="lt-input resize-none" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">Schedule</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!completeTarget} onClose={() => setCompleteTarget(null)} title="Complete Follow-up" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleComplete(e)} className="space-y-4">
          <p className="text-xs text-ink-secondary">Record outcome for <strong>{completeTarget?.customer_name}</strong>.</p>
          <textarea rows={3} required value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Customer response / next step…" className="lt-input resize-none" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCompleteTarget(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">Mark Complete</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
