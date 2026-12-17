import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  analyzeAllTargets,
  analyzeTarget,
  calculateAttendancePercentage,
  calculateMissedClasses,
  getAttendanceStatus,
  validateAttendanceInputs,
} from '../../lib/attendance';
import {
  AttendanceRing,
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  InfoTooltip,
  Input,
  ProgressBar,
  statusToTone,
} from '../ui/Primitives';
import { ScenarioSimulator } from './ScenarioSimulator';

export const CalculatorView: React.FC = () => {
  const {
    state,
    updateCalculator,
    syncCalculatorFromSubjects,
    recordSnapshot,
    setActiveSection,
  } = useApp();

  const [totalStr, setTotalStr] = useState(String(state.calculatorTotal));
  const [attendedStr, setAttendedStr] = useState(String(state.calculatorAttended));
  const [customTargetStr, setCustomTargetStr] = useState(String(state.calculatorCustomTarget));

  const parsedTotal = totalStr.trim() === '' ? NaN : Number(totalStr);
  const parsedAttended = attendedStr.trim() === '' ? NaN : Number(attendedStr);
  const parsedCustomTarget =
    customTargetStr.trim() === '' ? undefined : Number(customTargetStr);

  const validation = useMemo(
    () => validateAttendanceInputs(parsedTotal, parsedAttended, parsedCustomTarget),
    [parsedTotal, parsedAttended, parsedCustomTarget]
  );

  const safeTotal = validation.valid ? parsedTotal : state.calculatorTotal;
  const safeAttended = validation.valid ? parsedAttended : state.calculatorAttended;
  const safeCustomTarget =
    validation.valid && parsedCustomTarget !== undefined
      ? parsedCustomTarget
      : state.settings.primaryTarget;

  const currentPct = calculateAttendancePercentage(safeAttended, safeTotal);
  const missedClasses = calculateMissedClasses(safeAttended, safeTotal);
  const status = getAttendanceStatus(safeAttended, safeTotal, safeCustomTarget);
  const statusTone = statusToTone(status);

  const handleTotalChange = (val: string) => {
    setTotalStr(val);
    const numT = Number(val);
    const numA = Number(attendedStr);
    const numC = customTargetStr.trim() === '' ? undefined : Number(customTargetStr);
    if (val.trim() !== '' && attendedStr.trim() !== '' && validateAttendanceInputs(numT, numA, numC).valid) {
      updateCalculator(numT, numA, numC);
    }
  };

  const handleAttendedChange = (val: string) => {
    setAttendedStr(val);
    const numT = Number(totalStr);
    const numA = Number(val);
    const numC = customTargetStr.trim() === '' ? undefined : Number(customTargetStr);
    if (totalStr.trim() !== '' && val.trim() !== '' && validateAttendanceInputs(numT, numA, numC).valid) {
      updateCalculator(numT, numA, numC);
    }
  };

  const handleCustomTargetChange = (val: string) => {
    setCustomTargetStr(val);
    const numT = Number(totalStr);
    const numA = Number(attendedStr);
    const numC = val.trim() === '' ? undefined : Number(val);
    if (totalStr.trim() !== '' && attendedStr.trim() !== '' && validateAttendanceInputs(numT, numA, numC).valid) {
      updateCalculator(numT, numA, numC);
    }
  };

  const applyExample = (t: number, a: number, target?: number) => {
    setTotalStr(String(t));
    setAttendedStr(String(a));
    if (target !== undefined) setCustomTargetStr(String(target));
    updateCalculator(t, a, target);
  };

  const handleSyncSubjects = () => {
    syncCalculatorFromSubjects();
    const total = state.subjects.reduce((s, x) => s + x.totalClasses, 0);
    const attended = state.subjects.reduce((s, x) => s + x.attendedClasses, 0);
    if (state.subjects.length > 0) {
      setTotalStr(String(total));
      setAttendedStr(String(attended));
    }
  };

  const targetAnalyses = useMemo(
    () => analyzeAllTargets(safeAttended, safeTotal, state.settings.targets),
    [safeAttended, safeTotal, state.settings.targets]
  );

  const customAnalysis = useMemo(
    () => analyzeTarget(safeAttended, safeTotal, safeCustomTarget),
    [safeAttended, safeTotal, safeCustomTarget]
  );

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Smart Attendance Calculator
          </h1>
          <InfoTooltip text="Ceiling formula: N = max(0, ceil((P × T - 100 × A) / (100 - P)))" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.subjects.length > 0 && (
            <Button variant="outline" size="sm" onClick={handleSyncSubjects}>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Subjects</span>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => recordSnapshot()}
            disabled={!validation.valid}
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save Snapshot</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => applyExample(75, 70, 75)}>
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </Button>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Visual Gauge + Inputs */}
        <Card className="lg:col-span-5 flex flex-col justify-between gap-5">
          {/* Live Radial Readout */}
          <div className="flex items-center gap-5 pb-5 border-b border-[var(--border-subtle)]">
            <AttendanceRing
              value={currentPct}
              target={safeCustomTarget}
              tone={statusTone}
              size={124}
              strokeWidth={10}
              label={`${currentPct.toFixed(1)}%`}
              sublabel={`${safeAttended}/${safeTotal}`}
            />
            <div className="min-w-0 space-y-1.5">
              <Badge tone={statusTone}>{status}</Badge>
              <p className="text-lg font-bold text-[var(--text-primary)]">
                {customAnalysis.achieved
                  ? `Skip up to ${customAnalysis.missableClasses ?? '∞'}`
                  : customAnalysis.additionalRequired !== null
                    ? `Attend +${customAnalysis.additionalRequired}`
                    : 'Keep attending'}
              </p>
              <p className="text-xs text-[var(--text-muted)] font-mono-num">
                {missedClasses} missed • {safeCustomTarget}% goal
              </p>
            </div>
          </div>

          {/* Inputs */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Conducted"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={totalStr}
                onChange={(e) => handleTotalChange(e.target.value)}
                error={validation.errors.total}
                placeholder="100"
              />

              <Input
                label="Attended"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={attendedStr}
                onChange={(e) => handleAttendedChange(e.target.value)}
                error={validation.errors.attended}
                placeholder="70"
              />
            </div>

            <Input
              label="Target %"
              type="number"
              min={1}
              max={100}
              step="0.5"
              inputMode="decimal"
              value={customTargetStr}
              onChange={(e) => handleCustomTargetChange(e.target.value)}
              error={validation.errors.target}
              rightElement={<span>%</span>}
            />
          </div>

          {/* Preset Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">Try:</span>
            <Button variant="secondary" size="sm" onClick={() => applyExample(75, 70, 75)}>
              70 / 75
            </Button>
            <Button variant="secondary" size="sm" onClick={() => applyExample(100, 70, 75)}>
              70 / 100
            </Button>
            <Button variant="secondary" size="sm" onClick={() => applyExample(100, 100, 91)}>
              100 / 100
            </Button>
          </div>
        </Card>

        {/* Right: Clean Visual Target Cards */}
        <Card className="lg:col-span-7">
          <CardHeader className="mb-3">
            <CardTitle>Target Milestones</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setActiveSection('settings')}>
              Edit Targets
            </Button>
          </CardHeader>

          {!state.settings.targets.includes(safeCustomTarget) && (
            <div className="mb-3.5 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)]/50 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                  <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                    Custom {safeCustomTarget}%
                  </span>
                </div>
                {customAnalysis.achieved ? (
                  <Badge tone="success">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Target Achieved
                  </Badge>
                ) : !customAnalysis.achievable ? (
                  <Badge tone="danger">Unreachable</Badge>
                ) : (
                  <Badge tone="warning">
                    Attend {customAnalysis.additionalRequired} more classes
                  </Badge>
                )}
              </div>
              <ProgressBar
                value={currentPct}
                target={safeCustomTarget}
                height="sm"
                tone={customAnalysis.achieved ? 'success' : 'accent'}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {targetAnalyses.map((item) => (
              <div
                key={item.target}
                title={item.statusMessage}
                className={`rounded-xl border p-4 transition-all ${
                  item.achieved
                    ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)]/40 animate-celebrate'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="font-mono-num text-xl font-bold text-[var(--text-primary)]">
                    {item.target}%
                  </span>

                  {item.achieved ? (
                    <Badge tone="success">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Target Achieved
                    </Badge>
                  ) : !item.achievable ? (
                    <Badge tone="danger">Unreachable</Badge>
                  ) : (
                    <Badge tone="warning">
                      Attend {item.additionalRequired} more class
                      {item.additionalRequired === 1 ? '' : 'es'}
                    </Badge>
                  )}
                </div>

                <ProgressBar
                  value={item.currentPercentage}
                  target={item.target}
                  height="sm"
                  tone={
                    item.achieved
                      ? 'success'
                      : item.currentPercentage >= item.target - 10
                        ? 'warning'
                        : 'danger'
                  }
                  ariaLabel={`${item.target}% target progress`}
                />

                <div className="mt-2.5 flex items-center justify-between text-xs text-[var(--text-muted)] font-mono-num">
                  <span>
                    {item.achieved ? (
                      <span className="inline-flex items-center gap-1 text-[var(--status-success)] font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Skip up to {item.missableClasses ?? '∞'}
                      </span>
                    ) : item.projectedPercentage !== null ? (
                      `Projected ${item.projectedPercentage.toFixed(2)}%`
                    ) : (
                      'Missed class limits 100%'
                    )}
                  </span>
                  <span>{item.achieved ? '0 needed' : `Now ${item.currentPercentage.toFixed(1)}%`}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <ScenarioSimulator
        currentTotal={safeTotal}
        currentAttended={safeAttended}
        targetPercentage={safeCustomTarget}
      />
    </div>
  );
};
