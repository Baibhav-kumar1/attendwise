import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  aggregateSubjects,
  analyzeAllTargets,
  analyzeTarget,
  calculateAttendancePercentage,
  calculateMissedClasses,
  getAttendanceStatus,
} from '../../lib/attendance';

export const PrintableReport: React.FC = () => {
  const { state } = useApp();
  const hasSubjects = state.subjects.length > 0;
  const agg = aggregateSubjects(state.subjects, state.settings.primaryTarget);
  const total = hasSubjects ? agg.totalClasses : state.calculatorTotal;
  const attended = hasSubjects ? agg.attendedClasses : state.calculatorAttended;
  const missed = calculateMissedClasses(attended, total);
  const pct = calculateAttendancePercentage(attended, total);
  const status = getAttendanceStatus(attended, total, state.settings.primaryTarget);
  const analyses = analyzeAllTargets(attended, total, state.settings.targets);

  return (
    <section className="print-only p-8 text-gray-900 bg-white">
      <header className="border-b-2 border-violet-700 pb-4 mb-6 flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">AttendWise Attendance Report</h1>
          <p className="text-xs text-gray-600">Your attendance. Your targets. Your control.</p>
        </div>
        <div className="text-right text-xs text-gray-600">
          <p>Date: {new Date().toLocaleDateString()}</p>
          {state.settings.studentName && <p>Student: {state.settings.studentName}</p>}
          {state.settings.institution && <p>Institution: {state.settings.institution}</p>}
          {state.settings.semester && <p>Term: {state.settings.semester}</p>}
        </div>
      </header>

      <div className="grid grid-cols-4 gap-4 mb-6 p-4 bg-gray-100 rounded-lg text-sm">
        <div>
          <p className="text-xs text-gray-500">Conducted</p>
          <p className="font-bold text-lg">{total}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Attended</p>
          <p className="font-bold text-lg">{attended}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Missed</p>
          <p className="font-bold text-lg">{missed}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Overall ({status})</p>
          <p className="font-bold text-lg">{pct.toFixed(2)}%</p>
        </div>
      </div>

      <h2 className="text-base font-bold mb-2">Target Readiness</h2>
      <table className="w-full text-sm border-collapse mb-6">
        <thead>
          <tr className="border-b border-gray-300 text-left bg-gray-50">
            <th className="py-2 px-3">Target</th>
            <th className="py-2 px-3">Status</th>
            <th className="py-2 px-3">Additional Needed</th>
            <th className="py-2 px-3">Projected %</th>
            <th className="py-2 px-3">Safe Skips</th>
          </tr>
        </thead>
        <tbody>
          {analyses.map((row) => (
            <tr key={row.target} className="border-b border-gray-200">
              <td className="py-2 px-3 font-medium">{row.target}%</td>
              <td className="py-2 px-3">{row.achieved ? 'Target Achieved' : 'In Progress'}</td>
              <td className="py-2 px-3">
                {row.additionalRequired === null ? 'N/A' : row.additionalRequired}
              </td>
              <td className="py-2 px-3">
                {row.projectedPercentage !== null ? `${row.projectedPercentage.toFixed(2)}%` : '—'}
              </td>
              <td className="py-2 px-3">{row.missableClasses ?? 'Unlimited'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {state.subjects.length > 0 && (
        <>
          <h2 className="text-base font-bold mb-2">Subject Details</h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-gray-300 text-left bg-gray-50">
                <th className="py-2 px-3">Subject</th>
                <th className="py-2 px-3">Attended / Total</th>
                <th className="py-2 px-3">Current %</th>
                <th className="py-2 px-3">Target</th>
                <th className="py-2 px-3">Classes Needed</th>
              </tr>
            </thead>
            <tbody>
              {state.subjects.map((subj) => {
                const a = analyzeTarget(
                  subj.attendedClasses,
                  subj.totalClasses,
                  subj.targetPercentage
                );
                return (
                  <tr key={subj.id} className="border-b border-gray-200">
                    <td className="py-2 px-3 font-medium">
                      {subj.name} {subj.code ? `(${subj.code})` : ''}
                    </td>
                    <td className="py-2 px-3">
                      {subj.attendedClasses} / {subj.totalClasses}
                    </td>
                    <td className="py-2 px-3">{a.currentPercentage.toFixed(2)}%</td>
                    <td className="py-2 px-3">{subj.targetPercentage}%</td>
                    <td className="py-2 px-3">
                      {a.achieved ? 'Achieved' : a.additionalRequired ?? 'N/A'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
};
