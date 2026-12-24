import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Power } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getProducts, saveProduct } from '../../services/configService';
import type { Product } from '../../types';
import { DataTable, type ColumnDef } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';

export const Products: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setProducts(await getProducts());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products.');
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

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setDescription(p.description);
    setIsActive(p.is_active);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveProduct(user, { id: editing?.id, name, description, is_active: isActive });
      showToast(editing ? 'Product updated.' : 'Product added.', 'success');
      setFormOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (p: Product) => {
    if (!user) return;
    await saveProduct(user, { id: p.id, name: p.name, description: p.description, is_active: !p.is_active });
    showToast(`${p.name} ${p.is_active ? 'deactivated' : 'activated'}.`, 'info');
    await load();
  };

  const columns: ColumnDef<Product>[] = [
    { key: 'name', header: 'Product Name', render: (p) => <span className="font-medium text-ink-main">{p.name}</span> },
    { key: 'desc', header: 'Description', render: (p) => <span className="text-xs text-ink-secondary">{p.description || '—'}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <span className={`lt-badge ${p.is_active ? 'bg-status-success-bg text-status-success' : 'bg-slate-100 text-ink-muted'}`}>
          {p.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1">
          <button type="button" onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary"><Pencil className="w-4 h-4" /></button>
          <button type="button" onClick={() => void toggle(p)} className={`p-1.5 rounded-lg hover:bg-slate-100 ${p.is_active ? 'text-status-warning' : 'text-status-success'}`}><Power className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products Management"
        subtitle="Manage selectable product interests for customer leads (sample catalog only – no premium calculation)."
        breadcrumb={[{ label: 'Master Admin', to: '/master-admin/dashboard' }, { label: 'Products' }]}
        actions={
          <button type="button" onClick={openAdd} className="lt-btn-primary">
            <Plus className="w-4 h-4" /> Add Product
          </button>
        }
      />

      <DataTable data={products} columns={columns} keyExtractor={(p) => p.id} emptyMessage="No products configured." />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Product' : 'Add Product'} maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label className="lt-label">Product Name *</label>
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
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : 'Save Product'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
