import type { SubjectRecord, TargetAnalysis } from '../types/attendance';
import {
  analyzeTarget,
  calculateAttendancePercentage,
  calculateMissedClasses,
  getAttendanceStatus,
} from './attendance';

export interface ReportPayload {
  studentName?: string;
  institution?: string;
  semester?: string;
  totalClasses: number;
  attendedClasses: number;
  primaryTarget: number;
  targetAnalyses: TargetAnalysis[];
  subjects: SubjectRecord[];
  generatedAt?: Date;
}

/**
 * Generates and downloads a structured PDF attendance report via jsPDF (lazy-loaded).
 */
export async function exportAttendancePdf(payload: ReportPayload): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const now = payload.generatedAt ?? new Date();
  const dateLabel = now.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // Header band
  doc.setFillColor(109, 40, 217);
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('AttendWise Attendance Report', margin, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Your attendance. Your targets. Your control.', margin, 58);
  doc.text(`Generated: ${dateLabel}`, pageWidth - margin, 58, { align: 'right' });

  y = 114;
  doc.setTextColor(17, 24, 39);

  if (payload.studentName || payload.institution || payload.semester) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Student Details', margin, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const details = [
      payload.studentName ? `Student: ${payload.studentName}` : null,
      payload.institution ? `Institution: ${payload.institution}` : null,
      payload.semester ? `Term: ${payload.semester}` : null,
    ].filter(Boolean);
    doc.text(details.join('   |   '), margin, y);
    y += 24;
  }

  // Overall Summary
  const currentPct = calculateAttendancePercentage(
    payload.attendedClasses,
    payload.totalClasses
  );
  const missed = calculateMissedClasses(payload.attendedClasses, payload.totalClasses);
  const status = getAttendanceStatus(
    payload.attendedClasses,
    payload.totalClasses,
    payload.primaryTarget
  );

  doc.setFillColor(244, 244, 245);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 64, 6, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(75, 85, 99);
  doc.text('OVERALL SUMMARY', margin + 14, y + 18);

  doc.setTextColor(17, 24, 39);
  doc.setFontSize(12);
  doc.text(
    `Conducted: ${payload.totalClasses}    Attended: ${payload.attendedClasses}    Missed: ${missed}    Current: ${currentPct.toFixed(2)}%    Status: ${status}`,
    margin + 14,
    y + 42
  );
  y += 88;

  // Target Breakdown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Target Readiness Breakdown', margin, y);
  y += 16;

  doc.setFontSize(9.5);
  doc.setFillColor(237, 233, 254);
  doc.rect(margin, y, pageWidth - margin * 2, 22, 'F');
  doc.setTextColor(91, 33, 182);
  doc.text('Target', margin + 10, y + 15);
  doc.text('Status', margin + 85, y + 15);
  doc.text('Additional Needed', margin + 195, y + 15);
  doc.text('Projected', margin + 325, y + 15);
  doc.text('Safe Skips', margin + 415, y + 15);
  y += 24;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(17, 24, 39);
  for (const row of payload.targetAnalyses) {
    ensureSpace(22);
    doc.text(`${row.target}%`, margin + 10, y + 13);
    doc.text(
      row.achieved ? 'Target Achieved' : row.achievable ? 'In Progress' : 'Unreachable',
      margin + 85,
      y + 13
    );
    doc.text(
      row.additionalRequired === null
        ? 'N/A'
        : row.additionalRequired === 0
          ? '0 classes'
          : `${row.additionalRequired} classes`,
      margin + 195,
      y + 13
    );
    doc.text(
      row.projectedPercentage !== null ? `${row.projectedPercentage.toFixed(2)}%` : '—',
      margin + 325,
      y + 13
    );
    doc.text(
      row.missableClasses !== null ? `${row.missableClasses} classes` : 'Unlimited',
      margin + 415,
      y + 13
    );
    doc.setDrawColor(228, 228, 231);
    doc.line(margin, y + 20, pageWidth - margin, y + 20);
    y += 22;
  }

  y += 18;

  // Subjects Table
  if (payload.subjects.length > 0) {
    ensureSpace(64);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(`Subject Breakdown (${payload.subjects.length})`, margin, y);
    y += 16;

    doc.setFontSize(9.5);
    doc.setFillColor(237, 233, 254);
    doc.rect(margin, y, pageWidth - margin * 2, 22, 'F');
    doc.setTextColor(91, 33, 182);
    doc.text('Subject', margin + 10, y + 15);
    doc.text('Attended / Total', margin + 195, y + 15);
    doc.text('Current %', margin + 300, y + 15);
    doc.text('Target', margin + 375, y + 15);
    doc.text('Needed', margin + 435, y + 15);
    y += 24;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(17, 24, 39);
    for (const subj of payload.subjects) {
      ensureSpace(22);
      const analysis = analyzeTarget(
        subj.attendedClasses,
        subj.totalClasses,
        subj.targetPercentage
      );
      const label = subj.code ? `${subj.name} (${subj.code})` : subj.name;
      doc.text(label.slice(0, 32), margin + 10, y + 13);
      doc.text(`${subj.attendedClasses} / ${subj.totalClasses}`, margin + 195, y + 13);
      doc.text(`${analysis.currentPercentage.toFixed(2)}%`, margin + 300, y + 13);
      doc.text(`${subj.targetPercentage}%`, margin + 375, y + 13);
      doc.text(
        analysis.achieved
          ? 'Achieved'
          : analysis.additionalRequired === null
            ? 'N/A'
            : `+${analysis.additionalRequired}`,
        margin + 435,
        y + 13
      );
      doc.setDrawColor(228, 228, 231);
      doc.line(margin, y + 20, pageWidth - margin, y + 20);
      y += 22;
    }
  }

  const fileSafeName = (payload.studentName || 'attendwise-report')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`${fileSafeName}-attendance-report.pdf`);
}

/**
 * Generates a clean plain-text summary suitable for sharing.
 */
export function buildShareableSummary(payload: ReportPayload): string {
  const pct = calculateAttendancePercentage(payload.attendedClasses, payload.totalClasses);
  const missed = calculateMissedClasses(payload.attendedClasses, payload.totalClasses);
  const status = getAttendanceStatus(
    payload.attendedClasses,
    payload.totalClasses,
    payload.primaryTarget
  );
  const primary = payload.targetAnalyses.find((t) => t.target === payload.primaryTarget)
    ?? payload.targetAnalyses[0];

  const lines = [
    `AttendWise Summary${payload.studentName ? ` — ${payload.studentName}` : ''}`,
    `Current Attendance: ${pct.toFixed(2)}% (${payload.attendedClasses}/${payload.totalClasses} classes, ${missed} missed)`,
    `Status: ${status}`,
  ];

  if (primary) {
    lines.push(
      primary.achieved
        ? `${primary.target}% Target: Achieved (can miss up to ${primary.missableClasses ?? 0} class${primary.missableClasses === 1 ? '' : 'es'})`
        : `${primary.target}% Target: Attend ${primary.additionalRequired ?? 0} more consecutive class${primary.additionalRequired === 1 ? '' : 'es'}`
    );
  }

  if (payload.subjects.length > 0) {
    lines.push('', 'Subjects:');
    for (const s of payload.subjects) {
      const spct = calculateAttendancePercentage(s.attendedClasses, s.totalClasses);
      lines.push(`- ${s.name}: ${spct.toFixed(1)}% (${s.attendedClasses}/${s.totalClasses}, target ${s.targetPercentage}%)`);
    }
  }

  return lines.join('\n');
}
