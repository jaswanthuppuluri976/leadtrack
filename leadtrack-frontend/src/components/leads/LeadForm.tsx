import React, { useState } from 'react';
import { AlertCircle, Save, WifiOff } from 'lucide-react';
import type { CreateLeadPayload, LeadSource, Product } from '../../types';
import { isValidMobile } from '../../utils/formatters';

interface LeadFormProps {
  products: Product[];
  sources: LeadSource[];
  initialValues?: Partial<CreateLeadPayload>;
  submitLabel?: string;
  onSubmit: (payload: CreateLeadPayload) => Promise<void>;
  onCancel?: () => void;
  isOffline?: boolean;
}

export const LeadForm: React.FC<LeadFormProps> = ({
  products,
  sources,
  initialValues,
  submitLabel = 'Save Lead',
  onSubmit,
  onCancel,
  isOffline = false,
}) => {
  const activeProducts = products.filter((p) => p.is_active || p.id === initialValues?.product_id);
  const activeSources = sources.filter((s) => s.is_active || s.id === initialValues?.source_id);

  const [customerName, setCustomerName] = useState(initialValues?.customer_name ?? '');
  const [mobile, setMobile] = useState(initialValues?.mobile ?? '');
  const [area, setArea] = useState(initialValues?.area ?? '');
  const [occupation, setOccupation] = useState(initialValues?.occupation ?? '');
  const [sourceId, setSourceId] = useState(initialValues?.source_id ?? activeSources[0]?.id ?? '');
  const [productId, setProductId] = useState(initialValues?.product_id ?? activeProducts[0]?.id ?? '');
  const [expectedPremium, setExpectedPremium] = useState(
    initialValues?.expected_annual_premium ? String(initialValues.expected_annual_premium) : ''
  );
  const [nextFollowUp, setNextFollowUp] = useState(initialValues?.next_follow_up_date ?? '');
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (customerName.trim().length < 2) e.customer_name = 'Enter the customer full name.';
    if (!isValidMobile(mobile)) e.mobile = 'Enter a valid 10-digit Indian mobile number.';
    if (area.trim().length < 2) e.area = 'Enter customer area or locality.';
    if (!sourceId) e.source_id = 'Select a lead source.';
    if (!productId) e.product_id = 'Select a product interest.';
    const prem = Number(expectedPremium);
    if (!expectedPremium || !Number.isFinite(prem) || prem <= 0) {
      e.expected_annual_premium = 'Enter a valid expected annual premium (> 0).';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setFormError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        customer_name: customerName.trim(),
        mobile: mobile.trim(),
        area: area.trim(),
        occupation: occupation.trim(),
        source_id: sourceId,
        product_id: productId,
        expected_annual_premium: Number(expectedPremium),
        notes: notes.trim(),
        next_follow_up_date: nextFollowUp || null,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save lead.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
      {isOffline && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-status-warning-bg border border-amber-200 text-xs text-amber-900">
          <WifiOff className="w-4 h-4 text-status-warning shrink-0 mt-0.5" />
          <p>
            You are currently offline. This lead will be saved securely on this device and synced automatically once your connection returns.
          </p>
        </div>
      )}

      {formError && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-status-danger-bg border border-red-200 text-sm text-status-danger">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>{formError}</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="lt-label" htmlFor="lead-name">
            Customer Name <span className="text-status-danger">*</span>
          </label>
          <input
            id="lead-name"
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g., Rajesh Sharma"
            className={`lt-input ${errors.customer_name ? 'border-status-danger' : ''}`}
          />
          {errors.customer_name && <p className="mt-1 text-xs text-status-danger">{errors.customer_name}</p>}
        </div>

        <div>
          <label className="lt-label" htmlFor="lead-mobile">
            Mobile Number <span className="text-status-danger">*</span>
          </label>
          <input
            id="lead-mobile"
            type="tel"
            inputMode="numeric"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="10-digit mobile number"
            className={`lt-input ${errors.mobile ? 'border-status-danger' : ''}`}
          />
          {errors.mobile && <p className="mt-1 text-xs text-status-danger">{errors.mobile}</p>}
        </div>

        <div>
          <label className="lt-label" htmlFor="lead-area">
            Area / Locality <span className="text-status-danger">*</span>
          </label>
          <input
            id="lead-area"
            type="text"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="e.g., Indiranagar"
            className={`lt-input ${errors.area ? 'border-status-danger' : ''}`}
          />
          {errors.area && <p className="mt-1 text-xs text-status-danger">{errors.area}</p>}
        </div>

        <div>
          <label className="lt-label" htmlFor="lead-occupation">Occupation</label>
          <input
            id="lead-occupation"
            type="text"
            value={occupation}
            onChange={(e) => setOccupation(e.target.value)}
            placeholder="e.g., Software Engineer"
            className="lt-input"
          />
        </div>

        <div>
          <label className="lt-label" htmlFor="lead-source">
            Lead Source <span className="text-status-danger">*</span>
          </label>
          <select
            id="lead-source"
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            className={`lt-select ${errors.source_id ? 'border-status-danger' : ''}`}
          >
            <option value="">Select lead source</option>
            {activeSources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {errors.source_id && <p className="mt-1 text-xs text-status-danger">{errors.source_id}</p>}
        </div>

        <div>
          <label className="lt-label" htmlFor="lead-product">
            Product Interest <span className="text-status-danger">*</span>
          </label>
          <select
            id="lead-product"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className={`lt-select ${errors.product_id ? 'border-status-danger' : ''}`}
          >
            <option value="">Select product</option>
            {activeProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {errors.product_id && <p className="mt-1 text-xs text-status-danger">{errors.product_id}</p>}
        </div>

        <div>
          <label className="lt-label" htmlFor="lead-premium">
            Expected Annual Premium (₹) <span className="text-status-danger">*</span>
          </label>
          <input
            id="lead-premium"
            type="number"
            min="1"
            step="any"
            inputMode="numeric"
            value={expectedPremium}
            onChange={(e) => setExpectedPremium(e.target.value)}
            placeholder="e.g., 50000"
            className={`lt-input ${errors.expected_annual_premium ? 'border-status-danger' : ''}`}
          />
          {errors.expected_annual_premium && (
            <p className="mt-1 text-xs text-status-danger">{errors.expected_annual_premium}</p>
          )}
        </div>

        <div>
          <label className="lt-label" htmlFor="lead-followup">Next Follow-up Date</label>
          <input
            id="lead-followup"
            type="date"
            value={nextFollowUp}
            onChange={(e) => setNextFollowUp(e.target.value)}
            className="lt-input"
          />
        </div>
      </div>

      <div>
        <label className="lt-label" htmlFor="lead-notes">Notes</label>
        <textarea
          id="lead-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add customer discussion notes, preferences, or context…"
          className="lt-input resize-none"
        />
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={submitting} className="lt-btn-secondary w-full sm:w-auto">
            Cancel
          </button>
        )}
        <button type="submit" disabled={submitting} className="lt-btn-primary w-full sm:w-auto">
          <Save className="w-4 h-4" />
          {submitting ? 'Saving…' : isOffline ? 'Save Offline' : submitLabel}
        </button>
      </div>
    </form>
  );
};
