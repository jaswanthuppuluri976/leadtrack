import React, { useCallback, useEffect, useState } from 'react';
import { MapPin, Plus, Calendar } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getLeads, getVisits, logVisit } from '../../services/leadService';
import type { EnrichedLead, Visit } from '../../types';
import { Modal } from '../../components/common/Modal';
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { formatISTDate, getISTDateKey } from '../../utils/dateIST';

export const Visits: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const today = getISTDateKey();

  const [visits, setVisits] = useState<Visit[]>([]);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [leadId, setLeadId] = useState('');
  const [visitDate, setVisitDate] = useState(today);
  const [outcome, setOutcome] = useState('');
  const [notes, setNotes] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [v, l] = await Promise.all([getVisits(user), getLeads(user)]);
      setVisits(v);
      setLeads(l);
      if (!leadId && l[0]) setLeadId(l[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load visits.');
    } finally {
      setLoading(false);
    }
  }, [user, leadId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await logVisit(user, {
        lead_id: leadId,
        visit_date: visitDate,
        outcome,
        notes,
        next_follow_up_date: nextFollowUp || null,
      });
      showToast('Visit logged and counted toward Meetings Held.', 'success');
      setOutcome('');
      setNotes('');
      setNextFollowUp('');
      setOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log visit.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const upcoming = visits.filter((v) => v.visit_date > today);
  const past = visits.filter((v) => v.visit_date <= today);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customer Visits"
        subtitle="Log field visits. Logged visits count toward your monthly Meetings Held target."
        actions={
          <button type="button" onClick={() => setOpen(true)} disabled={leads.length === 0} className="lt-btn-primary">
            <Plus className="w-4 h-4" /> Log Visit
          </button>
        }
      />

      {visits.length === 0 ? (
        <EmptyState title="No visits logged yet" description="Record your in-person customer visits to track progress and meetings held." />
      ) : (
        <div className="space-y-5">
          {upcoming.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">Upcoming Visits ({upcoming.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {upcoming.map((v) => (
                  <div key={v.id} className="lt-card p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-ink-main">{v.customer_name}</p>
                      <span className="lt-badge bg-brand-soft text-brand-primary"><Calendar className="w-3 h-3" /> {formatISTDate(v.visit_date)}</span>
                    </div>
                    <p className="text-xs font-medium text-ink-secondary">Outcome: {v.outcome}</p>
                    {v.notes && <p className="text-xs text-ink-muted">{v.notes}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">Past &amp; Today&apos;s Visits ({past.length})</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {past.map((v) => (
                <div key={v.id} className="lt-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-ink-main flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                      {v.customer_name}
                    </p>
                    <span className="text-xs text-ink-muted">{formatISTDate(v.visit_date)}</span>
                  </div>
                  <p className="text-xs font-medium text-status-success">{v.outcome}</p>
                  {v.notes && <p className="text-xs text-ink-secondary">{v.notes}</p>}
                  {v.next_follow_up_date && (
                    <p className="text-[11px] text-ink-muted">Next follow-up: {formatISTDate(v.next_follow_up_date)}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Log a Visit" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="lt-label">Customer *</label>
            <select required value={leadId} onChange={(e) => setLeadId(e.target.value)} className="lt-select">
              {leads.map((l) => (
                <option key={l.id} value={l.id}>{l.customer_name} ({l.area})</option>
              ))}
            </select>
          </div>
          <div><label className="lt-label">Visit Date *</label><input type="date" required value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="lt-input" /></div>
          <div><label className="lt-label">Outcome *</label><input type="text" required value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="e.g., Positive, requested proposal" className="lt-input" /></div>
          <div><label className="lt-label">Next Follow-up Date</label><input type="date" value={nextFollowUp} onChange={(e) => setNextFollowUp(e.target.value)} className="lt-input" /></div>
          <div><label className="lt-label">Notes</label><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="lt-input resize-none" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : 'Save Visit'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
