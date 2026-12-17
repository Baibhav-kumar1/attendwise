export type AttendanceStatus =
  | 'Excellent'
  | 'Good'
  | 'Needs Attention'
  | 'Critical'
  | 'No Classes';

export type ThemeMode = 'light' | 'dark';

export type NavSection =
  | 'dashboard'
  | 'calculator'
  | 'subjects'
  | 'analytics'
  | 'settings'
  | 'profile';

export interface TargetAnalysis {
  target: number;
  currentPercentage: number;
  achieved: boolean;
  achievable: boolean;
  additionalRequired: number | null;
  projectedPercentage: number | null;
  missableClasses: number | null;
  statusMessage: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: {
    total?: string;
    attended?: string;
    target?: string;
  };
}

export interface ScenarioInput {
  currentTotal: number;
  currentAttended: number;
  upcomingClasses: number;
  plannedAttend: number;
  plannedMiss: number;
  target: number;
}

export interface ScenarioResult {
  label: string;
  description: string;
  upcomingTotal: number;
  attendCount: number;
  missCount: number;
  projectedTotal: number;
  projectedAttended: number;
  projectedPercentage: number;
  deltaPercentage: number;
  meetsTarget: boolean;
}

export interface SubjectRecord {
  id: string;
  name: string;
  code?: string;
  totalClasses: number;
  attendedClasses: number;
  targetPercentage: number;
  updatedAt: string;
}

export interface AttendanceSnapshot {
  id: string;
  recordedAt: string;
  label: string;
  totalClasses: number;
  attendedClasses: number;
  percentage: number;
  subjectId?: string;
  subjectName?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  institution?: string;
  semester?: string;
  createdAt: string;
}

export interface AppSettings {
  targets: number[];
  primaryTarget: number;
  theme: ThemeMode;
  studentName: string;
  institution: string;
  semester: string;
}

export interface PersistedAppState {
  calculatorTotal: number;
  calculatorAttended: number;
  calculatorCustomTarget: number;
  subjects: SubjectRecord[];
  history: AttendanceSnapshot[];
  settings: AppSettings;
  isSampleMode: boolean;
}
