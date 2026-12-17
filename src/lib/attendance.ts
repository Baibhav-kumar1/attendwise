import type {
  AttendanceStatus,
  ScenarioInput,
  ScenarioResult,
  SubjectRecord,
  TargetAnalysis,
  ValidationResult,
} from '../types/attendance';

export const DEFAULT_TARGETS: readonly number[] = [91, 86, 81, 75, 60];
export const MAX_SAFE_CLASSES = 1_000_000_000;

/**
 * Rounds a number cleanly to a fixed number of decimal places without binary drift.
 */
export function roundTo(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Normalizes minor IEEE-754 floating-point drift before ceiling/floor operations.
 */
function stabilizeFloat(value: number): number {
  return Number(value.toFixed(10));
}

/**
 * Validates attendance calculator inputs against domain rules.
 */
export function validateAttendanceInputs(
  total: number,
  attended: number,
  target?: number
): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  if (!Number.isFinite(total) || Number.isNaN(total)) {
    errors.total = 'Enter a valid number for total classes conducted.';
  } else if (total < 0) {
    errors.total = 'Total classes cannot be negative.';
  } else if (!Number.isInteger(total)) {
    errors.total = 'Total classes must be a whole number.';
  } else if (total > MAX_SAFE_CLASSES) {
    errors.total = `Total classes cannot exceed ${MAX_SAFE_CLASSES.toLocaleString()}.`;
  }

  if (!Number.isFinite(attended) || Number.isNaN(attended)) {
    errors.attended = 'Enter a valid number for classes attended.';
  } else if (attended < 0) {
    errors.attended = 'Attended classes cannot be negative.';
  } else if (!Number.isInteger(attended)) {
    errors.attended = 'Attended classes must be a whole number.';
  } else if (Number.isFinite(total) && attended > total) {
    errors.attended = 'Attended classes cannot exceed total classes conducted.';
  }

  if (target !== undefined) {
    if (!Number.isFinite(target) || Number.isNaN(target)) {
      errors.target = 'Enter a valid target percentage.';
    } else if (target <= 0 || target > 100) {
      errors.target = 'Target percentage must be between 0.1% and 100%.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Calculates current attendance percentage safely (returns 0 when total is 0).
 */
export function calculateAttendancePercentage(attended: number, total: number): number {
  if (!Number.isFinite(attended) || !Number.isFinite(total) || total <= 0 || attended < 0) {
    return 0;
  }
  const safeAttended = Math.min(attended, total);
  return roundTo((safeAttended / total) * 100, 2);
}

/**
 * Calculates exact raw percentage without display rounding for threshold checks.
 */
export function calculateRawPercentage(attended: number, total: number): number {
  if (!Number.isFinite(attended) || !Number.isFinite(total) || total <= 0 || attended < 0) {
    return 0;
  }
  return stabilizeFloat((Math.min(attended, total) / total) * 100);
}

/**
 * Calculates classes missed safely.
 */
export function calculateMissedClasses(attended: number, total: number): number {
  if (!Number.isFinite(attended) || !Number.isFinite(total) || total < 0 || attended < 0) {
    return 0;
  }
  return Math.max(0, Math.round(total - Math.min(attended, total)));
}

/**
 * Calculates the minimum number of consecutive classes required to reach target P:
 * N = max(0, ceil((P * T - 100 * A) / (100 - P)))
 * Returns null only if P >= 100 and A < T (mathematically unreachable).
 */
export function calculateAdditionalClassesRequired(
  attended: number,
  total: number,
  targetPercentage: number
): number | null {
  if (
    !Number.isFinite(attended) ||
    !Number.isFinite(total) ||
    !Number.isFinite(targetPercentage) ||
    total < 0 ||
    attended < 0 ||
    attended > total ||
    targetPercentage <= 0 ||
    targetPercentage > 100
  ) {
    return null;
  }

  if (total === 0) {
    return targetPercentage > 0 ? 1 : 0;
  }

  if (targetPercentage >= 100) {
    return attended === total ? 0 : null;
  }

  const numerator = stabilizeFloat(targetPercentage * total - 100 * attended);
  if (numerator <= 0) {
    return 0;
  }

  const denominator = stabilizeFloat(100 - targetPercentage);
  const rawRequired = stabilizeFloat(numerator / denominator);
  return Math.max(0, Math.ceil(rawRequired));
}

/**
 * Reverse calculation: maximum future consecutive classes a student can miss
 * while maintaining 100 * A / (T + M) >= P.
 * Returns null when targetPercentage <= 0 (unbounded).
 */
export function calculateMissableClasses(
  attended: number,
  total: number,
  targetPercentage: number
): number | null {
  if (
    !Number.isFinite(attended) ||
    !Number.isFinite(total) ||
    !Number.isFinite(targetPercentage) ||
    total < 0 ||
    attended < 0 ||
    attended > total
  ) {
    return 0;
  }

  if (targetPercentage <= 0) {
    return null;
  }

  if (total === 0 || attended === 0) {
    return 0;
  }

  const numerator = stabilizeFloat(100 * attended - targetPercentage * total);
  if (numerator < 0) {
    return 0;
  }

  const maxMissable = stabilizeFloat(numerator / targetPercentage);
  return Math.max(0, Math.floor(maxMissable));
}

/**
 * Determines academic attendance status relative to a target threshold (default 75%).
 */
export function getAttendanceStatus(
  attended: number,
  total: number,
  targetPercentage = 75
): AttendanceStatus {
  if (total <= 0) return 'No Classes';

  const rawPct = calculateRawPercentage(attended, total);
  const excellentThreshold = Math.min(95, Math.max(85, targetPercentage + 10));
  const criticalThreshold = Math.max(50, targetPercentage - 15);

  if (rawPct >= excellentThreshold) return 'Excellent';
  if (rawPct >= targetPercentage) return 'Good';
  if (rawPct >= criticalThreshold) return 'Needs Attention';
  return 'Critical';
}

/**
 * Generates dynamic, supportive, non-judgmental guidance for a given target.
 */
export function buildTargetMessage(
  target: number,
  achieved: boolean,
  achievable: boolean,
  additionalRequired: number | null,
  missableClasses: number | null,
  total: number
): string {
  if (total === 0) {
    return `Attend your next class to establish your ${target}% baseline.`;
  }

  if (!achievable) {
    return `Reaching ${target}% is mathematically unreachable after missing a class, so focus on maximizing your streak.`;
  }

  if (achieved) {
    if (missableClasses === null) {
      return `Excellent! You have already crossed your ${target}% target.`;
    }
    if (missableClasses === 0) {
      return `You are right on your ${target}% target. Attending the next class builds a buffer.`;
    }
    if (missableClasses === 1) {
      return `You have crossed your ${target}% target, with room to miss 1 class safely.`;
    }
    if (missableClasses <= 3) {
      return `Be careful! Missing more than ${missableClasses} classes could put your attendance below ${target}%.`;
    }
    return `Excellent! You have already crossed your ${target}% target and can safely miss up to ${missableClasses} classes.`;
  }

  const needed = additionalRequired ?? 0;
  if (needed === 1) {
    return `Attend the next 1 class to reach your ${target}% target.`;
  }
  return `Attend the next ${needed} classes to reach your ${target}% target.`;
}

/**
 * Produces complete target analysis for a single target percentage.
 */
export function analyzeTarget(
  attended: number,
  total: number,
  target: number
): TargetAnalysis {
  const currentPercentage = calculateAttendancePercentage(attended, total);
  const additionalRequired = calculateAdditionalClassesRequired(attended, total, target);
  const achievable = additionalRequired !== null;
  const achieved = total > 0 && additionalRequired === 0;
  const missableClasses = achieved
    ? calculateMissableClasses(attended, total, target)
    : 0;

  let projectedPercentage: number | null = null;
  if (achievable && additionalRequired !== null) {
    projectedPercentage = calculateAttendancePercentage(
      attended + additionalRequired,
      total + additionalRequired
    );
  }

  return {
    target,
    currentPercentage,
    achieved,
    achievable,
    additionalRequired,
    projectedPercentage,
    missableClasses,
    statusMessage: buildTargetMessage(
      target,
      achieved,
      achievable,
      additionalRequired,
      missableClasses,
      total
    ),
  };
}

/**
 * Evaluates multiple attendance targets in descending or provided order.
 */
export function analyzeAllTargets(
  attended: number,
  total: number,
  targets: readonly number[] = DEFAULT_TARGETS
): TargetAnalysis[] {
  return targets.map((target) => analyzeTarget(attended, total, target));
}

/**
 * Simulates a single future scenario given upcoming attend and miss counts.
 */
export function simulateScenario(
  currentAttended: number,
  currentTotal: number,
  attendCount: number,
  missCount: number,
  target: number,
  label: string,
  description: string
): ScenarioResult {
  const safeAttend = Math.max(0, Math.round(attendCount));
  const safeMiss = Math.max(0, Math.round(missCount));
  const upcomingTotal = safeAttend + safeMiss;
  const projectedTotal = currentTotal + upcomingTotal;
  const projectedAttended = currentAttended + safeAttend;

  const currentPct = calculateAttendancePercentage(currentAttended, currentTotal);
  const projectedPercentage = calculateAttendancePercentage(projectedAttended, projectedTotal);
  const deltaPercentage = roundTo(projectedPercentage - currentPct, 2);
  const rawProjected = calculateRawPercentage(projectedAttended, projectedTotal);

  return {
    label,
    description,
    upcomingTotal,
    attendCount: safeAttend,
    missCount: safeMiss,
    projectedTotal,
    projectedAttended,
    projectedPercentage,
    deltaPercentage,
    meetsTarget: projectedTotal > 0 && rawProjected >= target,
  };
}

/**
 * Generates custom scenario + preset quick comparisons for the Scenario Simulator.
 */
export function buildScenarioSuite(input: ScenarioInput): {
  custom: ScenarioResult;
  presets: ScenarioResult[];
} {
  const upcoming = Math.max(0, Math.round(input.upcomingClasses));
  const safeAttend = Math.min(upcoming, Math.max(0, Math.round(input.plannedAttend)));
  const safeMiss = Math.max(0, upcoming - safeAttend);

  const custom = simulateScenario(
    input.currentAttended,
    input.currentTotal,
    safeAttend,
    safeMiss,
    input.target,
    'Your Planned Scenario',
    `Attend ${safeAttend} & miss ${safeMiss} of ${upcoming} upcoming classes`
  );

  const horizon = Math.max(upcoming, 5);

  const presets: ScenarioResult[] = [
    simulateScenario(
      input.currentAttended,
      input.currentTotal,
      upcoming,
      0,
      input.target,
      'Attend every upcoming class',
      `100% attendance across ${upcoming} upcoming class${upcoming === 1 ? '' : 'es'}`
    ),
    simulateScenario(
      input.currentAttended,
      input.currentTotal,
      Math.max(0, horizon - 1),
      1,
      input.target,
      'Miss one class',
      `Miss 1 class and attend ${Math.max(0, horizon - 1)} of next ${horizon}`
    ),
    simulateScenario(
      input.currentAttended,
      input.currentTotal,
      Math.max(0, horizon - 3),
      3,
      input.target,
      'Miss three classes',
      `Miss 3 classes and attend ${Math.max(0, horizon - 3)} of next ${horizon}`
    ),
    simulateScenario(
      input.currentAttended,
      input.currentTotal,
      Math.max(0, horizon - 5),
      5,
      input.target,
      'Miss five classes',
      `Miss 5 classes and attend ${Math.max(0, horizon - 5)} of next ${horizon}`
    ),
    simulateScenario(
      input.currentAttended,
      input.currentTotal,
      10,
      0,
      input.target,
      'Attend 100% of next 10 classes',
      'Perfect 10-class recovery streak'
    ),
  ];

  return { custom, presets };
}

/**
 * Aggregates overall attendance metrics across a list of subjects.
 */
export function aggregateSubjects(subjects: SubjectRecord[], primaryTarget = 75) {
  const totalClasses = subjects.reduce((sum, s) => sum + Math.max(0, s.totalClasses), 0);
  const attendedClasses = subjects.reduce(
    (sum, s) => sum + Math.min(Math.max(0, s.attendedClasses), Math.max(0, s.totalClasses)),
    0
  );
  const missedClasses = calculateMissedClasses(attendedClasses, totalClasses);
  const overallPercentage = calculateAttendancePercentage(attendedClasses, totalClasses);
  const status = getAttendanceStatus(attendedClasses, totalClasses, primaryTarget);

  return {
    totalClasses,
    attendedClasses,
    missedClasses,
    overallPercentage,
    status,
  };
}
