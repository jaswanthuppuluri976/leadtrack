import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, PlusCircle, CalendarClock, BarChart3 } from 'lucide-react';

export const MobileNavbar: React.FC = () => {
  const items = [
    { label: 'Home', to: '/agent/dashboard', icon: LayoutDashboard },
    { label: 'Leads', to: '/agent/leads', icon: Users },
    { label: 'Add', to: '/agent/leads/new', icon: PlusCircle, accent: true },
    { label: 'Follow-ups', to: '/agent/follow-ups', icon: CalendarClock },
    { label: 'Stats', to: '/agent/performance', icon: BarChart3 },
  ];

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 shadow-[0_-2px_10px_rgba(16,24,40,0.06)] pb-safe"
      aria-label="Primary mobile navigation"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/agent/leads'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  item.accent
                    ? isActive
                      ? 'text-brand-navy'
                      : 'text-brand-primary'
                    : isActive
                    ? 'text-brand-primary'
                    : 'text-ink-secondary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex items-center justify-center rounded-full transition-colors ${
                      item.accent
                        ? 'w-9 h-9 bg-brand-primary text-white shadow-sm'
                        : isActive
                        ? 'w-8 h-6 bg-brand-soft text-brand-primary'
                        : 'w-8 h-6'
                    }`}
                  >
                    <Icon className={item.accent ? 'w-5 h-5' : 'w-[18px] h-[18px]'} />
                  </span>
                  <span className="leading-none">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
