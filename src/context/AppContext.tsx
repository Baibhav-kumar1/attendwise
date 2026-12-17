import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_TARGETS,
  aggregateSubjects,
  calculateAttendancePercentage,
} from '../lib/attendance';
import {
  checkApiHealth,
  deleteAccount as apiDeleteAccount,
  exportAccountData as apiExportAccountData,
  fetchSession,
  getStoredToken,
  loginUser,
  registerUser,
  saveCloudState,
  setStoredToken,
} from '../lib/api';
import { SAMPLE_HISTORY, SAMPLE_SUBJECTS } from '../lib/sampleData';
import type {
  AppSettings,
  AttendanceSnapshot,
  NavSection,
  PersistedAppState,
  SubjectRecord,
  ThemeMode,
  UserProfile,
} from '../types/attendance';

const GUEST_STORAGE_KEY = 'attendwise_guest_state_v1';
const THEME_STORAGE_KEY = 'attendwise_theme_v1';

export interface ToastMessage {
  id: string;
  title: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

function buildDefaultState(theme: ThemeMode): PersistedAppState {
  return {
    calculatorTotal: 75,
    calculatorAttended: 70,
    calculatorCustomTarget: 75,
    subjects: [],
    history: [],
    settings: {
      targets: [...DEFAULT_TARGETS],
      primaryTarget: 75,
      theme,
      studentName: '',
      institution: '',
      semester: '',
    },
    isSampleMode: false,
  };
}

function loadGuestState(): PersistedAppState {
  const fallbackTheme = getInitialTheme();
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return buildDefaultState(fallbackTheme);
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    const defaults = buildDefaultState(fallbackTheme);
    return {
      calculatorTotal:
        typeof parsed.calculatorTotal === 'number' ? parsed.calculatorTotal : defaults.calculatorTotal,
      calculatorAttended:
        typeof parsed.calculatorAttended === 'number'
          ? parsed.calculatorAttended
          : defaults.calculatorAttended,
      calculatorCustomTarget:
        typeof parsed.calculatorCustomTarget === 'number'
          ? parsed.calculatorCustomTarget
          : defaults.calculatorCustomTarget,
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
        targets:
          Array.isArray(parsed.settings?.targets) && parsed.settings.targets.length > 0
            ? parsed.settings.targets
            : [...DEFAULT_TARGETS],
      },
      isSampleMode: Boolean(parsed.isSampleMode),
    };
  } catch {
    return buildDefaultState(fallbackTheme);
  }
}

interface AppContextValue {
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  quickCalcOpen: boolean;
  setQuickCalcOpen: (open: boolean) => void;
  state: PersistedAppState;
  canUndo: boolean;
  undoLastChange: () => void;
  updateCalculator: (total: number, attended: number, customTarget?: number) => void;
  syncCalculatorFromSubjects: () => void;
  addSubject: (subject: Omit<SubjectRecord, 'id' | 'updatedAt'>) => void;
  updateSubject: (id: string, patch: Partial<Omit<SubjectRecord, 'id'>>) => void;
  deleteSubject: (id: string) => void;
  recordSnapshot: (label?: string) => void;
  clearHistory: () => void;
  addTarget: (value: number) => boolean;
  removeTarget: (value: number) => void;
  resetTargets: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleTheme: () => void;
  enableSampleMode: () => void;
  resetAllData: () => void;
  user: UserProfile | null;
  authLoading: boolean;
  apiAvailable: boolean;
  syncStatus: 'local' | 'saving' | 'synced' | 'error';
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    institution?: string;
    semester?: string;
  }) => Promise<void>;
  logout: () => void;
  deleteUserAccount: () => Promise<void>;
  exportUserDataJson: () => Promise<void>;
  toast: ToastMessage | null;
  showToast: (title: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [quickCalcOpen, setQuickCalcOpen] = useState(false);
  const [state, setState] = useState<PersistedAppState>(() => loadGuestState());
  const [undoStack, setUndoStack] = useState<PersistedAppState[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(Boolean(getStoredToken()));
  const [apiAvailable, setApiAvailable] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'saving' | 'synced' | 'error'>('local');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);

  const showToast = useCallback((title: string, tone: ToastMessage['tone'] = 'info') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: String(Date.now()), title, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, state.settings.theme);
    } catch {
      // ignore
    }
  }, [state.settings.theme]);

  // Check API health & restore authenticated session if token exists
  useEffect(() => {
    let active = true;
    (async () => {
      const healthy = await checkApiHealth();
      if (!active) return;
      setApiAvailable(healthy);

      const token = getStoredToken();
      if (healthy && token) {
        try {
          const session = await fetchSession();
          if (!active) return;
          setUser(session.user);
          if (session.data) {
            setState(session.data);
          } else {
            setState((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                studentName: session.user.name,
                institution: session.user.institution ?? '',
                semester: session.user.semester ?? '',
              },
            }));
          }
          setSyncStatus('synced');
        } catch {
          setStoredToken(null);
          setUser(null);
          setSyncStatus('local');
        }
      }
      if (active) setAuthLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist guest data locally OR cloud-sync authenticated account data
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(state));
        setSyncStatus('local');
      } catch {
        // ignore
      }
      return;
    }

    if (!apiAvailable) return;
    setSyncStatus('saving');
    if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    cloudSyncTimerRef.current = window.setTimeout(async () => {
      try {
        await saveCloudState(state);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
      }
    }, 350);

    return () => {
      if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    };
  }, [state, user, apiAvailable]);

  const commitState = useCallback(
    (updater: (prev: PersistedAppState) => PersistedAppState, recordUndo = true) => {
      setState((prev) => {
        const next = updater(prev);
        if (recordUndo) {
          setUndoStack((stack) => [...stack.slice(-14), prev]);
        }
        return next;
      });
    },
    []
  );

  const undoLastChange = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setState(previous);
      showToast('Reverted your last change.', 'info');
      return stack.slice(0, -1);
    });
  }, [showToast]);

  const updateCalculator = useCallback(
    (total: number, attended: number, customTarget?: number) => {
      commitState(
        (prev) => ({
          ...prev,
          calculatorTotal: total,
          calculatorAttended: attended,
          calculatorCustomTarget: customTarget ?? prev.calculatorCustomTarget,
        }),
        false
      );
    },
    [commitState]
  );

  const syncCalculatorFromSubjects = useCallback(() => {
    if (state.subjects.length === 0) {
      showToast('Add at least one subject first to sync overall totals.', 'warning');
      return;
    }
    const agg = aggregateSubjects(state.subjects, state.settings.primaryTarget);
    commitState((prev) => ({
      ...prev,
      calculatorTotal: agg.totalClasses,
      calculatorAttended: agg.attendedClasses,
    }));
    showToast('Calculator synced with combined subject totals.', 'success');
  }, [commitState, showToast, state.settings.primaryTarget, state.subjects]);

  const addSubject = useCallback(
    (input: Omit<SubjectRecord, 'id' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const newSubj: SubjectRecord = {
        ...input,
        id: `subj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        updatedAt: now,
      };
      commitState((prev) => {
        const nextSubjects = [...prev.subjects, newSubj];
        const agg = aggregateSubjects(nextSubjects, prev.settings.primaryTarget);
        const snap: AttendanceSnapshot = {
          id: `snap-${Date.now()}`,
          recordedAt: now,
          label: new Date(now).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          totalClasses: agg.totalClasses,
          attendedClasses: agg.attendedClasses,
          percentage: agg.overallPercentage,
          subjectId: newSubj.id,
          subjectName: newSubj.name,
        };
        return {
          ...prev,
          subjects: nextSubjects,
          history: [...prev.history, snap],
        };
      });
      showToast(`Added "${input.name}" to your subjects.`, 'success');
    },
    [commitState, showToast]
  );

  const updateSubject = useCallback(
    (id: string, patch: Partial<Omit<SubjectRecord, 'id'>>) => {
      const now = new Date().toISOString();
      commitState((prev) => {
        const nextSubjects = prev.subjects.map((s) =>
          s.id === id ? { ...s, ...patch, updatedAt: now } : s
        );
        const targetSubj = nextSubjects.find((s) => s.id === id);
        const agg = aggregateSubjects(nextSubjects, prev.settings.primaryTarget);
        const snap: AttendanceSnapshot = {
          id: `snap-${Date.now()}`,
          recordedAt: now,
          label: new Date(now).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
          totalClasses: agg.totalClasses,
          attendedClasses: agg.attendedClasses,
          percentage: agg.overallPercentage,
          subjectId: id,
          subjectName: targetSubj?.name,
        };
        return {
          ...prev,
          subjects: nextSubjects,
          history: [...prev.history, snap],
        };
      });
      showToast('Subject updated.', 'success');
    },
    [commitState, showToast]
  );

  const deleteSubject = useCallback(
    (id: string) => {
      const existing = state.subjects.find((s) => s.id === id);
      commitState((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
      }));
      showToast(`Removed "${existing?.name ?? 'subject'}".`, 'info');
    },
    [commitState, showToast, state.subjects]
  );

  const recordSnapshot = useCallback(
    (label?: string) => {
      const now = new Date().toISOString();
      const useSubjects = state.subjects.length > 0;
      const agg = aggregateSubjects(state.subjects, state.settings.primaryTarget);
      const total = useSubjects ? agg.totalClasses : state.calculatorTotal;
      const attended = useSubjects ? agg.attendedClasses : state.calculatorAttended;
      const pct = calculateAttendancePercentage(attended, total);

      commitState((prev) => ({
        ...prev,
        history: [
          ...prev.history,
          {
            id: `snap-${Date.now()}`,
            recordedAt: now,
            label:
              label ||
              new Date(now).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }),
            totalClasses: total,
            attendedClasses: attended,
            percentage: pct,
          },
        ],
      }));
      showToast('Attendance snapshot saved to trend history.', 'success');
    },
    [commitState, showToast, state.calculatorAttended, state.calculatorTotal, state.settings.primaryTarget, state.subjects]
  );

  const clearHistory = useCallback(() => {
    commitState((prev) => ({ ...prev, history: [] }));
    showToast('Trend history cleared.', 'info');
  }, [commitState, showToast]);

  const addTarget = useCallback(
    (value: number): boolean => {
      const rounded = Math.round(value * 100) / 100;
      if (!Number.isFinite(rounded) || rounded <= 0 || rounded > 100) {
        showToast('Target must be between 0.1% and 100%.', 'warning');
        return false;
      }
      if (state.settings.targets.includes(rounded)) {
        showToast(`${rounded}% is already in your targets.`, 'info');
        return false;
      }
      commitState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          targets: [...prev.settings.targets, rounded].sort((a, b) => b - a),
        },
      }));
      showToast(`Added ${rounded}% target.`, 'success');
      return true;
    },
    [commitState, showToast, state.settings.targets]
  );

  const removeTarget = useCallback(
    (value: number) => {
      if (state.settings.targets.length <= 1) {
        showToast('Keep at least one target percentage.', 'warning');
        return;
      }
      commitState((prev) => {
        const nextTargets = prev.settings.targets.filter((t) => t !== value);
        const nextPrimary =
          prev.settings.primaryTarget === value ? nextTargets[0] : prev.settings.primaryTarget;
        return {
          ...prev,
          settings: {
            ...prev.settings,
            targets: nextTargets,
            primaryTarget: nextPrimary,
          },
        };
      });
      showToast(`Removed ${value}% target.`, 'info');
    },
    [commitState, showToast, state.settings.targets.length]
  );

  const resetTargets = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        targets: [...DEFAULT_TARGETS],
        primaryTarget: 75,
      },
    }));
    showToast('Restored default targets (91%, 86%, 81%, 75%, 60%).', 'success');
  }, [commitState, showToast]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      commitState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [commitState]
  );

  const toggleTheme = useCallback(() => {
    commitState(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
        },
      }),
      false
    );
  }, [commitState]);

  const enableSampleMode = useCallback(() => {
    const agg = aggregateSubjects(SAMPLE_SUBJECTS, state.settings.primaryTarget);
    commitState((prev) => ({
      ...prev,
      calculatorTotal: agg.totalClasses,
      calculatorAttended: agg.attendedClasses,
      subjects: SAMPLE_SUBJECTS,
      history: SAMPLE_HISTORY,
      isSampleMode: true,
    }));
    showToast('Sample Data Mode enabled with 6 demo subjects.', 'info');
  }, [commitState, showToast, state.settings.primaryTarget]);

  const resetAllData = useCallback(() => {
    commitState((prev) => ({
      ...buildDefaultState(prev.settings.theme),
      settings: {
        ...buildDefaultState(prev.settings.theme).settings,
        studentName: user?.name ?? '',
        institution: user?.institution ?? '',
        semester: user?.semester ?? '',
      },
    }));
    showToast('All attendance records reset.', 'info');
  }, [commitState, showToast, user]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginUser({ email, password });
      setStoredToken(res.token);
      setUser(res.user);
      if (res.data) {
        setState(res.data);
      } else {
        setState((prev) => ({
          ...buildDefaultState(prev.settings.theme),
          settings: {
            ...buildDefaultState(prev.settings.theme).settings,
            studentName: res.user.name,
            institution: res.user.institution ?? '',
            semester: res.user.semester ?? '',
          },
        }));
      }
      setUndoStack([]);
      setSyncStatus('synced');
      showToast(`Welcome back, ${res.user.name}!`, 'success');
    },
    [showToast]
  );

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      institution?: string;
      semester?: string;
    }) => {
      const res = await registerUser(input);
      setStoredToken(res.token);
      setUser(res.user);
      const freshState: PersistedAppState = {
        ...state,
        settings: {
          ...state.settings,
          studentName: res.user.name,
          institution: res.user.institution ?? state.settings.institution,
          semester: res.user.semester ?? state.settings.semester,
        },
      };
      setState(freshState);
      await saveCloudState(freshState).catch(() => undefined);
      setUndoStack([]);
      setSyncStatus('synced');
      showToast(`Account created for ${res.user.name}. Cloud sync active.`, 'success');
    },
    [showToast, state]
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setUndoStack([]);
    setState(loadGuestState());
    setSyncStatus('local');
    showToast('Signed out. Switched back to Guest mode.', 'info');
  }, [showToast]);

  const deleteUserAccount = useCallback(async () => {
    await apiDeleteAccount();
    setStoredToken(null);
    setUser(null);
    setUndoStack([]);
    localStorage.removeItem(GUEST_STORAGE_KEY);
    setState(buildDefaultState(state.settings.theme));
    setSyncStatus('local');
    showToast('Your account and cloud records were permanently deleted.', 'info');
  }, [showToast, state.settings.theme]);

  const exportUserDataJson = useCallback(async () => {
    const payload = user
      ? await apiExportAccountData()
      : {
          exportedAt: new Date().toISOString(),
          mode: 'guest',
          attendanceData: state,
        };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendwise-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported your AttendWise JSON data.', 'success');
  }, [showToast, state, user]);

  const value = useMemo<AppContextValue>(
    () => ({
      activeSection,
      setActiveSection,
      quickCalcOpen,
      setQuickCalcOpen,
      state,
      canUndo: undoStack.length > 0,
      undoLastChange,
      updateCalculator,
      syncCalculatorFromSubjects,
      addSubject,
      updateSubject,
      deleteSubject,
      recordSnapshot,
      clearHistory,
      addTarget,
      removeTarget,
      resetTargets,
      updateSettings,
      toggleTheme,
      enableSampleMode,
      resetAllData,
      user,
      authLoading,
      apiAvailable,
      syncStatus,
      login,
      register,
      logout,
      deleteUserAccount,
      exportUserDataJson,
      toast,
      showToast,
      dismissToast,
    }),
    [
      activeSection,
      quickCalcOpen,
      state,
      undoStack.length,
      undoLastChange,
      updateCalculator,
      syncCalculatorFromSubjects,
      addSubject,
      updateSubject,
      deleteSubject,
      recordSnapshot,
      clearHistory,
      addTarget,
      removeTarget,
      resetTargets,
      updateSettings,
      toggleTheme,
      enableSampleMode,
      resetAllData,
      user,
      authLoading,
      apiAvailable,
      syncStatus,
      login,
      register,
      logout,
      deleteUserAccount,
      exportUserDataJson,
      toast,
      showToast,
      dismissToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
