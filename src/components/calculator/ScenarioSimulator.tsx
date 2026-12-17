import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarClock, Minus } from 'lucide-react';
import { buildScenarioSuite, calculateAttendancePercentage } from '../../lib/attendance';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  Input,
  ProgressBar,
} from '../ui/Primitives';

interface ScenarioSimulatorProps {
  currentTotal: number;
  currentAttended: number;
  targetPercentage: number;
}

export const ScenarioSimulator: React.FC<ScenarioSimulatorProps> = ({
  currentTotal,
  currentAttended,
  targetPercentage,
}) => {
  const [upcomingInput, setUpcomingInput] = useState('10');
  const [attendInput, setAttendInput] = useState('8');
  const [missInput, setMissInput] = useState('2');

  const upcomingClasses = Math.max(0, Math.min(10000, Math.floor(Number(upcomingInput) || 0)));
  const plannedAttend = Math.min(
    upcomingClasses,
    Math.max(0, Math.floor(Number(attendInput) || 0))
  );
  const plannedMiss = Math.max(0, upcomingClasses - plannedAttend);

  const handleUpcomingChange = (val: string) => {
    setUpcomingInput(val);
    const nextUp = Math.max(0, Math.min(10000, Math.floor(Number(val) || 0)));
    const nextAttend = Math.min(nextUp, Math.max(0, Math.floor(Number(attendInput) || 0)));
    setAttendInput(String(nextAttend));
    setMissInput(String(Math.max(0, nextUp - nextAttend)));
  };

  const handleAttendChange = (val: string) => {
    setAttendInput(val);
    const parsed = Math.max(0, Math.floor(Number(val) || 0));
    const clampedAttend = Math.min(upcomingClasses, parsed);
    setMissInput(String(Math.max(0, upcomingClasses - clampedAttend)));
  };

  const handleMissChange = (val: string) => {
    setMissInput(val);
    const parsed = Math.max(0, Math.floor(Number(val) || 0));
    const clampedMiss = Math.min(upcomingClasses, parsed);
    setAttendInput(String(Math.max(0, upcomingClasses - clampedMiss)));
  };

  const applyPreset = (up: number, att: number) => {
    const safeUp = Math.max(0, up);
    const safeAtt = Math.min(safeUp, Math.max(0, att));
    setUpcomingInput(String(safeUp));
    setAttendInput(String(safeAtt));
    setMissInput(String(safeUp - safeAtt));
  };

  const currentPct = calculateAttendancePercentage(currentAttended, currentTotal);

  const suite = useMemo(
    () =>
      buildScenarioSuite({
        currentTotal,
        currentAttended,
        upcomingClasses,
        plannedAttend,
        plannedMiss,
        target: targetPercentage,
      }),
    [currentTotal, currentAttended, upcomingClasses, plannedAttend, plannedMiss, targetPercentage]
  );

  const deltaPositive = suite.custom.deltaPercentage > 0;
  const deltaNegative = suite.custom.deltaPercentage < 0;

  return (
    <Card>
      <CardHeader className="mb-4">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-[var(--accent-primary)]" />
          <CardTitle>What-If Scenario Simulator</CardTitle>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => applyPreset(Math.max(upcomingClasses, 5), Math.max(upcomingClasses, 5))}
          >
            Attend All
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => applyPreset(Math.max(upcomingClasses, 5), Math.max(0, Math.max(upcomingClasses, 5) - 1))}
          >
            Miss 1
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => applyPreset(Math.max(upcomingClasses, 5), Math.max(0, Math.max(upcomingClasses, 5) - 3))}
          >
            Miss 3
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => applyPreset(Math.max(upcomingClasses, 5), Math.max(0, Math.max(upcomingClasses, 5) - 5))}
          >
            Miss 5
          </Button>
        </div>
      </CardHeader>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center mb-6">
        <div className="lg:col-span-6 grid grid-cols-3 gap-3">
          <Input
            label="Upcoming"
            type="number"
            min={0}
            max={10000}
            step={1}
            value={upcomingInput}
            onChange={(e) => handleUpcomingChange(e.target.value)}
          />
          <Input
            label="Attend"
            type="number"
            min={0}
            max={upcomingClasses}
            step={1}
            value={attendInput}
            onChange={(e) => handleAttendChange(e.target.value)}
          />
          <Input
            label="Miss"
            type="number"
            min={0}
            max={upcomingClasses}
            step={1}
            value={missInput}
            onChange={(e) => handleMissChange(e.target.value)}
          />
        </div>

        {/* Visual Before -> After Bar */}
        <div className="lg:col-span-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
            <div className="flex items-center gap-3">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] block">
                  Now
                </span>
                <span className="font-mono-num text-lg font-semibold text-[var(--text-secondary)]">
                  {currentPct.toFixed(2)}%
                </span>
              </div>

              <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />

              <div>
                <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] block">
                  Projected
                </span>
                <span className="font-mono-num text-2xl font-bold text-[var(--accent-primary)]">
                  {suite.custom.projectedPercentage.toFixed(2)}%
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge tone={deltaPositive ? 'success' : deltaNegative ? 'danger' : 'neutral'}>
                {deltaPositive ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : deltaNegative ? (
                  <ArrowDownRight className="w-3 h-3" />
                ) : (
                  <Minus className="w-3 h-3" />
                )}
                {suite.custom.deltaPercentage > 0 ? '+' : ''}
                {suite.custom.deltaPercentage.toFixed(2)}%
              </Badge>
              <Badge tone={suite.custom.meetsTarget ? 'success' : 'warning'}>
                {suite.custom.meetsTarget ? `≥ ${targetPercentage}%` : `< ${targetPercentage}%`}
              </Badge>
            </div>
          </div>

          <ProgressBar
            value={suite.custom.projectedPercentage}
            target={targetPercentage}
            height="sm"
            tone={suite.custom.meetsTarget ? 'success' : 'warning'}
            ariaLabel="Simulated projected attendance"
          />

          {upcomingClasses > 0 && (
            <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>Slide upcoming attendance</span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {plannedAttend} / {upcomingClasses}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={upcomingClasses}
                value={plannedAttend}
                onChange={(e) => handleAttendChange(e.target.value)}
                aria-label="Slide planned attended classes"
                className="w-full accent-[var(--accent-primary)] cursor-pointer"
              />
              <div className="flex flex-wrap items-center gap-1">
                {Array.from({ length: Math.min(upcomingClasses, 24) }).map((_, idx) => {
                  const isPresent = idx < plannedAttend;
                  return (
                    <span
                      key={idx}
                      className={`w-2.5 h-2.5 rounded-full transition-colors ${
                        isPresent
                          ? 'bg-[var(--status-success)]'
                          : 'bg-[var(--status-danger)]/75'
                      }`}
                    />
                  );
                })}
                {upcomingClasses > 24 && (
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)] ml-1">
                    +{upcomingClasses - 24} more
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Benchmark Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {suite.presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            title={preset.description}
            onClick={() => applyPreset(preset.upcomingTotal, preset.attendCount)}
            className="text-left rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] p-3 transition-all cursor-pointer"
          >
            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {preset.label}
            </p>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                {preset.projectedPercentage.toFixed(2)}%
              </span>
              <span
                className={`font-mono-num text-xs font-semibold ${
                  preset.deltaPercentage >= 0
                    ? 'text-[var(--status-success)]'
                    : 'text-[var(--status-danger)]'
                }`}
              >
                {preset.deltaPercentage >= 0 ? '+' : ''}
                {preset.deltaPercentage.toFixed(2)}%
              </span>
            </div>
          </button>
        ))}
      </div>
    </Card>
  );
};
