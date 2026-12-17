import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Edit3,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  aggregateSubjects,
  analyzeTarget,
  calculateAttendancePercentage,
  calculateMissedClasses,
  getAttendanceStatus,
} from '../../lib/attendance';
import type { AttendanceStatus, SubjectRecord } from '../../types/attendance';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  statusToTone,
} from '../ui/Primitives';
import { SubjectFormModal } from './SubjectFormModal';

type SortOption = 'highest' | 'lowest' | 'name' | 'missed';
type FilterOption = 'All' | AttendanceStatus;

export const SubjectsView: React.FC = () => {
  const { state, updateSubject, deleteSubject, enableSampleMode } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterOption>('All');
  const [sortBy, setSortBy] = useState<SortOption>('highest');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectRecord | null>(null);

  const enriched = useMemo(() => {
    return state.subjects.map((subj) => {
      const pct = calculateAttendancePercentage(subj.attendedClasses, subj.totalClasses);
      const missed = calculateMissedClasses(subj.attendedClasses, subj.totalClasses);
      const status = getAttendanceStatus(
        subj.attendedClasses,
        subj.totalClasses,
        subj.targetPercentage
      );
      const analysis = analyzeTarget(
        subj.attendedClasses,
        subj.totalClasses,
        subj.targetPercentage
      );
      return { subj, pct, missed, status, analysis };
    });
  }, [state.subjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched
      .filter(({ subj, status }) => {
        const matchesQuery =
          !q ||
          subj.name.toLowerCase().includes(q) ||
          (subj.code ?? '').toLowerCase().includes(q);
        const matchesStatus = statusFilter === 'All' || status === statusFilter;
        return matchesQuery && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'highest') return b.pct - a.pct;
        if (sortBy === 'lowest') return a.pct - b.pct;
        if (sortBy === 'missed') return b.missed - a.missed;
        return a.subj.name.localeCompare(b.subj.name);
      });
  }, [enriched, search, statusFilter, sortBy]);

  const agg = aggregateSubjects(state.subjects, state.settings.primaryTarget);

  const handleOpenAdd = () => {
    setEditingSubject(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (subj: SubjectRecord) => {
    setEditingSubject(subj);
    setModalOpen(true);
  };

  const logPresent = (subj: SubjectRecord) => {
    updateSubject(subj.id, {
      totalClasses: subj.totalClasses + 1,
      attendedClasses: subj.attendedClasses + 1,
    });
  };

  const logAbsent = (subj: SubjectRecord) => {
    updateSubject(subj.id, {
      totalClasses: subj.totalClasses + 1,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            My Subjects
          </h1>
          {state.subjects.length > 0 && (
            <Badge tone={statusToTone(agg.status)}>
              {agg.overallPercentage.toFixed(1)}% avg ({state.subjects.length})
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.subjects.length === 0 && (
            <Button variant="outline" size="sm" onClick={enableSampleMode}>
              <Sparkles className="w-4 h-4" />
              <span>Load Demo Subjects</span>
            </Button>
          )}
          <Button variant="primary" size="md" onClick={handleOpenAdd}>
            <Plus className="w-4 h-4" />
            <span>Add Subject</span>
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      {state.subjects.length > 0 && (
        <Card padding="sm">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search subjects by name or code..."
                aria-label="Search subjects"
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="subject-status-filter">
                Filter by status
              </label>
              <select
                id="subject-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as FilterOption)}
                className="h-10 min-w-0 flex-1 sm:flex-initial rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm leading-tight text-[var(--text-primary)] cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Excellent">Excellent</option>
                <option value="Good">Good</option>
                <option value="Needs Attention">Needs Attention</option>
                <option value="Critical">Critical</option>
                <option value="No Classes">No Classes</option>
              </select>

              <label className="sr-only" htmlFor="subject-sort">
                Sort subjects
              </label>
              <select
                id="subject-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-10 min-w-0 flex-1 sm:flex-initial rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm leading-tight text-[var(--text-primary)] cursor-pointer"
              >
                <option value="highest">Highest Attendance</option>
                <option value="lowest">Lowest Attendance</option>
                <option value="missed">Most Missed</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>
          </div>
        </Card>
      )}

      {/* Subject Grid */}
      {state.subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="Your subject tracker is ready"
          description="Add your subjects (e.g., Java, DBMS, Operating Systems, Mathematics) to monitor each course against its own target."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="primary" onClick={handleOpenAdd}>
                <Plus className="w-4 h-4" />
                Add Subject
              </Button>
              <Button variant="outline" onClick={enableSampleMode}>
                <Sparkles className="w-4 h-4" />
                Explore Sample Data
              </Button>
            </div>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="No matching subjects"
          description="No subjects match your current search query or status filter."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setStatusFilter('All');
              }}
            >
              Clear Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(({ subj, pct, missed, status, analysis }) => (
            <Card key={subj.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-[var(--text-primary)] truncate">
                        {subj.name}
                      </h2>
                      {subj.code && (
                        <span className="text-[11px] font-mono-num px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                          {subj.code}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Goal: {subj.targetPercentage}%
                    </p>
                  </div>
                  <Badge tone={statusToTone(status)}>{status}</Badge>
                </div>

                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-mono-num text-3xl font-bold text-[var(--text-primary)]">
                    {pct.toFixed(2)}%
                  </span>
                  <span className="text-xs text-[var(--text-secondary)] font-mono-num">
                    {subj.attendedClasses}/{subj.totalClasses} • {missed} missed
                  </span>
                </div>

                <div className="mt-2.5">
                  <ProgressBar
                    value={pct}
                    target={subj.targetPercentage}
                    tone={statusToTone(status)}
                    ariaLabel={`${subj.name} attendance progress`}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">Next step</span>
                  <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {analysis.achieved
                      ? `Safe to skip ${analysis.missableClasses ?? 0}`
                      : analysis.additionalRequired !== null
                        ? `Attend +${analysis.additionalRequired}`
                        : 'Keep streak'}
                  </span>
                </div>
              </div>

              {/* Quick Actions Footer */}
              <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => logPresent(subj)}
                    aria-label={`Mark 1 attended class for ${subj.name}`}
                    title="Log +1 attended class"
                  >
                    <Check className="w-3.5 h-3.5 text-[var(--status-success)]" />
                    <span>Present</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => logAbsent(subj)}
                    aria-label={`Mark 1 missed class for ${subj.name}`}
                    title="Log +1 missed class"
                  >
                    <X className="w-3.5 h-3.5 text-[var(--status-danger)]" />
                    <span>Missed</span>
                  </Button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(subj)}
                    aria-label={`Edit ${subj.name}`}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSubject(subj.id)}
                    aria-label={`Delete ${subj.name}`}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <SubjectFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingSubject={editingSubject}
      />
    </div>
  );
};
