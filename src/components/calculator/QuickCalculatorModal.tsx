import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Zap } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { analyzeTarget, calculateAttendancePercentage, validateAttendanceInputs } from '../../lib/attendance';
import { Badge, Button, Dialog, Input, ProgressBar } from '../ui/Primitives';

export const QuickCalculatorModal: React.FC = () => {
  const { quickCalcOpen, setQuickCalcOpen, setActiveSection, state } = useApp();
  const [totalStr, setTotalStr] = useState(String(state.calculatorTotal));
  const [attendedStr, setAttendedStr] = useState(String(state.calculatorAttended));
  const [targetStr, setTargetStr] = useState(String(state.settings.primaryTarget));

  useEffect(() => {
    if (quickCalcOpen) {
      setTotalStr(String(state.calculatorTotal));
      setAttendedStr(String(state.calculatorAttended));
      setTargetStr(String(state.settings.primaryTarget));
    }
  }, [quickCalcOpen, state.calculatorTotal, state.calculatorAttended, state.settings.primaryTarget]);

  const total = Number(totalStr);
  const attended = Number(attendedStr);
  const target = Number(targetStr);
  const validation = validateAttendanceInputs(total, attended, target);

  const pct = validation.valid ? calculateAttendancePercentage(attended, total) : 0;
  const analysis = validation.valid ? analyzeTarget(attended, total, target) : null;

  return (
    <Dialog
      open={quickCalcOpen}
      onClose={() => setQuickCalcOpen(false)}
      title="Quick Attendance Check"
      description="Get your attendance answer in under 10 seconds from anywhere."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Conducted"
            type="number"
            min={0}
            step={1}
            value={totalStr}
            onChange={(e) => setTotalStr(e.target.value)}
            error={validation.errors.total}
          />
          <Input
            label="Attended"
            type="number"
            min={0}
            step={1}
            value={attendedStr}
            onChange={(e) => setAttendedStr(e.target.value)}
            error={validation.errors.attended}
          />
          <Input
            label="Target %"
            type="number"
            min={1}
            max={100}
            step="0.5"
            value={targetStr}
            onChange={(e) => setTargetStr(e.target.value)}
            error={validation.errors.target}
          />
        </div>

        {analysis && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[var(--accent-primary)]" />
                <span className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                  {pct.toFixed(2)}%
                </span>
              </div>
              {analysis.achieved ? (
                <Badge tone="success">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Target Achieved
                </Badge>
              ) : (
                <Badge tone="warning">
                  Need {analysis.additionalRequired ?? '—'} classes
                </Badge>
              )}
            </div>

            <ProgressBar
              value={pct}
              target={target}
              tone={analysis.achieved ? 'success' : 'accent'}
            />

            <p className="text-xs text-[var(--text-secondary)]">{analysis.statusMessage}</p>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setQuickCalcOpen(false)}>
            Close
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setQuickCalcOpen(false);
              setActiveSection('calculator');
            }}
          >
            <span>Open Full Calculator</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
