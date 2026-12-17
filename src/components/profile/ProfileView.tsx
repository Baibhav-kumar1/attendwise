import React, { useState } from 'react';
import {
  Cloud,
  Download,
  KeyRound,
  LogOut,
  Shield,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { requestPasswordRecovery, resetPassword } from '../../lib/api';
import { Badge, Button, Card, CardDescription, CardHeader, CardTitle, Input } from '../ui/Primitives';

type AuthTab = 'login' | 'register' | 'recover';

export const ProfileView: React.FC = () => {
  const {
    state,
    updateSettings,
    user,
    apiAvailable,
    syncStatus,
    login,
    register,
    logout,
    deleteUserAccount,
    exportUserDataJson,
    showToast,
  } = useApp();

  const [studentName, setStudentName] = useState(state.settings.studentName);
  const [institution, setInstitution] = useState(state.settings.institution);
  const [semester, setSemester] = useState(state.settings.semester);

  const [authTab, setAuthTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<'request' | 'reset'>('request');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSaveStudentDetails = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      studentName: studentName.trim(),
      institution: institution.trim(),
      semester: semester.trim(),
    });
    showToast('Student profile details saved for reports and dashboard.', 'success');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      await login(email, password);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      await register({
        name: regName,
        email,
        password,
        institution: institution.trim(),
        semester: semester.trim(),
      });
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRequestRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await requestPasswordRecovery(email);
      if (res.recoveryCode) {
        setIssuedRecoveryCode(res.recoveryCode);
      }
      setRecoveryStep('reset');
      showToast(res.message, 'info');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Recovery request failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await resetPassword({ email, recoveryCode, newPassword });
      showToast(res.message, 'success');
      setAuthTab('login');
      setRecoveryStep('request');
      setIssuedRecoveryCode(null);
      setRecoveryCode('');
      setNewPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Profile & Account
        </h1>
      </div>

      {/* Student Report Details */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Academic Details (Optional)</CardTitle>
            <CardDescription>
              Displayed on your printable and PDF attendance reports
            </CardDescription>
          </div>
          <Badge tone={user ? 'success' : 'neutral'}>
            {user ? `Cloud Synced (${syncStatus})` : 'Guest Mode (Local Storage)'}
          </Badge>
        </CardHeader>

        <form onSubmit={handleSaveStudentDetails} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Student Name"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
            />
            <Input
              label="Institution"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g. School of Technology"
            />
            <Input
              label="Semester / Term"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="e.g. Semester 4"
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm">
              Save Details
            </Button>
          </div>
        </form>
      </Card>

      {/* Account Management */}
      {user ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-soft-text)] flex items-center justify-center">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <CardTitle>{user.name}</CardTitle>
                <CardDescription>{user.email}</CardDescription>
              </div>
            </div>
            <Badge tone="success">
              <Cloud className="w-3.5 h-3.5" />
              {syncStatus === 'saving' ? 'Syncing...' : 'Private Cloud Sync'}
            </Badge>
          </CardHeader>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4 mb-5 text-xs text-[var(--text-secondary)] flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
            <span>
              Your attendance records are strictly isolated to your authenticated user ID and are never shared publicly.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={() => exportUserDataJson()}>
                <Download className="w-4 h-4" />
                <span>Export My Data</span>
              </Button>
              <Button variant="secondary" onClick={logout}>
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </Button>
            </div>

            {!confirmDelete ? (
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="w-4 h-4" />
                <span>Delete Account</span>
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="danger"
                  onClick={async () => {
                    await deleteUserAccount();
                    setConfirmDelete(false);
                  }}
                >
                  Confirm Permanent Deletion
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Optional Student Account</CardTitle>
              <CardDescription>
                {apiAvailable
                  ? 'Sign in or register to sync subjects and attendance history across sessions.'
                  : 'Guest mode is active and saves automatically in your browser. Start the AttendWise API server (`npm run server`) to enable cloud accounts.'}
              </CardDescription>
            </div>
            <Badge tone={apiAvailable ? 'accent' : 'neutral'}>
              {apiAvailable ? 'Server Connected' : 'Offline / Local Mode'}
            </Badge>
          </CardHeader>

          <div className="flex flex-wrap gap-2 mb-5 border-b border-[var(--border-subtle)] pb-3">
            <Button
              variant={authTab === 'login' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => {
                setAuthTab('login');
                setAuthError(null);
              }}
            >
              Sign In
            </Button>
            <Button
              variant={authTab === 'register' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => {
                setAuthTab('register');
                setAuthError(null);
              }}
            >
              Create Account
            </Button>
            <Button
              variant={authTab === 'recover' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => {
                setAuthTab('recover');
                setAuthError(null);
              }}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Password Recovery</span>
            </Button>
          </div>

          {authError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger)]"
            >
              {authError}
            </div>
          )}

          {authTab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4 max-w-md">
              <Input
                label="Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
              />
              <Input
                label="Password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
              />
              <Button type="submit" variant="primary" disabled={!apiAvailable || authBusy}>
                {authBusy ? 'Signing In...' : 'Sign In'}
              </Button>
            </form>
          )}

          {authTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4 max-w-md">
              <Input
                label="Full Name"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Your full name"
              />
              <Input
                label="Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
              />
              <Input
                label="Password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
              <Button type="submit" variant="primary" disabled={!apiAvailable || authBusy}>
                {authBusy ? 'Creating Account...' : 'Create Student Account'}
              </Button>
            </form>
          )}

          {authTab === 'recover' && (
            <div className="space-y-4 max-w-md">
              {recoveryStep === 'request' ? (
                <form onSubmit={handleRequestRecovery} className="space-y-4">
                  <Input
                    label="Account Email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@university.edu"
                  />
                  <Button type="submit" variant="primary" disabled={!apiAvailable || authBusy}>
                    Generate Recovery Code
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  {issuedRecoveryCode && (
                    <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success)]">
                      Local dev recovery code: <strong className="font-mono-num">{issuedRecoveryCode}</strong>
                    </div>
                  )}
                  <Input
                    label="6-Digit Recovery Code"
                    required
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="123456"
                  />
                  <Input
                    label="New Password"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                  />
                  <div className="flex gap-2">
                    <Button type="submit" variant="primary" disabled={!apiAvailable || authBusy}>
                      Reset Password
                    </Button>
                    <Button variant="ghost" onClick={() => setRecoveryStep('request')}>
                      Back
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
