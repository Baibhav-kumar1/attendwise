import React, { Suspense, lazy, useEffect } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { MobileNav } from './components/layout/MobileNav';
import { DashboardView } from './components/dashboard/DashboardView';
import { CalculatorView } from './components/calculator/CalculatorView';
import { QuickCalculatorModal } from './components/calculator/QuickCalculatorModal';
import { SubjectsView } from './components/subjects/SubjectsView';
import { SettingsView } from './components/settings/SettingsView';
import { ProfileView } from './components/profile/ProfileView';
import { PrintableReport } from './components/reports/PrintableReport';

const AnalyticsView = lazy(() =>
  import('./components/analytics/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);

const ToastBanner: React.FC = () => {
  const { toast, dismissToast } = useApp();
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-20 lg:bottom-6 right-4 z-50 max-w-sm rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-3 shadow-xl flex items-center gap-3"
    >
      {toast.tone === 'success' ? (
        <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0" />
      ) : (
        <Info className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
      )}
      <span className="text-xs font-medium text-[var(--text-primary)]">{toast.title}</span>
      <button
        type="button"
        onClick={dismissToast}
        aria-label="Dismiss notification"
        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

const MainShell: React.FC = () => {
  const { activeSection, authLoading } = useApp();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeSection]);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Header />

      <main className="no-print flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24 lg:pb-12">
        {authLoading ? (
          <div className="py-16 text-center text-sm text-[var(--text-muted)]">
            Loading your AttendWise workspace...
          </div>
        ) : (
          <>
            {activeSection === 'dashboard' && <DashboardView />}
            {activeSection === 'calculator' && <CalculatorView />}
            {activeSection === 'subjects' && <SubjectsView />}
            {activeSection === 'analytics' && (
              <Suspense
                fallback={
                  <div className="py-16 text-center text-sm text-[var(--text-muted)]">
                    Loading analytics charts...
                  </div>
                }
              >
                <AnalyticsView />
              </Suspense>
            )}
            {activeSection === 'settings' && <SettingsView />}
            {activeSection === 'profile' && <ProfileView />}
          </>
        )}
      </main>

      <MobileNav />
      <QuickCalculatorModal />
      <ToastBanner />
      <PrintableReport />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}

export default App;
