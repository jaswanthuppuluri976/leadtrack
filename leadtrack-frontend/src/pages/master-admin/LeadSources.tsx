import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Power } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getLeadSources, saveLeadSource } from '../../services/configService';
import type { LeadSource } from '../../types';
import { DataTable, type ColumnDef } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';

export const LeadSources: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [sources, setSources] = useState<LeadSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeadSource | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSources(await getLeadSources());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lead sources.');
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
    setIsActive(true);
    setFormOpen(true);
  };

  const openEdit = (s: LeadSource) => {
    setEditing(s);
    setName(s.name);
    setDescription(s.description);
    setIsActive(s.is_active);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveLeadSource(user, { id: editing?.id, name, description, is_active: isActive });
      showToast(editing ? 'Lead source updated.' : 'Lead source added.', 'success');
      setFormOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save source.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (s: LeadSource) => {
    if (!user) return;
    await saveLeadSource(user, { id: s.id, name: s.name, description: s.description, is_active: !s.is_active });
    showToast(`${s.name} ${s.is_active ? 'deactivated' : 'activated'}.`, 'info');
    await load();
  };

  const columns: ColumnDef<LeadSource>[] = [
    { key: 'name', header: 'Source Name', render: (s) => <span className="font-medium text-ink-main">{s.name}</span> },
    { key: 'desc', header: 'Description', render: (s) => <span className="text-xs text-ink-secondary">{s.description || '—'}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <span className={`lt-badge ${s.is_active ? 'bg-status-success-bg text-status-success' : 'bg-slate-100 text-ink-muted'}`}>
          {s.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="flex justify-end gap-1">
          <button type="button" onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary"><Pencil className="w-4 h-4" /></button>
          <button type="button" onClick={() => void toggle(s)} className={`p-1.5 rounded-lg hover:bg-slate-100 ${s.is_active ? 'text-status-warning' : 'text-status-success'}`}><Power className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Lead Sources Management"
        subtitle="Manage acquisition source options selectable in the Agent lead creation form."
        breadcrumb={[{ label: 'Master Admin', to: '/master-admin/dashboard' }, { label: 'Lead Sources' }]}
        actions={
          <button type="button" onClick={openAdd} className="lt-btn-primary">
            <Plus className="w-4 h-4" /> Add Source
          </button>
        }
      />

      <DataTable data={sources} columns={columns} keyExtractor={(s) => s.id} emptyMessage="No lead sources configured." />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Lead Source' : 'Add Lead Source'} maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label className="lt-label">Source Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="lt-input" />
          </div>
          <div>
            <label className="lt-label">Description</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="lt-input resize-none" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : 'Save Source'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
