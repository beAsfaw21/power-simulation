import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNonOccludingPlacement,
  evaluateGuidedStepState,
  getCameraTransitionLambda,
  getGuidedVoiceRate,
  getVisualSpeedMultiplier,
  sliceRemainingNarration,
} from './playbackTiming';

test('evaluateGuidedStepState never advances prematurely before camera, animation, reading, and narration complete', () => {
  // Camera still moving -> camera_transition, not ready
  const s1 = evaluateGuidedStepState({
    elapsedSec: 12,
    cameraArrived: false,
    cameraElapsedSec: 1.5,
    minReadSec: 8,
    demonstrationDurationSec: 12,
    voiceEnabled: false,
    voiceSupported: true,
    narrationFinished: false,
    speed: 1,
  });
  assert.equal(s1.phase, 'camera_transition');
  assert.equal(s1.readyToAdvance, false);

  // Camera arrived, voice enabled, reading time elapsed, demo elapsed, BUT narration still speaking -> explaining, NOT ready!
  const s2 = evaluateGuidedStepState({
    elapsedSec: 18,
    cameraArrived: true,
    cameraElapsedSec: 18,
    minReadSec: 9,
    demonstrationDurationSec: 14,
    voiceEnabled: true,
    voiceSupported: true,
    narrationFinished: false,
    speed: 1,
  });
  assert.equal(s2.phase, 'explaining');
  assert.equal(s2.narrationComplete, false);
  assert.equal(s2.readyToAdvance, false);

  // Camera arrived, narration finished early, demo animation still finishing -> demonstrating, NOT ready!
  const s3 = evaluateGuidedStepState({
    elapsedSec: 9,
    cameraArrived: true,
    cameraElapsedSec: 9,
    minReadSec: 8,
    demonstrationDurationSec: 16,
    voiceEnabled: true,
    voiceSupported: true,
    narrationFinished: true,
    speed: 1,
  });
  assert.equal(s3.phase, 'demonstrating');
  assert.equal(s3.animationComplete, false);
  assert.equal(s3.readyToAdvance, false);

  // Voice off: must wait for BOTH effectiveMinReadSec and effectiveDemoSec
  const s4 = evaluateGuidedStepState({
    elapsedSec: 16,
    cameraArrived: true,
    cameraElapsedSec: 16,
    minReadSec: 10,
    demonstrationDurationSec: 16,
    voiceEnabled: false,
    voiceSupported: true,
    narrationFinished: false,
    speed: 1,
  });
  assert.equal(s4.phase, 'completed');
  assert.equal(s4.readyToAdvance, true);
  assert.equal(s4.progressPct, 100);

  // At 2x speed, effective thresholds halve cleanly (respecting safe floors)
  const s5 = evaluateGuidedStepState({
    elapsedSec: 8,
    cameraArrived: true,
    cameraElapsedSec: 8,
    minReadSec: 10,
    demonstrationDurationSec: 16,
    voiceEnabled: false,
    voiceSupported: true,
    narrationFinished: false,
    speed: 2,
  });
  assert.equal(s5.readyToAdvance, true);
});

test('speed scaling helpers are monotonic and consistent between guided and manual modes', () => {
  assert.equal(getVisualSpeedMultiplier(0.5, true), 0.5);
  assert.equal(getVisualSpeedMultiplier(1, true), 1);
  assert.equal(getVisualSpeedMultiplier(1.5, true), 1.5);
  assert.equal(getVisualSpeedMultiplier(2, true), 2);

  // Manual high time-lapse compresses smoothly without blowing up
  const v60 = getVisualSpeedMultiplier(60, false);
  const v600 = getVisualSpeedMultiplier(600, false);
  assert.ok(v60 > 2 && v60 < v600 && v600 <= 3.8);

  assert.ok(getCameraTransitionLambda(3.2, 2, true) > getCameraTransitionLambda(3.2, 1, true));
  assert.ok(getGuidedVoiceRate(0.5) < getGuidedVoiceRate(1));
  assert.ok(getGuidedVoiceRate(1) < getGuidedVoiceRate(1.5));
  assert.ok(getGuidedVoiceRate(1.5) < getGuidedVoiceRate(2));
});

test('sliceRemainingNarration resumes at clean word boundaries without restarting from word 1', () => {
  const script = 'Welcome to the ResilientGrid-AI community microgrid in Adama.';
  assert.equal(sliceRemainingNarration(script, 0), script);
  assert.equal(
    sliceRemainingNarration(script, 19),
    'ResilientGrid-AI community microgrid in Adama.'
  );
  assert.equal(sliceRemainingNarration(script, script.length - 2), '');
});

test('computeNonOccludingPlacement moves card away from projected 3D subject bounds', () => {
  // Subject on the left side of the viewport -> should place card on the right
  const rightDock = computeNonOccludingPlacement({
    subject: {
      minX: 0.05,
      maxX: 0.36,
      minY: 0.25,
      maxY: 0.72,
      centerX: 0.2,
      centerY: 0.48,
      visible: true,
    },
    viewportWidth: 1440,
    viewportHeight: 900,
    preference: 'auto',
  });
  assert.ok(rightDock === 'right' || rightDock === 'bottom-right');

  // Subject on the right side of the viewport -> should place card on the left
  const leftDock = computeNonOccludingPlacement({
    subject: {
      minX: 0.62,
      maxX: 0.94,
      minY: 0.22,
      maxY: 0.74,
      centerX: 0.78,
      centerY: 0.48,
      visible: true,
    },
    viewportWidth: 1440,
    viewportHeight: 900,
    preference: 'auto',
  });
  assert.ok(leftDock === 'left' || leftDock === 'bottom-left');

  // Mobile viewport uses collapsible bottom sheet
  const mobileDock = computeNonOccludingPlacement({
    subject: {
      minX: 0.2,
      maxX: 0.8,
      minY: 0.2,
      maxY: 0.7,
      centerX: 0.5,
      centerY: 0.45,
      visible: true,
    },
    viewportWidth: 390,
    viewportHeight: 844,
    preference: 'auto',
  });
  assert.equal(mobileDock, 'bottom-sheet');

  // Manual override respected
  assert.equal(
    computeNonOccludingPlacement({
      subject: null,
      viewportWidth: 1440,
      viewportHeight: 900,
      preference: 'collapsed',
    }),
    'collapsed'
  );
});
