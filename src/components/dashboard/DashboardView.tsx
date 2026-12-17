import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  aggregateSubjects,
  analyzeAllTargets,
  analyzeTarget,
  calculateAttendancePercentage,
  calculateMissedClasses,
  getAttendanceStatus,
  roundTo,
} from '../../lib/attendance';
import { buildShareableSummary, exportAttendancePdf } from '../../lib/exportReport';
import {
  AnimatedNumber,
  AttendanceRing,
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  ProgressBar,
  statusToTone,
} from '../ui/Primitives';

export const DashboardView: React.FC = () => {
  const {
    state,
    setActiveSection,
    enableSampleMode,
    updateCalculator,
    updateSubject,
    updateSettings,
    showToast,
  } = useApp();
  const hasSubjects = state.subjects.length > 0;

  const aggregated = aggregateSubjects(state.subjects, state.settings.primaryTarget);
  const totalClasses = hasSubjects ? aggregated.totalClasses : state.calculatorTotal;
  const attendedClasses = hasSubjects ? aggregated.attendedClasses : state.calculatorAttended;
  const missedClasses = calculateMissedClasses(attendedClasses, totalClasses);
  const overallPct = calculateAttendancePercentage(attendedClasses, totalClasses);
  const status = getAttendanceStatus(attendedClasses, totalClasses, state.settings.primaryTarget);
  const statusTone = statusToTone(status);

  const targetAnalyses = analyzeAllTargets(attendedClasses, totalClasses, state.settings.targets);
  const primaryAnalysis =
    targetAnalyses.find((t) => t.target === state.settings.primaryTarget) ??
    analyzeTarget(attendedClasses, totalClasses, state.settings.primaryTarget);

  const nextAttendPct = calculateAttendancePercentage(attendedClasses + 1, totalClasses + 1);
  const nextMissPct = calculateAttendancePercentage(attendedClasses, totalClasses + 1);
  const nextAttendDelta = roundTo(nextAttendPct - overallPct, 2);
  const nextMissDelta = roundTo(nextMissPct - overallPct, 2);

  const handleQuickLog = (present: boolean) => {
    if (hasSubjects) {
      setActiveSection('subjects');
      return;
    }
    updateCalculator(totalClasses + 1, attendedClasses + (present ? 1 : 0));
  };

  const handleAdjustTotal = (delta: number) => {
    if (hasSubjects) return;
    const nextTotal = Math.max(0, totalClasses + delta);
    const nextAttended = Math.min(attendedClasses, nextTotal);
    updateCalculator(nextTotal, nextAttended);
  };

  const handleAdjustAttended = (delta: number) => {
    if (hasSubjects) return;
    const nextAttended = Math.max(0, Math.min(totalClasses, attendedClasses + delta));
    updateCalculator(totalClasses, nextAttended);
  };

  const handleExportPdf = async () => {
    await exportAttendancePdf({
      studentName: state.settings.studentName || undefined,
      institution: state.settings.institution || undefined,
      semester: state.settings.semester || undefined,
      totalClasses,
      attendedClasses,
      primaryTarget: state.settings.primaryTarget,
      targetAnalyses,
      subjects: state.subjects,
    });
    showToast('Downloaded PDF attendance report.', 'success');
  };

  const handleShare = async () => {
    const text = buildShareableSummary({
      studentName: state.settings.studentName || undefined,
      totalClasses,
      attendedClasses,
      primaryTarget: state.settings.primaryTarget,
      targetAnalyses,
      subjects: state.subjects,
    });
    try {
      if (navigator.share) {
        await navigator.share({ title: 'AttendWise Attendance Summary', text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        showToast('Summary copied to clipboard.', 'success');
      }
    } catch {
      // ignore cancelled share
    }
  };

  const greetingName = state.settings.studentName
    ? `, ${state.settings.studentName.split(' ')[0]}`
    : '';

  const headlineAction =
    totalClasses === 0
      ? 'Log your first class'
      : primaryAnalysis.achieved
        ? `Safe to skip ${primaryAnalysis.missableClasses ?? 0}`
        : primaryAnalysis.additionalRequired !== null
          ? `Attend next ${primaryAnalysis.additionalRequired}`
          : 'Maximize streak';

  return (
    <div className="space-y-6">
      {/* Compact Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Attendance Overview{greetingName}
          </h1>
          <Badge tone={statusTone}>{status}</Badge>
          {hasSubjects && <Badge tone="neutral">{state.subjects.length} subjects</Badge>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleShare} aria-label="Share summary">
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">Share</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => window.print()} aria-label="Print report">
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">Print</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportPdf}>
            <Download className="w-4 h-4" />
            <span>PDF</span>
          </Button>
          <Button variant="primary" size="sm" onClick={() => setActiveSection('calculator')}>
            <Calculator className="w-4 h-4" />
            <span>Calculate</span>
          </Button>
        </div>
      </div>

      {/* Interactive Hero Card */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Radial Ring + Live Next-Class Impact */}
          <div className="lg:col-span-5 flex flex-col sm:flex-row items-center sm:items-start lg:items-center gap-5">
            <AttendanceRing
              value={overallPct}
              target={state.settings.primaryTarget}
              tone={statusTone}
              size={148}
              strokeWidth={11}
              label={`${overallPct.toFixed(1)}%`}
              sublabel={`Goal ${state.settings.primaryTarget}%`}
            />

            <div className="min-w-0 space-y-2.5 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {primaryAnalysis.achieved ? (
                  <ShieldCheck className="w-4 h-4 text-[var(--status-success)]" />
                ) : (
                  <TrendingUp className="w-4 h-4 text-[var(--accent-primary)]" />
                )}
                <span>{primaryAnalysis.achieved ? 'On Track' : 'Action Plan'}</span>
              </div>

              <p className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {headlineAction}
              </p>

              {/* Interactive Next-Class Decision Chips */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => handleQuickLog(true)}
                  title={hasSubjects ? 'Go to subjects to mark present' : 'Log +1 attended class'}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-xs font-medium text-[var(--status-success)] hover:opacity-90 transition-all cursor-pointer active:scale-95"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Attend 1</span>
                  <span className="font-mono-num opacity-85">
                    {nextAttendDelta >= 0 ? '+' : ''}
                    {nextAttendDelta.toFixed(1)}%
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLog(false)}
                  title={hasSubjects ? 'Go to subjects to mark missed' : 'Log +1 missed class'}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-xs font-medium text-[var(--status-danger)] hover:opacity-90 transition-all cursor-pointer active:scale-95"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Miss 1</span>
                  <span className="font-mono-num opacity-85">{nextMissDelta.toFixed(1)}%</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: 4 Clean Interactive Stat Tiles */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Conducted
                </span>
                {!hasSubjects && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleAdjustTotal(-1)}
                      aria-label="Decrease conducted classes"
                      className="w-5 h-5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustTotal(1)}
                      aria-label="Increase conducted classes"
                      className="w-5 h-5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
              <div className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
                <AnimatedNumber value={totalClasses} />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Attended
                </span>
                {!hasSubjects && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleAdjustAttended(-1)}
                      aria-label="Decrease attended classes"
                      className="w-5 h-5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustAttended(1)}
                      aria-label="Increase attended classes"
                      className="w-5 h-5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
              <div className="mt-2 text-2xl font-bold text-[var(--status-success)]">
                <AnimatedNumber value={attendedClasses} />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-3.5 flex flex-col justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Missed
              </span>
              <div className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
                <AnimatedNumber value={missedClasses} />
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-3.5 flex flex-col justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Status
              </span>
              <div className="mt-2">
                <Badge tone={statusTone} className="text-xs px-2.5 py-1">
                  {status}
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Clickable Target Milestones Strip */}
      <Card>
        <CardHeader className="mb-3">
          <div className="flex items-center gap-2">
            <CardTitle>Target Readiness</CardTitle>
            <span className="text-xs text-[var(--text-muted)]">
              ({targetAnalyses.filter((t) => t.achieved).length}/{targetAnalyses.length} met • tap any to focus)
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setActiveSection('settings')}>
            Edit Targets
          </Button>
        </CardHeader>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {targetAnalyses.map((item) => {
            const isGoal = item.target === state.settings.primaryTarget;
            return (
              <button
                key={item.target}
                type="button"
                title={item.statusMessage}
                onClick={() => {
                  updateSettings({ primaryTarget: item.target });
                  showToast(`Focus goal switched to ${item.target}%.`, 'info');
                }}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  isGoal ? 'ring-2 ring-[var(--accent-primary)]/40' : ''
                } ${
                  item.achieved
                    ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)]/50 hover:border-[var(--status-success)] animate-celebrate'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/35 hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-2.5">
                  <span className="font-mono-num text-base font-bold text-[var(--text-primary)]">
                    {item.target}% Target
                  </span>
                  {isGoal && <Badge tone="accent">Goal</Badge>}
                </div>

                <ProgressBar
                  value={overallPct}
                  target={item.target}
                  height="sm"
                  tone={
                    item.achieved
                      ? 'success'
                      : overallPct >= item.target - 10
                        ? 'warning'
                        : 'danger'
                  }
                  ariaLabel={`${item.target}% target progress`}
                />

                <div className="mt-2.5 flex items-center justify-between text-xs">
                  {item.achieved ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--status-success)]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Skip {item.missableClasses ?? '∞'}
                    </span>
                  ) : !item.achievable ? (
                    <span className="font-medium text-[var(--status-danger)]">Unreachable</span>
                  ) : (
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      +{item.additionalRequired} needed
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Actionable Subject Pulse */}
      <Card>
        <CardHeader className="mb-3">
          <div className="flex items-center gap-2">
            <CardTitle>Subject Pulse</CardTitle>
            {hasSubjects && (
              <span className="text-xs text-[var(--text-muted)]">
                {state.subjects.length} tracked
              </span>
            )}
          </div>
          {hasSubjects && (
            <Button variant="ghost" size="sm" onClick={() => setActiveSection('subjects')}>
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          )}
        </CardHeader>

        {!hasSubjects ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6" />}
            title="Track subjects independently"
            description="Add your courses or preview with 6 demo subjects."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button variant="primary" size="sm" onClick={() => setActiveSection('subjects')}>
                  Add Subject
                </Button>
                <Button variant="outline" size="sm" onClick={enableSampleMode}>
                  <Sparkles className="w-3.5 h-3.5" />
                  Try Sample Data
                </Button>
              </div>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {state.subjects.slice(0, 6).map((subj) => {
              const pct = calculateAttendancePercentage(subj.attendedClasses, subj.totalClasses);
              const subjStatus = getAttendanceStatus(
                subj.attendedClasses,
                subj.totalClasses,
                subj.targetPercentage
              );
              const analysis = analyzeTarget(
                subj.attendedClasses,
                subj.totalClasses,
                subj.targetPercentage
              );
              return (
                <div
                  key={subj.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--border-strong)] transition-colors flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {subj.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
                        {subj.attendedClasses}/{subj.totalClasses} • {subj.targetPercentage}% goal
                      </p>
                    </div>
                    <span className="font-mono-num text-lg font-bold text-[var(--text-primary)] shrink-0">
                      {pct.toFixed(1)}%
                    </span>
                  </div>

                  <ProgressBar
                    value={pct}
                    target={subj.targetPercentage}
                    tone={statusToTone(subjStatus)}
                    height="sm"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge tone={statusToTone(subjStatus)}>{subjStatus}</Badge>
                      <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                        {analysis.achieved
                          ? `Skip ${analysis.missableClasses ?? 0}`
                          : analysis.additionalRequired !== null
                            ? `+${analysis.additionalRequired}`
                            : 'Streak'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateSubject(subj.id, {
                            totalClasses: subj.totalClasses + 1,
                            attendedClasses: subj.attendedClasses + 1,
                          })
                        }
                        title={`Mark +1 attended for ${subj.name}`}
                        aria-label={`Mark present for ${subj.name}`}
                        className="w-7 h-7 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)] flex items-center justify-center hover:opacity-85 cursor-pointer active:scale-95"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSubject(subj.id, {
                            totalClasses: subj.totalClasses + 1,
                          })
                        }
                        title={`Mark +1 missed for ${subj.name}`}
                        aria-label={`Mark missed for ${subj.name}`}
                        className="w-7 h-7 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)] flex items-center justify-center hover:opacity-85 cursor-pointer active:scale-95"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
