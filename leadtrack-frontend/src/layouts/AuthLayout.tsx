import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const AuthLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen bg-surface-bg flex flex-col lg:flex-row">
      {/* Left Enterprise Identity Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[44%] bg-brand-navy text-white p-12 flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-primary flex items-center justify-center shadow-md">
              <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none" aria-hidden="true">
                <path d="M8 26V10h4.5v12.5H20V26H8z" fill="#FFFFFF" />
                <path d="M21 26l4-10 3 6 3-8" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="30" cy="11" r="2.6" fill="#18865A" />
              </svg>
            </div>
            <div>
              <p className="text-xl font-bold tracking-tight">LeadTrack</p>
              <p className="text-xs text-slate-300">Enterprise Lead &amp; Team CRM</p>
            </div>
          </div>

          <h1 className="mt-14 text-3xl xl:text-4xl font-semibold leading-tight tracking-tight">
            Structured lead tracking, clear accountability, real monthly targets.
          </h1>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
            Manage customer pipelines across Master Admin, Development Officers, and field Agents with strict role-based isolation and IST-accurate performance reporting.
          </p>

          <div className="mt-10 grid grid-cols-2 gap-4 max-w-md">
            {[
              { title: 'Role Isolation', desc: 'Strict team-level access enforcement' },
              { title: 'Stage History', desc: 'Immutable audit trail on every change' },
              { title: 'Target vs Actual', desc: 'IST monthly tracking with live ratios' },
              { title: 'Mobile Ready', desc: 'Installable PWA for field agents' },
            ].map((item) => (
              <div key={item.title} className="p-3.5 rounded-lg bg-white/5 border border-white/10">
                <p className="text-xs font-semibold text-white">{item.title}</p>
                <p className="text-[11px] text-slate-300 mt-1">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Invite-only workspace. No public registration.</span>
        </div>
      </div>

      {/* Right Login Area */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
};
