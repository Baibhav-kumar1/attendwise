import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookmarkPlus,
  Download,
  FileText,
  History,
  Share2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  aggregateSubjects,
  analyzeAllTargets,
  calculateAttendancePercentage,
  calculateMissedClasses,
} from '../../lib/attendance';
import { buildShareableSummary, exportAttendancePdf } from '../../lib/exportReport';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '../ui/Primitives';

export const AnalyticsView: React.FC = () => {
  const { state, recordSnapshot, clearHistory, setActiveSection, showToast } = useApp();
  const hasSubjects = state.subjects.length > 0;
  const agg = aggregateSubjects(state.subjects, state.settings.primaryTarget);

  const totalClasses = hasSubjects ? agg.totalClasses : state.calculatorTotal;
  const attendedClasses = hasSubjects ? agg.attendedClasses : state.calculatorAttended;
  const missedClasses = calculateMissedClasses(attendedClasses, totalClasses);
  const overallPct = calculateAttendancePercentage(attendedClasses, totalClasses);
  const targetAnalyses = analyzeAllTargets(attendedClasses, totalClasses, state.settings.targets);

  const overallBreakdown = [
    { name: 'Attended', value: attendedClasses, color: '#10b981' },
    { name: 'Missed', value: missedClasses, color: '#ef4444' },
  ];

  const subjectChartData = state.subjects.map((s) => ({
    name: s.code || s.name.slice(0, 12),
    fullName: s.name,
    attendance: calculateAttendancePercentage(s.attendedClasses, s.totalClasses),
    target: s.targetPercentage,
    missed: calculateMissedClasses(s.attendedClasses, s.totalClasses),
  }));

  const targetProgressData = targetAnalyses.map((t) => ({
    targetLabel: `${t.target}%`,
    target: t.target,
    current: overallPct,
    needed: t.additionalRequired ?? 0,
  }));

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
        await navigator.share({ title: 'AttendWise Analytics Summary', text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        showToast('Summary copied to clipboard.', 'success');
      }
    } catch {
      // ignore cancelled share
    }
  };

  const tooltipStyle = {
    backgroundColor: 'var(--bg-elevated)',
    border: '1px solid var(--border-strong)',
    borderRadius: '10px',
    color: 'var(--text-primary)',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Analytics & Reports
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => recordSnapshot()}>
            <BookmarkPlus className="w-4 h-4" />
            <span>Save Snapshot</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Share2 className="w-4 h-4" />
            <span>Share</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <FileText className="w-4 h-4" />
            <span>Print</span>
          </Button>
          <Button variant="primary" size="sm" onClick={handleExportPdf}>
            <Download className="w-4 h-4" />
            <span>Export PDF</span>
          </Button>
        </div>
      </div>

      {/* Row 1: Overall Attendance + Target Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Overall Attendance Split</CardTitle>
              <CardDescription>
                {attendedClasses} attended vs {missedClasses} missed ({overallPct.toFixed(2)}%)
              </CardDescription>
            </div>
          </CardHeader>

          {totalClasses === 0 ? (
            <EmptyState
              icon={<History className="w-6 h-6" />}
              title="No classes recorded yet"
              description="Enter class counts in the Calculator or add Subjects to visualize your overall attendance split."
            />
          ) : (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <PieChart>
                  <Pie
                    data={overallBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={3}
                  >
                    {overallBreakdown.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Target Progress</CardTitle>
              <CardDescription>Current {overallPct.toFixed(1)}% vs goals</CardDescription>
            </div>
          </CardHeader>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
              <BarChart data={targetProgressData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="targetLabel" stroke="var(--text-muted)" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={12} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine y={overallPct} stroke="#8b5cf6" strokeDasharray="4 4" />
                <Bar dataKey="target" name="Target %" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="current" name="Current %" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Row 2: Subject Comparison + Missed Classes Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Subject Comparison</CardTitle>
              <CardDescription>Attendance % vs goal</CardDescription>
            </div>
          </CardHeader>

          {!hasSubjects ? (
            <EmptyState
              icon={<History className="w-6 h-6" />}
              title="No subjects to compare"
              description="Add two or more subjects in My Subjects to compare attendance performance across courses."
              action={
                <Button variant="primary" size="sm" onClick={() => setActiveSection('subjects')}>
                  Go to My Subjects
                </Button>
              }
            />
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                <BarChart data={subjectChartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={12} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="attendance" name="Attendance %" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="target" name="Target %" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Missed Classes Analysis</CardTitle>
              <CardDescription>
                Absences accumulated per subject
              </CardDescription>
            </div>
          </CardHeader>

          {!hasSubjects ? (
            <EmptyState
              icon={<History className="w-6 h-6" />}
              title="No subject absences logged"
              description="Track subjects to identify which courses account for the most missed classes."
            />
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                <BarChart data={subjectChartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="var(--text-muted)" fontSize={12} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="missed" name="Missed Classes" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Row 3: Attendance Trend Over Time (Never fabricated) */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Attendance Trend Over Time</CardTitle>
            <CardDescription>Real recorded snapshots only</CardDescription>
          </div>
          {state.history.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearHistory}>
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </Button>
          )}
        </CardHeader>

        {state.history.length === 0 ? (
          <EmptyState
            icon={<History className="w-6 h-6" />}
            title="No historical records yet"
            description="AttendWise never invents fake trend lines. Log attendance updates in My Subjects or click 'Save Snapshot' to begin tracking your real progression over time."
            action={
              <Button variant="primary" size="sm" onClick={() => recordSnapshot()}>
                <BookmarkPlus className="w-4 h-4" />
                Record First Snapshot Now
              </Button>
            }
          />
        ) : (
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
              <AreaChart data={state.history} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={12} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine y={state.settings.primaryTarget} stroke="#10b981" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="percentage"
                  name="Attendance %"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  fill="url(#trendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
};
