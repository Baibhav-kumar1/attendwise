import React from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  LayoutDashboard,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Undo2,
  User,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NavSection } from '../../types/attendance';
import { Button, cn } from '../ui/Primitives';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'calculator', label: 'Attendance Calculator', icon: Calculator },
  { id: 'subjects', label: 'My Subjects', icon: BookOpen },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'profile', label: 'Profile', icon: User },
];

export const Header: React.FC = () => {
  const {
    activeSection,
    setActiveSection,
    setQuickCalcOpen,
    state,
    toggleTheme,
    canUndo,
    undoLastChange,
    resetAllData,
    user,
  } = useApp();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
      {state.isSampleMode && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--accent-soft)] px-4 py-1.5 text-xs text-[var(--accent-soft-text)]">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              Sample Data Mode active — exploring with 6 demo subjects and historical records.
            </span>
            <button
              type="button"
              onClick={resetAllData}
              className="underline font-semibold hover:opacity-80 cursor-pointer"
            >
              Exit & Clear Demo Data
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => setActiveSection('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 group"
          aria-label="AttendWise Home"
        >
          <span className="w-9 h-9 rounded-xl bg-[var(--accent-primary)] text-white flex items-center justify-center shadow-xs group-hover:bg-[var(--accent-hover)] transition-colors">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-5 h-5"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 17l5-5 4 4 7-9" />
              <circle cx="20" cy="7" r="1.5" fill="currentColor" />
            </svg>
          </span>
          <span className="flex flex-col">
            <span className="text-base font-bold tracking-tight text-[var(--text-primary)] leading-tight">
              AttendWise
            </span>
            <span className="hidden xl:block text-[11px] text-[var(--text-muted)] leading-tight">
              Your attendance. Your targets. Your control.
            </span>
          </span>
        </button>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-lg text-[13px] xl:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap',
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.id === 'profile' && user ? user.name.split(' ')[0] : item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {canUndo && (
            <button
              type="button"
              onClick={undoLastChange}
              title="Undo last change"
              aria-label="Undo last change"
              className="w-9 h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setQuickCalcOpen(true)}
            aria-label="Open Quick Calculator"
          >
            <Zap className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span className="hidden sm:inline lg:hidden xl:inline">Quick Calc</span>
            <span className="hidden lg:inline xl:hidden">Quick</span>
          </Button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${state.settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            className="w-9 h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center transition-colors cursor-pointer"
          >
            {state.settings.theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
