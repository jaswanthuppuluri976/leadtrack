import React from 'react';
import { Phone, MapPin, CalendarClock, ArrowRight, AlertTriangle } from 'lucide-react';
import type { EnrichedLead } from '../../types';
import { formatISTDate } from '../../utils/dateIST';
import { formatINR } from '../../utils/formatters';

interface LeadCardProps {
  lead: EnrichedLead;
  onClick?: () => void;
  showOwner?: boolean;
}

export const LeadCard: React.FC<LeadCardProps> = ({ lead, onClick, showOwner = false }) => {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') onClick(); } : undefined}
      className={`lt-card p-4 transition-all ${onClick ? 'cursor-pointer hover:border-brand-border hover:shadow-elevated active:scale-[0.995]' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm font-semibold text-ink-main truncate">{lead.customer_name}</h4>
            {lead.is_stale && (
              <span className="lt-badge bg-status-warning-bg text-status-warning border border-amber-200">
                <AlertTriangle className="w-3 h-3" />
                Stale {lead.days_since_activity}d
              </span>
            )}
          </div>
          <p className="text-xs text-ink-secondary mt-0.5 truncate">{lead.product_name}</p>
        </div>
        <span
          className="lt-badge text-white shrink-0"
          style={{ backgroundColor: lead.stage_color || '#2457A6' }}
        >
          {lead.stage_name}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-ink-secondary">
        <span className="flex items-center gap-1.5 truncate">
          <Phone className="w-3.5 h-3.5 text-ink-muted shrink-0" />
          {lead.mobile}
        </span>
        <span className="flex items-center gap-1.5 truncate">
          <MapPin className="w-3.5 h-3.5 text-ink-muted shrink-0" />
          {lead.area}
        </span>
        <span className="flex items-center gap-1.5 truncate">
          <CalendarClock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
          {formatISTDate(lead.next_follow_up_date)}
        </span>
        <span className="font-medium text-ink-main text-right truncate">
          {lead.stage_type === 'won' && lead.actual_annual_premium !== null
            ? `${formatINR(lead.actual_annual_premium)} (Actual)`
            : `${formatINR(lead.expected_annual_premium)} (Est.)`}
        </span>
      </div>

      {(showOwner || onClick) && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-ink-muted truncate">
            {showOwner ? `${lead.agent_name} · ${lead.do_name}` : lead.source_name}
          </span>
          {onClick && (
            <span className="inline-flex items-center gap-1 font-medium text-brand-primary shrink-0">
              View
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      )}
    </div>
  );
};
