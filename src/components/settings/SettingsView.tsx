import React, { useState } from 'react';
import {
  Check,
  Download,
  Moon,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Button, Card, CardDescription, CardHeader, CardTitle, Input } from '../ui/Primitives';

export const SettingsView: React.FC = () => {
  const {
    state,
    addTarget,
    removeTarget,
    resetTargets,
    updateSettings,
    toggleTheme,
    enableSampleMode,
    resetAllData,
    canUndo,
    undoLastChange,
    exportUserDataJson,
    showToast,
  } = useApp();

  const [newTargetStr, setNewTargetStr] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleAddTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(newTargetStr);
    if (addTarget(val)) {
      setNewTargetStr('');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
      </div>

      {/* Attendance Targets */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Attendance Targets</CardTitle>
            <CardDescription>
              Click a percentage to set your primary goal.
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={resetTargets}>
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </Button>
        </CardHeader>

        <div className="flex flex-wrap gap-2 mb-5">
          {state.settings.targets.map((target) => {
            const isPrimary = state.settings.primaryTarget === target;
            return (
              <div
                key={target}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm transition-colors ${
                  isPrimary
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-[var(--text-primary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ primaryTarget: target });
                    showToast(`Primary target set to ${target}%.`, 'success');
                  }}
                  title="Set as primary target"
                  className="inline-flex items-center gap-1.5 font-mono-num font-semibold cursor-pointer"
                >
                  {isPrimary && <Check className="w-3.5 h-3.5" />}
                  <span>{target}%</span>
                </button>
                {state.settings.targets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTarget(target)}
                    aria-label={`Remove ${target}% target`}
                    className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddTarget} className="flex flex-col sm:flex-row gap-3 items-end max-w-md">
          <Input
            label="Add Custom Target (%)"
            type="number"
            min={1}
            max={100}
            step="0.5"
            placeholder="e.g. 85"
            value={newTargetStr}
            onChange={(e) => setNewTargetStr(e.target.value)}
            rightElement={<span>%</span>}
          />
          <Button type="submit" variant="primary" className="w-full sm:w-auto shrink-0">
            <Plus className="w-4 h-4" />
            <span>Add Target</span>
          </Button>
        </form>
      </Card>

      {/* Appearance & Experience */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Appearance & Exploration</CardTitle>
            <CardDescription>
              Switch between light and dark themes or explore with demo subjects
            </CardDescription>
          </div>
        </CardHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-[var(--border-subtle)]">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Theme Mode</p>
              <p className="text-xs text-[var(--text-muted)]">
                Currently using {state.settings.theme === 'dark' ? 'Dark (Deep Navy)' : 'Light (Warm Paper)'} theme
              </p>
            </div>
            <Button variant="outline" onClick={toggleTheme}>
              {state.settings.theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4" />
                  <span>Switch to Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4" />
                  <span>Switch to Dark</span>
                </>
              )}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-[var(--border-subtle)]">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-[var(--text-primary)]">Sample Data Mode</p>
                {state.isSampleMode && <Badge tone="accent">Active</Badge>}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Load 6 realistic courses (Java, DBMS, OS, Math, Python, Advanced DSA) to preview analytics
              </p>
            </div>
            <Button variant="secondary" onClick={enableSampleMode}>
              <Sparkles className="w-4 h-4" />
              <span>{state.isSampleMode ? 'Reload Demo Data' : 'Enable Sample Mode'}</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Safe Controls: Undo, Export, Reset */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Data Controls & Safety</CardTitle>
            <CardDescription>
              Export backups, undo recent edits, or safely reset your workspace
            </CardDescription>
          </div>
        </CardHeader>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => exportUserDataJson()}>
            <Download className="w-4 h-4" />
            <span>Export JSON Backup</span>
          </Button>

          <Button variant="secondary" disabled={!canUndo} onClick={undoLastChange}>
            <Undo2 className="w-4 h-4" />
            <span>Undo Last Change</span>
          </Button>

          {!confirmReset ? (
            <Button variant="danger" onClick={() => setConfirmReset(true)}>
              <Trash2 className="w-4 h-4" />
              <span>Reset All Records</span>
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                variant="danger"
                onClick={() => {
                  resetAllData();
                  setConfirmReset(false);
                }}
              >
                Confirm Reset
              </Button>
              <Button variant="ghost" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
