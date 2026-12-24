import React from 'react';
import type { LeadFilterParams, LeadSource, LeadStage, Product } from '../../types';
import type { AgentWithStats, DOWithStats } from '../../services/agentService';
import { FilterPanel } from '../common/FilterPanel';

interface LeadFiltersProps {
  filters: LeadFilterParams;
  onChange: (next: LeadFilterParams) => void;
  stages: LeadStage[];
  products: Product[];
  sources: LeadSource[];
  areas: string[];
  dos?: DOWithStats[];
  agents?: AgentWithStats[];
  showDOFilter?: boolean;
  showAgentFilter?: boolean;
}

export const LeadFilters: React.FC<LeadFiltersProps> = ({
  filters,
  onChange,
  stages,
  products,
  sources,
  areas,
  dos = [],
  agents = [],
  showDOFilter = false,
  showAgentFilter = false,
}) => {
  const update = (patch: Partial<LeadFilterParams>) => onChange({ ...filters, ...patch });

  const activeCount = [
    filters.dateFrom,
    filters.dateTo,
    filters.doId && filters.doId !== 'all',
    filters.agentId && filters.agentId !== 'all',
    filters.stageId && filters.stageId !== 'all',
    filters.productId && filters.productId !== 'all',
    filters.sourceId && filters.sourceId !== 'all',
    filters.area && filters.area !== 'all',
  ].filter(Boolean).length;

  return (
    <FilterPanel
      activeCount={activeCount}
      onReset={() =>
        onChange({
          search: filters.search,
          dateFrom: '',
          dateTo: '',
          doId: 'all',
          agentId: 'all',
          stageId: 'all',
          productId: 'all',
          sourceId: 'all',
          area: 'all',
        })
      }
    >
      <div>
        <label className="lt-label">From Date (IST)</label>
        <input
          type="date"
          value={filters.dateFrom ?? ''}
          onChange={(e) => update({ dateFrom: e.target.value })}
          className="lt-input"
        />
      </div>
      <div>
        <label className="lt-label">To Date (IST)</label>
        <input
          type="date"
          value={filters.dateTo ?? ''}
          onChange={(e) => update({ dateTo: e.target.value })}
          className="lt-input"
        />
      </div>
      {showDOFilter && (
        <div>
          <label className="lt-label">Development Officer</label>
          <select
            value={filters.doId ?? 'all'}
            onChange={(e) => update({ doId: e.target.value })}
            className="lt-select"
          >
            <option value="all">All DOs</option>
            <option value="direct">Direct (Master Admin)</option>
            {dos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.profile.full_name}
              </option>
            ))}
          </select>
        </div>
      )}
      {showAgentFilter && (
        <div>
          <label className="lt-label">Agent</label>
          <select
            value={filters.agentId ?? 'all'}
            onChange={(e) => update({ agentId: e.target.value })}
            className="lt-select"
          >
            <option value="all">All Agents</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.profile.full_name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className="lt-label">Stage</label>
        <select
          value={filters.stageId ?? 'all'}
          onChange={(e) => update({ stageId: e.target.value })}
          className="lt-select"
        >
          <option value="all">All Stages</option>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="lt-label">Product</label>
        <select
          value={filters.productId ?? 'all'}
          onChange={(e) => update({ productId: e.target.value })}
          className="lt-select"
        >
          <option value="all">All Products</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="lt-label">Source</label>
        <select
          value={filters.sourceId ?? 'all'}
          onChange={(e) => update({ sourceId: e.target.value })}
          className="lt-select"
        >
          <option value="all">All Sources</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="lt-label">Area</label>
        <select
          value={filters.area ?? 'all'}
          onChange={(e) => update({ area: e.target.value })}
          className="lt-select"
        >
          <option value="all">All Areas</option>
          {areas.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>
      </div>
    </FilterPanel>
  );
};
