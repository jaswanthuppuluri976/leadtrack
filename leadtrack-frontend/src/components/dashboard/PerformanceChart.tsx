import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { formatINRCompact } from '../../utils/formatters';

interface ChartContainerProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  height?: number;
}

export const ChartCard: React.FC<ChartContainerProps> = ({
  title,
  subtitle,
  children,
  height = 280,
}) => (
  <div className="lt-card p-4 sm:p-5">
    <div className="mb-4">
      <h3 className="text-sm font-semibold text-ink-main">{title}</h3>
      {subtitle && <p className="text-xs text-ink-secondary mt-0.5">{subtitle}</p>}
    </div>
    <div style={{ width: '100%', height }}>{children}</div>
  </div>
);

export const StageDonutChart: React.FC<{
  data: Array<{ name: string; count: number; color: string }>;
}> = ({ data }) => {
  const nonZero = data.filter((d) => d.count > 0);
  if (nonZero.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-ink-muted">
        No leads available for stage distribution.
      </div>
    );
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={nonZero}
          dataKey="count"
          nameKey="name"
          innerRadius="55%"
          outerRadius="82%"
          paddingAngle={2}
        >
          {nonZero.map((entry) => (
            <Cell key={entry.name} fill={entry.color || '#2457A6'} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
        />
        <Legend wrapperStyle={{ fontSize: '11px' }} />
      </PieChart>
    </ResponsiveContainer>
  );
};

export const MonthlyLeadsPoliciesChart: React.FC<{
  data: Array<{ month: string; leads: number; policies: number }>;
}> = ({ data }) => (
  <ResponsiveContainer width="100%" height="100%">
    <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#667085' }} axisLine={false} tickLine={false} />
      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#667085' }} axisLine={false} tickLine={false} />
      <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
      <Legend wrapperStyle={{ fontSize: '11px' }} />
      <Bar dataKey="leads" name="Leads Created" fill="#2457A6" radius={[4, 4, 0, 0]} maxBarSize={32} />
      <Bar dataKey="policies" name="Policies Issued" fill="#18865A" radius={[4, 4, 0, 0]} maxBarSize={32} />
    </BarChart>
  </ResponsiveContainer>
);

export const PremiumTrendChart: React.FC<{
  data: Array<{ month: string; premium: number }>;
}> = ({ data }) => (
  <ResponsiveContainer width="100%" height="100%">
    <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#667085' }} axisLine={false} tickLine={false} />
      <YAxis
        tickFormatter={(v) => formatINRCompact(Number(v))}
        tick={{ fontSize: 11, fill: '#667085' }}
        axisLine={false}
        tickLine={false}
      />
      <Tooltip
        formatter={(value: number) => [formatINRCompact(value), 'Actual Premium']}
        contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
      />
      <Line
        type="monotone"
        dataKey="premium"
        name="Actual Premium"
        stroke="#17365D"
        strokeWidth={2.5}
        dot={{ r: 4, fill: '#2457A6' }}
        activeDot={{ r: 6 }}
      />
    </LineChart>
  </ResponsiveContainer>
);

export const PerformanceBarChart: React.FC<{
  data: Array<{ name: string; leads: number; policies: number; premium: number }>;
  metric?: 'leads' | 'policies' | 'premium';
}> = ({ data, metric = 'premium' }) => {
  if (data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-ink-muted">
        No performance data recorded yet.
      </div>
    );
  }
  const color = metric === 'premium' ? '#17365D' : metric === 'policies' ? '#18865A' : '#2457A6';
  const label = metric === 'premium' ? 'Actual Premium' : metric === 'policies' ? 'Policies Issued' : 'Total Leads';

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
        <XAxis
          type="number"
          tickFormatter={metric === 'premium' ? (v) => formatINRCompact(Number(v)) : undefined}
          allowDecimals={false}
          tick={{ fontSize: 11, fill: '#667085' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={110}
          tick={{ fontSize: 11, fill: '#1D2939' }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          formatter={(v: number) => [metric === 'premium' ? formatINRCompact(v) : v, label]}
          contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
        />
        <Bar dataKey={metric} name={label} fill={color} radius={[0, 4, 4, 0]} maxBarSize={24} />
      </BarChart>
    </ResponsiveContainer>
  );
};
