import React, { useCallback, useEffect, useState } from 'react';
import { Target, Pencil } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getTargetsVsActual, upsertMonthlyTarget } from '../../services/targetService';
import type { TargetVsActualRow } from '../../types';
import { formatMonthLabel, getISTMonthKey, getRecentISTMonths } from '../../utils/dateIST';
import { calculateAchievementPct, formatINR } from '../../utils/formatters';
import { TargetCard } from '../../components/dashboard/TargetCard';
import { DataTable, type ColumnDef } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';

export const TargetsPage: React.FC<{ roleScope?: 'master_admin' | 'do_admin' }> = ({
  roleScope = 'master_admin',
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const months = getRecentISTMonths(6);
  const [monthYear, setMonthYear] = useState(getISTMonthKey());
  const [rows, setRows] = useState<TargetVsActualRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState<TargetVsActualRow | null>(null);
  const [leadsT, setLeadsT] = useState('0');
  const [meetingsT, setMeetingsT] = useState('0');
  const [policiesT, setPoliciesT] = useState('0');
  const [premiumT, setPremiumT] = useState('0');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      setRows(await getTargetsVsActual(user, monthYear));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load targets.');
    } finally {
      setLoading(false);
    }
  }, [user, monthYear]);

  useEffect(() => {
    void load();
  }, [load]);

  const openEdit = (row: TargetVsActualRow) => {
    setEditing(row);
    setLeadsT(String(row.leads_target));
    setMeetingsT(String(row.meetings_target));
    setPoliciesT(String(row.policies_target));
    setPremiumT(String(row.premium_target));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editing) return;
    setSaving(true);
    try {
      await upsertMonthlyTarget(user, {
        agent_id: editing.agent_id,
        month_year: monthYear,
        leads_target: Number(leadsT) || 0,
        meetings_target: Number(meetingsT) || 0,
        policies_target: Number(policiesT) || 0,
        premium_target: Number(premiumT) || 0,
      });
      showToast(`Monthly target saved for ${editing.agent_name}.`, 'success');
      setEditing(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save target.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const totLeadsA = rows.reduce((s, r) => s + r.leads_actual, 0);
  const totLeadsT = rows.reduce((s, r) => s + r.leads_target, 0);
  const totMeetA = rows.reduce((s, r) => s + r.meetings_actual, 0);
  const totMeetT = rows.reduce((s, r) => s + r.meetings_target, 0);
  const totPolA = rows.reduce((s, r) => s + r.policies_actual, 0);
  const totPolT = rows.reduce((s, r) => s + r.policies_target, 0);
  const totPremA = rows.reduce((s, r) => s + r.premium_actual, 0);
  const totPremT = rows.reduce((s, r) => s + r.premium_target, 0);

  const columns: ColumnDef<TargetVsActualRow>[] = [
    {
      key: 'agent',
      header: 'Agent',
      render: (r) => (
        <div>
          <p className="font-medium text-ink-main">{r.agent_name}</p>
          <p className="text-xs text-ink-muted">{r.agent_code}{roleScope === 'master_admin' ? ` · ${r.do_name}` : ''}</p>
        </div>
      ),
    },
    {
      key: 'leads',
      header: 'Leads Added',
      align: 'right',
      render: (r) => (
        <div className="text-xs">
          <span className="font-semibold">{r.leads_actual}</span> / {r.leads_target}
          <span className="block text-ink-muted">{r.leads_target > 0 ? `${r.leads_pct}%` : '—'}</span>
        </div>
      ),
    },
    {
      key: 'meetings',
      header: 'Meetings Held',
      align: 'right',
      render: (r) => (
        <div className="text-xs">
          <span className="font-semibold">{r.meetings_actual}</span> / {r.meetings_target}
          <span className="block text-ink-muted">{r.meetings_target > 0 ? `${r.meetings_pct}%` : '—'}</span>
        </div>
      ),
    },
    {
      key: 'policies',
      header: 'Policies Issued',
      align: 'right',
      render: (r) => (
        <div className="text-xs">
          <span className="font-semibold text-status-success">{r.policies_actual}</span> / {r.policies_target}
          <span className="block text-ink-muted">{r.policies_target > 0 ? `${r.policies_pct}%` : '—'}</span>
        </div>
      ),
    },
    {
      key: 'premium',
      header: 'Actual Premium',
      align: 'right',
      render: (r) => (
        <div className="text-xs">
          <span className="font-semibold">{formatINR(r.premium_actual)}</span>
          <span className="block text-ink-muted">of {formatINR(r.premium_target)} ({r.premium_target > 0 ? `${r.premium_pct}%` : '—'})</span>
        </div>
      ),
    },
    {
      key: 'overall',
      header: 'Achievement',
      align: 'right',
      render: (r) => (
        <span
          className={`lt-badge ${
            r.overall_pct >= 100
              ? 'bg-status-success-bg text-status-success'
              : r.overall_pct >= 60
              ? 'bg-brand-soft text-brand-primary'
              : 'bg-status-warning-bg text-status-warning'
          }`}
        >
          {r.overall_pct}%
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <button type="button" onClick={() => openEdit(r)} className="lt-btn-secondary py-1.5 px-2.5 text-xs">
          <Pencil className="w-3.5 h-3.5" /> Set Target
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={roleScope === 'master_admin' ? 'Global Monthly Targets' : 'Team Monthly Targets'}
        subtitle={`Actual vs target achievement for ${formatMonthLabel(monthYear)} (IST timezone).`}
        actions={
          <select value={monthYear} onChange={(e) => setMonthYear(e.target.value)} className="lt-select sm:w-48">
            {months.map((m) => (
              <option key={m} value={m}>{formatMonthLabel(m)}</option>
            ))}
          </select>
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <TargetCard title="Leads Added" actual={totLeadsA} target={totLeadsT} />
            <TargetCard
              title="Meetings Held"
              actual={totMeetA}
              target={totMeetT}
              subtitle="Logged visits + completed DO meetings"
            />
            <TargetCard
              title="Policies Issued"
              actual={totPolA}
              target={totPolT}
              subtitle={`Achievement: ${calculateAchievementPct(totPolA, totPolT)}%`}
            />
            <TargetCard
              title="Actual Annual Premium"
              actual={totPremA}
              target={totPremT}
              formatValue={formatINR}
              subtitle="Uses actual issued premium only"
            />
          </div>

          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={(r) => r.agent_id}
            emptyMessage="No agents found for target tracking."
            renderMobileCard={(r) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold text-ink-main">{r.agent_name}</p>
                    <p className="text-xs text-ink-muted">{r.do_name}</p>
                  </div>
                  <span className="lt-badge bg-brand-soft text-brand-primary">{r.overall_pct}%</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg">
                  <div>Leads: <strong>{r.leads_actual}/{r.leads_target}</strong> ({r.leads_pct}%)</div>
                  <div>Meetings: <strong>{r.meetings_actual}/{r.meetings_target}</strong> ({r.meetings_pct}%)</div>
                  <div>Issued: <strong>{r.policies_actual}/{r.policies_target}</strong> ({r.policies_pct}%)</div>
                  <div>Premium: <strong>{r.premium_pct}%</strong></div>
                </div>
                <button type="button" onClick={() => openEdit(r)} className="lt-btn-secondary w-full py-1.5 text-xs">
                  <Target className="w-3.5 h-3.5" /> Set Monthly Target
                </button>
              </div>
            )}
          />
        </>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={`Set Target – ${editing?.agent_name ?? ''}`}
        subtitle={`Reporting period: ${formatMonthLabel(monthYear)} (IST)`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="lt-label">Leads Added Target</label>
              <input type="number" min="0" required value={leadsT} onChange={(e) => setLeadsT(e.target.value)} className="lt-input" />
            </div>
            <div>
              <label className="lt-label">Meetings Held Target</label>
              <input type="number" min="0" required value={meetingsT} onChange={(e) => setMeetingsT(e.target.value)} className="lt-input" />
            </div>
            <div>
              <label className="lt-label">Policies Issued Target</label>
              <input type="number" min="0" required value={policiesT} onChange={(e) => setPoliciesT(e.target.value)} className="lt-input" />
            </div>
            <div>
              <label className="lt-label">Actual Premium Target (₹)</label>
              <input type="number" min="0" required value={premiumT} onChange={(e) => setPremiumT(e.target.value)} className="lt-input" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditing(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : 'Save Target'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default TargetsPage;
