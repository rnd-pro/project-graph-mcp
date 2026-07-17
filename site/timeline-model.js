const DURATION_MS = 10000;

const PHASES = Object.freeze({
  SOURCE: 'source',
  PARSE: 'parse',
  SKELETON: 'skeleton',
  FOCUS: 'focus',
  RESULT: 'result'
});

const LANDMARKS = Object.freeze({
  [PHASES.SOURCE]: 0,
  [PHASES.PARSE]: 2000,
  [PHASES.SKELETON]: 4000,
  [PHASES.FOCUS]: 6000,
  [PHASES.RESULT]: 8000
});

const BEATS = Object.freeze([
  Object.freeze({
    phase: PHASES.SOURCE,
    label: 'Source Tree',
    explanation: 'source files and changesets loaded',
    startMs: LANDMARKS[PHASES.SOURCE],
    endMs: LANDMARKS[PHASES.PARSE] - 1,
    caption: 'Identify code files in your workspace, including imports and dependency relations.'
  }),
  Object.freeze({
    phase: PHASES.PARSE,
    label: 'AST Parser',
    explanation: 'producing structural facts from code',
    startMs: LANDMARKS[PHASES.PARSE],
    endMs: LANDMARKS[PHASES.SKELETON] - 1,
    caption: 'Language adapters parse code (e.g. JS AST via Acorn, other languages via custom adapters).'
  }),
  Object.freeze({
    phase: PHASES.SKELETON,
    label: 'Compact Skeleton',
    explanation: 'minified symbols and aliases generated',
    startMs: LANDMARKS[PHASES.SKELETON],
    endMs: LANDMARKS[PHASES.FOCUS] - 1,
    caption: 'Compact the project into an AI-efficient structure by substituting long names with short symbols.'
  }),
  Object.freeze({
    phase: PHASES.FOCUS,
    label: 'Focus Zone',
    explanation: 'isolating relevant code context via git diff',
    startMs: LANDMARKS[PHASES.FOCUS],
    endMs: LANDMARKS[PHASES.RESULT] - 1,
    caption: 'Identify files changed in your recent git diff or match explicit target focus requests.'
  }),
  Object.freeze({
    phase: PHASES.RESULT,
    label: 'MCP Result',
    explanation: 'structured context delivered to AI agent',
    startMs: LANDMARKS[PHASES.RESULT],
    endMs: DURATION_MS,
    caption: 'Deliver compact structured context, dead code warnings, or dependency graphs directly to the AI.'
  })
]);

function assertFiniteTime(timeMs) {
  if (typeof timeMs !== 'number' || !Number.isFinite(timeMs)) {
    throw new TypeError('Time must be a finite number');
  }
}

function clampTime(timeMs) {
  assertFiniteTime(timeMs);
  const val = Math.min(Math.max(timeMs, 0), DURATION_MS);
  return val;
}

function wrapTime(timeMs) {
  assertFiniteTime(timeMs);
  const val = ((timeMs % DURATION_MS) + DURATION_MS) % DURATION_MS;
  return val;
}

function getBeatAtTime(timeMs) {
  const clampedTime = clampTime(timeMs);
  let found = BEATS[0];
  for (let i = 0; i < BEATS.length; i++) {
    if (clampedTime >= BEATS[i].startMs) {
      found = BEATS[i];
    }
  }
  return found;
}

function getProgressInPhase(timeMs) {
  const clampedTime = clampTime(timeMs);
  const beat = getBeatAtTime(clampedTime);
  const duration = beat.endMs - beat.startMs;
  let progress = 1;
  if (duration > 0) {
    const val = (clampedTime - beat.startMs) / duration;
    progress = Math.min(Math.max(val, 0), 1);
  }
  return progress;
}

function getStateAtTime(timeMs) {
  const clampedTime = clampTime(timeMs);
  const beat = getBeatAtTime(clampedTime);
  const progress = getProgressInPhase(clampedTime);

  const state = {
    phase: beat.phase,
    label: beat.label,
    explanation: beat.explanation,
    caption: beat.caption,
    phaseProgress: progress
  };
  return state;
}

// --- MODULE EXPORTS ---
export {
  DURATION_MS,
  PHASES,
  LANDMARKS,
  BEATS,
  assertFiniteTime,
  clampTime,
  wrapTime,
  getBeatAtTime,
  getProgressInPhase,
  getStateAtTime
};
