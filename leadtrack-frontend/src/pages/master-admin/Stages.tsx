import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, ArrowUp, ArrowDown, Power, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { deleteStageIfUnused, getStages, reorderStages, saveStage } from '../../services/configService';
import type { LeadStage, StageType } from '../../types';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';

const colorOptions = ['#64748B', '#2457A6', '#3B82F6', '#6366F1', '#D99A32', '#0F766E', '#18865A', '#D34D4D', '#7C3AED'];

export const Stages: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [stages, setStages] = useState<LeadStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeadStage | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [stageType, setStageType] = useState<StageType>('open');
  const [color, setColor] = useState('#2457A6');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LeadStage | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStages(await getStages());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stages.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setStageType('open');
    setColor('#2457A6');
    setIsActive(true);
    setFormOpen(true);
  };

  const openEdit = (s: LeadStage) => {
    setEditing(s);
    setName(s.name);
    setDescription(s.description);
    setStageType(s.stage_type);
    setColor(s.color);
    setIsActive(s.is_active);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveStage(user, {
        id: editing?.id,
        name,
        description,
        stage_type: stageType,
        color,
        sort_order: editing?.sort_order ?? stages.length + 1,
        is_active: isActive,
      });
      showToast(editing ? 'Stage updated.' : 'Stage created.', 'success');
      setFormOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save stage.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    if (!user) return;
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= stages.length) return;
    const next = [...stages];
    [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
    setStages(next);
    await reorderStages(user, next.map((s) => s.id));
    showToast('Stage order updated.', 'success');
  };

  const toggleActive = async (s: LeadStage) => {
    if (!user) return;
    await saveStage(user, {
      id: s.id,
      name: s.name,
      description: s.description,
      stage_type: s.stage_type,
      color: s.color,
      sort_order: s.sort_order,
      is_active: !s.is_active,
    });
    showToast(`${s.name} ${s.is_active ? 'deactivated' : 'activated'}.`, 'info');
    await load();
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteStageIfUnused(user, deleteTarget.id);
      showToast('Stage deleted.', 'success');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Stage is in use.', 'error');
      setDeleteTarget(null);
    }
  };

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stage Configuration"
        subtitle="Configure lead pipeline stages, order, and Won/Lost classification. Stages in use cannot be deleted."
        breadcrumb={[{ label: 'Master Admin', to: '/master-admin/dashboard' }, { label: 'Stages' }]}
        actions={
          <button type="button" onClick={openAdd} className="lt-btn-primary">
            <Plus className="w-4 h-4" /> Add Stage
          </button>
        }
      />

      <div className="lt-card divide-y divide-slate-100">
        {stages.map((s, idx) => (
          <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs font-mono text-ink-muted w-6 text-center">{idx + 1}</span>
              <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-ink-main">{s.name}</p>
                  <span className={`lt-badge uppercase text-[10px] ${
                    s.stage_type === 'won'
                      ? 'bg-status-success-bg text-status-success'
                      : s.stage_type === 'lost'
                      ? 'bg-status-danger-bg text-status-danger'
                      : 'bg-brand-soft text-brand-primary'
                  }`}>
                    {s.stage_type}
                  </span>
                  {!s.is_active && (
                    <span className="lt-badge bg-slate-100 text-ink-muted">Inactive</span>
                  )}
                </div>
                {s.description && <p className="text-xs text-ink-secondary mt-0.5">{s.description}</p>}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
              <button type="button" disabled={idx === 0} onClick={() => void move(idx, -1)} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30" title="Move Up">
                <ArrowUp className="w-4 h-4" />
              </button>
              <button type="button" disabled={idx === stages.length - 1} onClick={() => void move(idx, 1)} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30" title="Move Down">
                <ArrowDown className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary" title="Edit">
                <Pencil className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => void toggleActive(s)} className={`p-1.5 rounded-lg hover:bg-slate-100 ${s.is_active ? 'text-status-warning' : 'text-status-success'}`} title={s.is_active ? 'Deactivate' : 'Activate'}>
                <Power className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setDeleteTarget(s)} className="p-1.5 rounded-lg hover:bg-slate-100 text-status-danger" title="Delete if unused">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Stage' : 'Create Stage'} maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label className="lt-label">Stage Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="lt-input" />
          </div>
          <div>
            <label className="lt-label">Description</label>
            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className="lt-input" />
          </div>
          <div>
            <label className="lt-label">Stage Type *</label>
            <select value={stageType} onChange={(e) => setStageType(e.target.value as StageType)} className="lt-select">
              <option value="open">Open (In Progress)</option>
              <option value="won">Won (Policy Issued)</option>
              <option value="lost">Lost (Closed)</option>
            </select>
          </div>
          <div>
            <label className="lt-label">Badge Color</label>
            <div className="flex items-center gap-2 flex-wrap">
              {colorOptions.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full border-2 ${color === c ? 'border-ink-main scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-main">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="rounded border-slate-300" />
            Active for new lead transitions
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : 'Save Stage'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Stage?"
        message={`Attempt to delete "${deleteTarget?.name}"? Stages already referenced by leads or stage history will be protected automatically.`}
        confirmLabel="Delete"
      />
    </div>
  );
};
