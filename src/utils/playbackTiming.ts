export type GuidedPlaybackSpeed = 0.5 | 1 | 1.5 | 2;

export type GuidedSectionPhase =
  | 'preparing'
  | 'camera_transition'
  | 'explaining'
  | 'demonstrating'
  | 'completed';

export type GuidedPlacementPreference = 'auto' | 'left' | 'right' | 'bottom' | 'collapsed';
export type ResolvedCardDock = 'left' | 'right' | 'bottom-left' | 'bottom-right' | 'bottom-sheet' | 'collapsed';

export interface ProjectedSubjectBounds {
  /** Normalized viewport coordinates [0..1] where (0,0) is top-left */
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  centerX: number;
  centerY: number;
  /** Whether at least part of the subject is in front of the camera and inside viewport */
  visible: boolean;
}

export interface GuidedAnchorCallout {
  assetId: string;
  label: string;
  sublabel: string;
  nx: number;
  ny: number;
  visible: boolean;
  isPrimary: boolean;
}

export interface GuidedStepTimingInput {
  elapsedSec: number;
  cameraArrived: boolean;
  cameraElapsedSec: number;
  minReadSec: number;
  demonstrationDurationSec: number;
  voiceEnabled: boolean;
  voiceSupported: boolean;
  narrationFinished: boolean;
  speed: GuidedPlaybackSpeed;
}

export interface GuidedStepTimingState {
  phase: GuidedSectionPhase;
  readingComplete: boolean;
  animationComplete: boolean;
  narrationComplete: boolean;
  readyToAdvance: boolean;
  progressPct: number;
}

/**
 * Evaluates the synchronized state machine for a guided demonstration section.
 * Guarantees a section never advances before:
 * 1) Camera transition has arrived (or safety timeout after user interaction)
 * 2) 3D demonstration animation duration has completed
 * 3) Minimum reading time has elapsed (when voice off) OR voice narration actually finished (when voice on)
 */
export function evaluateGuidedStepState(input: GuidedStepTimingInput): GuidedStepTimingState {
  const {
    elapsedSec,
    cameraArrived,
    cameraElapsedSec,
    minReadSec,
    demonstrationDurationSec,
    voiceEnabled,
    voiceSupported,
    narrationFinished,
    speed,
  } = input;

  // Reading requirement scales gently with selected playback speed while remaining comfortable at 1x
  const effectiveMinReadSec = Math.max(4, minReadSec / Math.max(0.5, speed));
  const effectiveDemoSec = Math.max(5, demonstrationDurationSec / Math.max(0.5, speed));

  const readingComplete = elapsedSec >= effectiveMinReadSec;
  const animationComplete = cameraArrived && elapsedSec >= effectiveDemoSec;
  const activeVoice = voiceEnabled && voiceSupported;
  const narrationComplete = activeVoice ? narrationFinished : readingComplete;

  const readyToAdvance = cameraArrived && animationComplete && narrationComplete;

  let phase: GuidedSectionPhase = 'preparing';
  if (readyToAdvance) {
    phase = 'completed';
  } else if (!cameraArrived && cameraElapsedSec < 0.15 && elapsedSec < 0.15) {
    phase = 'preparing';
  } else if (!cameraArrived) {
    phase = 'camera_transition';
  } else if (!narrationComplete) {
    phase = 'explaining';
  } else {
    phase = 'demonstrating';
  }

  // Smooth progress estimate bounded below 100% until all conditions truly finish
  const rawFraction = Math.min(
    1,
    Math.max(
      elapsedSec / Math.max(effectiveDemoSec, effectiveMinReadSec),
      cameraArrived ? 0.18 : 0.08
    )
  );
  const progressPct = readyToAdvance ? 100 : Math.min(97, Math.max(4, rawFraction * 100));

  return {
    phase,
    readingComplete,
    animationComplete,
    narrationComplete,
    readyToAdvance,
    progressPct,
  };
}

/**
 * Unified visual animation speed multiplier across 3D vehicles, turbines, energy flows,
 * clouds, and sensors.
 * - Guided mode (0.5x..2x): exact linear scaling.
 * - Manual mode (0.5x..600x): linear up to 2x, then smooth logarithmic compression for high time-lapse.
 */
export function getVisualSpeedMultiplier(speedMult: number, isGuided: boolean): number {
  const safe = Number.isFinite(speedMult) ? Math.max(0.1, speedMult) : 1;
  if (isGuided) {
    return Math.min(2.5, Math.max(0.25, safe));
  }
  if (safe <= 2) {
    return safe;
  }
  return Math.min(3.8, 2 + Math.log10(safe / 2) * 0.72);
}

/**
 * Camera damping lambda scaled consistently by playback speed.
 */
export function getCameraTransitionLambda(baseLambda: number, speed: number, isGuided: boolean): number {
  const factor = isGuided ? Math.min(2.2, Math.max(0.45, speed)) : 1;
  return baseLambda * factor;
}

/**
 * Maps guided playback speed (0.5x..2x) to a natural, intelligible Web Speech rate.
 */
export function getGuidedVoiceRate(speed: GuidedPlaybackSpeed): number {
  switch (speed) {
    case 0.5:
      return 0.72;
    case 1:
      return 1.0;
    case 1.5:
      return 1.35;
    case 2:
      return 1.68;
    default:
      return 1.0;
  }
}

/**
 * Slices remaining narration text cleanly at a word boundary when speed changes mid-speech
 * so narration resumes from where it left off rather than restarting from word 1.
 */
export function sliceRemainingNarration(fullText: string, spokenCharIndex: number): string {
  const trimmed = fullText.trim();
  if (!trimmed || spokenCharIndex <= 0) return trimmed;
  if (spokenCharIndex >= trimmed.length - 4) return '';

  // Snap backward slightly to start of current word for clean audio phrasing
  let start = Math.min(spokenCharIndex, trimmed.length - 1);
  while (start > 0 && !/\s/.test(trimmed[start - 1])) {
    start--;
  }
  return trimmed.slice(start).trim();
}

interface CandidateRect {
  dock: Exclude<ResolvedCardDock, 'bottom-sheet' | 'collapsed'>;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Computes an adaptive non-occluding overlay card dock from the projected 2D screen bounding
 * box of the active 3D subject(s). Keeps the explained 3D asset clearly visible while clamping
 * safely within viewport margins.
 */
export function computeNonOccludingPlacement(params: {
  subject: ProjectedSubjectBounds | null;
  viewportWidth: number;
  viewportHeight: number;
  preference: GuidedPlacementPreference;
}): ResolvedCardDock {
  const { subject, viewportWidth, viewportHeight, preference } = params;

  if (preference === 'collapsed') return 'collapsed';
  const isMobile = viewportWidth < 768;
  if (isMobile) {
    if (preference === 'left' || preference === 'right') {
      return 'bottom-sheet';
    }
    return 'bottom-sheet';
  }

  if (preference === 'left') return 'left';
  if (preference === 'right') return 'right';
  if (preference === 'bottom') return 'bottom-left';

  if (!subject || !subject.visible) {
    return 'left';
  }

  // Normalized candidate footprints matching desktop card dimensions (~360px wide on desktop)
  const cardNormW = Math.min(0.4, Math.max(0.26, 365 / Math.max(800, viewportWidth)));
  const cardNormH = Math.min(0.62, Math.max(0.42, 340 / Math.max(600, viewportHeight)));
  const topSafe = 0.14;
  const edgePad = 0.018;

  const candidates: CandidateRect[] = [
    {
      dock: 'left',
      x0: edgePad,
      y0: topSafe,
      x1: edgePad + cardNormW,
      y1: Math.min(0.97, topSafe + cardNormH),
    },
    {
      dock: 'right',
      x0: 1 - edgePad - cardNormW,
      y0: topSafe,
      x1: 1 - edgePad,
      y1: Math.min(0.97, topSafe + cardNormH),
    },
    {
      dock: 'bottom-left',
      x0: edgePad,
      y0: Math.max(topSafe, 1 - edgePad - cardNormH * 0.85),
      x1: edgePad + cardNormW * 1.06,
      y1: 1 - edgePad,
    },
    {
      dock: 'bottom-right',
      x0: 1 - edgePad - cardNormW * 1.06,
      y0: Math.max(topSafe, 1 - edgePad - cardNormH * 0.85),
      x1: 1 - edgePad,
      y1: 1 - edgePad,
    },
  ];

  // Expand subject bounds slightly for visual breathing room around callouts & rings
  const pad = 0.045;
  const sMinX = Math.max(0, subject.minX - pad);
  const sMaxX = Math.min(1, subject.maxX + pad);
  const sMinY = Math.max(0, subject.minY - pad);
  const sMaxY = Math.min(1, subject.maxY + pad);

  let bestDock: CandidateRect['dock'] = 'left';
  let bestScore = Infinity;

  for (const cand of candidates) {
    const ix0 = Math.max(cand.x0, sMinX);
    const iy0 = Math.max(cand.y0, sMinY);
    const ix1 = Math.min(cand.x1, sMaxX);
    const iy1 = Math.min(cand.y1, sMaxY);
    const overlapW = Math.max(0, ix1 - ix0);
    const overlapH = Math.max(0, iy1 - iy0);
    const overlapArea = overlapW * overlapH;

    // Distance between candidate center and subject center (reward placing card on opposite side)
    const cx = (cand.x0 + cand.x1) / 2;
    const cy = (cand.y0 + cand.y1) / 2;
    const dist = Math.hypot(cx - subject.centerX, cy - subject.centerY);

    // Slight preference tie-breaker for side rails ('left'/'right') on wide screens when zero overlap
    const layoutBonus = cand.dock === 'left' || cand.dock === 'right' ? -0.04 : 0;
    const score = overlapArea * 100 - dist + layoutBonus;

    if (score < bestScore) {
      bestScore = score;
      bestDock = cand.dock;
    }
  }

  return bestDock;
}
