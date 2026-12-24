import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getLeadSources, getProducts } from '../../services/configService';
import { createLead } from '../../services/leadService';
import { enqueueOfflineLead } from '../../lib/offlineQueue';
import type { CreateLeadPayload, LeadSource, Product } from '../../types';
import { LeadForm } from '../../components/leads/LeadForm';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';

export const AddLead: React.FC = () => {
  const { user, isOnline, refreshOfflineQueue } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [sources, setSources] = useState<LeadSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [p, s] = await Promise.all([getProducts(), getLeadSources()]);
        setProducts(p);
        setSources(s);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load products and sources.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSubmit = async (payload: CreateLeadPayload) => {
    if (!user) return;
    if (!isOnline) {
      enqueueOfflineLead(user.profile.id, payload);
      refreshOfflineQueue();
      showToast('Lead saved offline. It will sync automatically once online.', 'info');
      navigate('/agent/leads');
      return;
    }
    const created = await createLead(user, payload);
    showToast(`Lead "${created.customer_name}" created in ${created.stage_name} stage.`, 'success');
    navigate(`/agent/leads/${created.id}`);
  };

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-4 max-w-3xl">
      <PageHeader
        title="Add New Lead"
        subtitle="New leads are automatically placed in the first active stage and assigned to you."
        breadcrumb={[{ label: 'My Leads', to: '/agent/leads' }, { label: 'Add Lead' }]}
      />
      <div className="lt-card p-4 sm:p-6">
        <LeadForm
          products={products}
          sources={sources}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/agent/leads')}
          isOffline={!isOnline}
        />
      </div>
    </div>
  );
};
