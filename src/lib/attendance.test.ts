import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TARGETS,
  aggregateSubjects,
  analyzeAllTargets,
  analyzeTarget,
  buildScenarioSuite,
  calculateAdditionalClassesRequired,
  calculateAttendancePercentage,
  calculateMissableClasses,
  calculateMissedClasses,
  getAttendanceStatus,
  validateAttendanceInputs,
} from './attendance';

describe('AttendWise Calculation Engine', () => {
  it('Case 1: Total = 75, Attended = 70 -> 93.33% and all five default targets achieved', () => {
    const pct = calculateAttendancePercentage(70, 75);
    expect(pct).toBe(93.33);
    expect(calculateMissedClasses(70, 75)).toBe(5);

    const results = analyzeAllTargets(70, 75, DEFAULT_TARGETS);
    expect(results).toHaveLength(5);
    for (const r of results) {
      expect(r.achieved).toBe(true);
      expect(r.additionalRequired).toBe(0);
    }
  });

  it('Case 2: Total = 100, Attended = 70, Target = 75% -> 20 additional classes', () => {
    const required = calculateAdditionalClassesRequired(70, 100, 75);
    expect(required).toBe(20);
    const analysis = analyzeTarget(70, 100, 75);
    expect(analysis.achieved).toBe(false);
    expect(analysis.projectedPercentage).toBe(75);
  });

  it('Case 3: Total = 100, Attended = 70, Target = 91% -> 234 additional classes (ceiling)', () => {
    const required = calculateAdditionalClassesRequired(70, 100, 91);
    expect(required).toBe(234);
    const analysis = analyzeTarget(70, 100, 91);
    expect(analysis.projectedPercentage).toBe(91.02);
  });

  it('Case 4: Total = 100, Attended = 70, Target = 60% -> Target already achieved', () => {
    const analysis = analyzeTarget(70, 100, 60);
    expect(analysis.achieved).toBe(true);
    expect(analysis.additionalRequired).toBe(0);
    expect(analysis.missableClasses).toBe(16); // floor((7000 - 6000)/60) = 16 -> 70/116 = 60.34%
  });

  it('Case 5: Total = 100, Attended = 100, Target = 91% -> 0 additional classes', () => {
    const analysis = analyzeTarget(100, 100, 91);
    expect(analysis.achieved).toBe(true);
    expect(analysis.additionalRequired).toBe(0);
    expect(analysis.missableClasses).toBe(9); // 100/109 = 91.74%, 100/110 = 90.91%
  });

  it('Reverse calculation: maximum future missable classes satisfies 100*A/(T+M) >= P', () => {
    expect(calculateMissableClasses(70, 75, 75)).toBe(18);
    expect(70 / (75 + 18)).toBeGreaterThanOrEqual(0.75);
    expect(70 / (75 + 19)).toBeLessThan(0.75);

    expect(calculateMissableClasses(75, 100, 75)).toBe(0);
    expect(calculateMissableClasses(60, 100, 75)).toBe(0);
  });

  it('Uses mathematical ceiling, never rounding, and prevents floating-point drift', () => {
    // 80.1% target with 80/100 -> (8010 - 8000) / 19.9 = 0.5025 -> ceil = 1
    expect(calculateAdditionalClassesRequired(80, 100, 80.1)).toBe(1);
    // Exact boundary: 30 / 100 -> 30% -> target 30.1% needs ceil(10/69.9) = 1
    expect(calculateAdditionalClassesRequired(30, 100, 30.1)).toBe(1);
    // Exact integer division: 70/100 -> 75% = 500/25 = 20 exactly
    expect(calculateAdditionalClassesRequired(70, 100, 75)).toBe(20);
    // Exact integer with decimal target: 10/20 -> 50%, target 60% = (1200-1000)/40 = 5
    expect(calculateAdditionalClassesRequired(10, 20, 60)).toBe(5);
  });

  it('Handles edge cases: zero total, 100% target, huge numbers, invalid inputs', () => {
    expect(calculateAttendancePercentage(0, 0)).toBe(0);
    expect(calculateAdditionalClassesRequired(0, 0, 75)).toBe(1);
    expect(analyzeTarget(0, 0, 75).achieved).toBe(false);

    // 100% target unreachable when already missed a class
    const unreachable = analyzeTarget(9, 10, 100);
    expect(unreachable.achievable).toBe(false);
    expect(unreachable.additionalRequired).toBeNull();

    // 100% target when 10/10
    const perfect = analyzeTarget(10, 10, 100);
    expect(perfect.achievable).toBe(true);
    expect(perfect.achieved).toBe(true);
    expect(perfect.additionalRequired).toBe(0);

    // Large numbers
    expect(calculateAttendancePercentage(7500000, 10000000)).toBe(75);
    expect(calculateAdditionalClassesRequired(700000, 1000000, 75)).toBe(200000);

    // Validation checks
    expect(validateAttendanceInputs(-1, 0).valid).toBe(false);
    expect(validateAttendanceInputs(10, 11).valid).toBe(false);
    expect(validateAttendanceInputs(10.5, 5).valid).toBe(false);
    expect(validateAttendanceInputs(10, 5, 105).valid).toBe(false);
    expect(validateAttendanceInputs(10, 5, 0).valid).toBe(false);
    expect(validateAttendanceInputs(10, 5, 75.5).valid).toBe(true);
  });

  it('Classifies attendance statuses accurately', () => {
    expect(getAttendanceStatus(0, 0, 75)).toBe('No Classes');
    expect(getAttendanceStatus(90, 100, 75)).toBe('Excellent');
    expect(getAttendanceStatus(78, 100, 75)).toBe('Good');
    expect(getAttendanceStatus(68, 100, 75)).toBe('Needs Attention');
    expect(getAttendanceStatus(50, 100, 75)).toBe('Critical');
  });

  it('Simulates upcoming scenarios and subject aggregation accurately', () => {
    const suite = buildScenarioSuite({
      currentTotal: 100,
      currentAttended: 70,
      upcomingClasses: 10,
      plannedAttend: 8,
      plannedMiss: 2,
      target: 75,
    });
    expect(suite.custom.projectedAttended).toBe(78);
    expect(suite.custom.projectedTotal).toBe(110);
    expect(suite.custom.projectedPercentage).toBe(70.91);
    expect(suite.custom.meetsTarget).toBe(false);
    expect(suite.presets.length).toBe(5);

    const agg = aggregateSubjects([
      { id: '1', name: 'Java', totalClasses: 40, attendedClasses: 36, targetPercentage: 75, updatedAt: '' },
      { id: '2', name: 'DBMS', totalClasses: 60, attendedClasses: 44, targetPercentage: 75, updatedAt: '' },
    ]);
    expect(agg.totalClasses).toBe(100);
    expect(agg.attendedClasses).toBe(80);
    expect(agg.missedClasses).toBe(20);
    expect(agg.overallPercentage).toBe(80);
    expect(agg.status).toBe('Good');
  });
});
