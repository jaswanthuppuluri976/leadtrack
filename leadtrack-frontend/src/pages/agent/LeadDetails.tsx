import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Phone,
  MapPin,
  Briefcase,
  Pencil,
  MessageSquarePlus,
  CalendarClock,
  Handshake,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getLeadSources, getProducts, getStages } from '../../services/configService';
import {
  addLeadNote,
  changeLeadStage,
  createFollowUp,
  getLeadById,
  getLeadTimeline,
  logVisit,
  updateLeadInfo,
} from '../../services/leadService';
import { requestMeeting } from '../../services/meetingService';
import type {
  CreateLeadPayload,
  EnrichedLead,
  LeadActivity,
  LeadSource,
  LeadStage,
  LeadStageHistory,
  Product,
} from '../../types';
import { LeadPipeline } from '../../components/leads/LeadPipeline';
import { LeadHistory } from '../../components/leads/LeadHistory';
import { LeadForm } from '../../components/leads/LeadForm';
import { Modal } from '../../components/common/Modal';
import { ErrorState, LoadingSkeleton } from '../../components/common/StateViews';
import { formatISTDate, getISTDateKey } from '../../utils/dateIST';
import { formatINR } from '../../utils/formatters';

export const LeadDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [lead, setLead] = useState<EnrichedLead | null>(null);
  const [stages, setStages] = useState<LeadStage[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sources, setSources] = useState<LeadSource[]>([]);
  const [timeline, setTimeline] = useState<{ history: LeadStageHistory[]; activities: LeadActivity[] }>({ history: [], activities: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeModal, setActiveModal] = useState<'edit' | 'note' | 'visit' | 'followup' | 'meeting' | 'won' | null>(null);
  const [pendingStage, setPendingStage] = useState<LeadStage | null>(null);
  const [noteText, setNoteText] = useState('');
  const [actualPrem, setActualPrem] = useState('');
  const [visitDate, setVisitDate] = useState(getISTDateKey());
  const [visitOutcome, setVisitOutcome] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [fuDate, setFuDate] = useState(getISTDateKey());
  const [fuTime, setFuTime] = useState('11:00');
  const [mtgRecipient, setMtgRecipient] = useState<'do_admin' | 'master_admin'>('do_admin');
  const [mtgDate, setMtgDate] = useState(getISTDateKey());
  const [mtgTime, setMtgTime] = useState('15:00');
  const [mtgReason, setMtgReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user || !id) return;
    setLoading(true);
    setError('');
    try {
      const [l, st, pr, sr, tl] = await Promise.all([
        getLeadById(user, id),
        getStages(),
        getProducts(),
        getLeadSources(),
        getLeadTimeline(user, id),
      ]);
      setLead(l);
      setStages(st);
      setProducts(pr);
      setSources(sr);
      setTimeline(tl);
      setMtgRecipient(user.assignedDoProfile ? 'do_admin' : 'master_admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load lead details.');
    } finally {
      setLoading(false);
    }
  }, [user, id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton />;
  if (error || !lead) return <ErrorState message={error || 'Lead not found.'} onRetry={() => void load()} />;

  const handleStageSelect = async (stage: LeadStage) => {
    if (!user) return;
    if (stage.stage_type === 'won') {
      setPendingStage(stage);
      setActualPrem(String(lead.expected_annual_premium));
      setActiveModal('won');
      return;
    }
    try {
      await changeLeadStage(user, lead.id, stage.id);
      showToast(`Stage updated to ${stage.name}.`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to change stage.', 'error');
    }
  };

  const confirmWon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !pendingStage) return;
    setSaving(true);
    try {
      await changeLeadStage(user, lead.id, pendingStage.id, { actualPremium: Number(actualPrem) });
      showToast('Policy issued! Actual annual premium recorded.', 'success');
      setActiveModal(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid premium.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (payload: CreateLeadPayload) => {
    if (!user) return;
    await updateLeadInfo(user, lead.id, payload);
    showToast('Lead details updated.', 'success');
    setActiveModal(null);
    await load();
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await addLeadNote(user, lead.id, noteText);
      showToast('Interaction note added.', 'success');
      setNoteText('');
      setActiveModal(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add note.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await logVisit(user, {
        lead_id: lead.id,
        visit_date: visitDate,
        outcome: visitOutcome,
        notes: noteText,
        next_follow_up_date: nextFollowUp || null,
      });
      showToast('Visit logged successfully.', 'success');
      setVisitOutcome('');
      setNoteText('');
      setNextFollowUp('');
      setActiveModal(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log visit.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await createFollowUp(user, {
        lead_id: lead.id,
        scheduled_date: fuDate,
        scheduled_time: fuTime,
        notes: noteText,
      });
      showToast('Follow-up scheduled.', 'success');
      setNoteText('');
      setActiveModal(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to schedule follow-up.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMeetingRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await requestMeeting(user, {
        lead_id: lead.id,
        recipient_role: mtgRecipient,
        meeting_date: mtgDate,
        meeting_time: mtgTime,
        reason: mtgReason,
        notes: noteText,
      });
      showToast('Meeting request sent.', 'success');
      setMtgReason('');
      setNoteText('');
      setActiveModal(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to request meeting.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate('/agent/leads')}
            className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 shrink-0"
            aria-label="Back to leads"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-semibold text-ink-main">{lead.customer_name}</h1>
              <span className="lt-badge text-white" style={{ backgroundColor: lead.stage_color }}>{lead.stage_name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary mt-1">
              <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {lead.mobile}</span>
              <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {lead.area}</span>
              {lead.occupation && <span className="inline-flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> {lead.occupation}</span>}
            </div>
          </div>
        </div>
        <button type="button" onClick={() => setActiveModal('edit')} className="lt-btn-secondary self-start sm:self-auto">
          <Pencil className="w-4 h-4" /> Edit Lead
        </button>
      </div>

      {/* Quick Action Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button type="button" onClick={() => { setNoteText(''); setActiveModal('note'); }} className="lt-btn-secondary text-xs py-2.5">
          <MessageSquarePlus className="w-4 h-4 text-indigo-600" /> Add Note
        </button>
        <button type="button" onClick={() => { setNoteText(''); setActiveModal('visit'); }} className="lt-btn-secondary text-xs py-2.5">
          <MapPin className="w-4 h-4 text-teal-600" /> Log Visit
        </button>
        <button type="button" onClick={() => { setNoteText(''); setActiveModal('followup'); }} className="lt-btn-secondary text-xs py-2.5">
          <CalendarClock className="w-4 h-4 text-status-warning" /> Follow-up
        </button>
        <button type="button" onClick={() => { setNoteText(''); setActiveModal('meeting'); }} className="lt-btn-primary text-xs py-2.5">
          <Handshake className="w-4 h-4" /> DO Meeting
        </button>
      </div>

      {/* Lead Information Summary */}
      <div className="lt-card p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
        <div><p className="text-ink-muted">Product Interest</p><p className="font-semibold text-ink-main mt-0.5">{lead.product_name}</p></div>
        <div><p className="text-ink-muted">Lead Source</p><p className="font-semibold text-ink-main mt-0.5">{lead.source_name}</p></div>
        <div><p className="text-ink-muted">Expected Premium</p><p className="font-semibold text-ink-main mt-0.5">{formatINR(lead.expected_annual_premium)}</p></div>
        <div><p className="text-ink-muted">Actual Premium</p><p className="font-semibold text-status-success mt-0.5">{lead.actual_annual_premium !== null ? formatINR(lead.actual_annual_premium) : '—'}</p></div>
        <div><p className="text-ink-muted">Next Follow-up</p><p className="font-semibold text-ink-main mt-0.5">{formatISTDate(lead.next_follow_up_date)}</p></div>
        <div><p className="text-ink-muted">Created On (IST)</p><p className="font-semibold text-ink-main mt-0.5">{formatISTDate(lead.created_at)}</p></div>
      </div>

      {lead.notes && (
        <div className="lt-card p-4 text-sm">
          <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1">Initial Notes</p>
          <p className="text-ink-main whitespace-pre-wrap">{lead.notes}</p>
        </div>
      )}

      {/* Visual Stage Pipeline */}
      <div className="lt-card p-4 sm:p-5">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-ink-main">Lead Stage Journey</h3>
          <p className="text-xs text-ink-secondary">Tap any active stage to transition. Every change is permanently recorded in history.</p>
        </div>
        <LeadPipeline stages={stages} currentStageId={lead.stage_id} onSelectStage={handleStageSelect} />
      </div>

      {/* Immutable History & Timeline */}
      <div className="lt-card p-4 sm:p-5">
        <LeadHistory history={timeline.history} activities={timeline.activities} />
      </div>

      {/* Modals */}
      <Modal open={activeModal === 'edit'} onClose={() => setActiveModal(null)} title="Edit Lead Information" maxWidthClass="max-w-2xl">
        <LeadForm
          products={products}
          sources={sources}
          initialValues={lead}
          submitLabel="Update Lead"
          onSubmit={handleEditSave}
          onCancel={() => setActiveModal(null)}
        />
      </Modal>

      <Modal open={activeModal === 'won'} onClose={() => setActiveModal(null)} title="Issue Policy – Actual Premium" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void confirmWon(e)} className="space-y-4">
          <p className="text-xs text-ink-secondary">
            Actual Annual Premium is entered only when the policy is issued and is used for monthly target achievement.
          </p>
          <div>
            <label className="lt-label">Actual Annual Premium (₹) *</label>
            <input type="number" min="1" required value={actualPrem} onChange={(e) => setActualPrem(e.target.value)} className="lt-input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActiveModal(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : 'Confirm Issued'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={activeModal === 'note'} onClose={() => setActiveModal(null)} title="Add Customer Note" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleAddNote(e)} className="space-y-4">
          <textarea rows={4} required value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Summarize the customer conversation…" className="lt-input resize-none" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActiveModal(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">Save Note</button>
          </div>
        </form>
      </Modal>

      <Modal open={activeModal === 'visit'} onClose={() => setActiveModal(null)} title="Log Customer Visit" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleLogVisit(e)} className="space-y-4">
          <div><label className="lt-label">Visit Date *</label><input type="date" required value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="lt-input" /></div>
          <div><label className="lt-label">Outcome *</label><input type="text" required value={visitOutcome} onChange={(e) => setVisitOutcome(e.target.value)} placeholder="e.g., Interested, proposal requested" className="lt-input" /></div>
          <div><label className="lt-label">Next Follow-up Date</label><input type="date" value={nextFollowUp} onChange={(e) => setNextFollowUp(e.target.value)} className="lt-input" /></div>
          <div><label className="lt-label">Visit Notes</label><textarea rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} className="lt-input resize-none" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActiveModal(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">Log Visit</button>
          </div>
        </form>
      </Modal>

      <Modal open={activeModal === 'followup'} onClose={() => setActiveModal(null)} title="Schedule Follow-up" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleFollowUp(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="lt-label">Date *</label><input type="date" required value={fuDate} onChange={(e) => setFuDate(e.target.value)} className="lt-input" /></div>
            <div><label className="lt-label">Time</label><input type="time" value={fuTime} onChange={(e) => setFuTime(e.target.value)} className="lt-input" /></div>
          </div>
          <div><label className="lt-label">Follow-up Note</label><textarea rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} className="lt-input resize-none" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActiveModal(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">Schedule</button>
          </div>
        </form>
      </Modal>

      <Modal open={activeModal === 'meeting'} onClose={() => setActiveModal(null)} title="Request Meeting" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleMeetingRequest(e)} className="space-y-4">
          <div>
            <label className="lt-label">Recipient *</label>
            <select value={mtgRecipient} onChange={(e) => setMtgRecipient(e.target.value as 'do_admin' | 'master_admin')} className="lt-select">
              {user?.assignedDoProfile && <option value="do_admin">My DO ({user.assignedDoProfile.full_name})</option>}
              <option value="master_admin">Master Admin (Owner)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="lt-label">Date *</label><input type="date" required value={mtgDate} onChange={(e) => setMtgDate(e.target.value)} className="lt-input" /></div>
            <div><label className="lt-label">Time *</label><input type="time" required value={mtgTime} onChange={(e) => setMtgTime(e.target.value)} className="lt-input" /></div>
          </div>
          <div><label className="lt-label">Reason *</label><input type="text" required value={mtgReason} onChange={(e) => setMtgReason(e.target.value)} placeholder="e.g., Joint customer discussion" className="lt-input" /></div>
          <div><label className="lt-label">Additional Notes</label><textarea rows={2} value={noteText} onChange={(e) => setNoteText(e.target.value)} className="lt-input resize-none" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActiveModal(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">Send Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
