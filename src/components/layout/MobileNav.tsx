import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  LayoutDashboard,
  MoreHorizontal,
  Settings,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NavSection } from '../../types/attendance';
import { cn } from '../ui/Primitives';

const PRIMARY_TABS: Array<{
  id: NavSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'calculator', label: 'Calc', icon: Calculator },
  { id: 'subjects', label: 'Subjects', icon: BookOpen },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export const MobileNav: React.FC = () => {
  const { activeSection, setActiveSection } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreActive = activeSection === 'settings' || activeSection === 'profile';

  const navigate = (section: NavSection) => {
    setActiveSection(section);
    setMoreOpen(false);
  };

  return (
    <>
      {moreOpen && (
        <div
          className="no-print lg:hidden fixed inset-0 z-40 bg-black/40"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {moreOpen && (
        <div
          role="dialog"
          aria-label="More navigation options"
          className="no-print lg:hidden fixed bottom-16 left-3 right-3 z-50 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-2xl"
        >
          <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-[var(--border-subtle)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Account & Preferences
            </span>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              aria-label="Close menu"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => navigate('settings')}
              className={cn(
                'flex items-center gap-2.5 p-3 rounded-xl text-sm font-medium border transition-colors cursor-pointer',
                activeSection === 'settings'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)] border-transparent'
                  : 'border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
              )}
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('profile')}
              className={cn(
                'flex items-center gap-2.5 p-3 rounded-xl text-sm font-medium border transition-colors cursor-pointer',
                activeSection === 'profile'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)] border-transparent'
                  : 'border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
              )}
            >
              <User className="w-4 h-4" />
              <span>Profile</span>
            </button>
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile bottom navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigate(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer',
                  active
                    ? 'text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                )}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={cn(
              'flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer',
              isMoreActive || moreOpen
                ? 'text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            )}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
};
