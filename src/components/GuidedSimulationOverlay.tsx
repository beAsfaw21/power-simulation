import React, { useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RefreshCw,
  X,
  Volume2,
  VolumeX,
  Info,
  ChevronDown,
  ChevronUp,
  FastForward,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { ExperienceMode, ExperienceStep } from '../data/guidedExperiences';
import { HourlySimulationStep } from '../types/microgrid';

export type GuidedPlaybackSpeed = 0.5 | 1 | 1.5 | 2;
const SPEED_OPTIONS: GuidedPlaybackSpeed[] = [0.5, 1, 1.5, 2];

interface GuidedSimulationOverlayProps {
  mode: ExperienceMode;
  steps: ExperienceStep[];
  currentStepIndex: number;
  stepProgressPct: number;
  isPlaying: boolean;
  speed: GuidedPlaybackSpeed;
  voiceEnabled: boolean;
  voiceSupported: boolean;
  currentStepData: HourlySimulationStep;
  formattedTime: string;
  pythonBackendConnected: boolean;
  onTogglePlay: () => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onSelectStep: (index: number) => void;
  onReplayStep: () => void;
  onRestartAll: () => void;
  onSkipIntro: () => void;
  onChangeSpeed: (speed: GuidedPlaybackSpeed) => void;
  onToggleVoice: () => void;
  onExit: () => void;
}

export const GuidedSimulationOverlay: React.FC<GuidedSimulationOverlayProps> = ({
  mode,
  steps,
  currentStepIndex,
  stepProgressPct,
  isPlaying,
  speed,
  voiceEnabled,
  voiceSupported,
  currentStepData,
  formattedTime,
  pythonBackendConnected,
  onTogglePlay,
  onPrevStep,
  onNextStep,
  onSelectStep,
  onReplayStep,
  onRestartAll,
  onSkipIntro,
  onChangeSpeed,
  onToggleVoice,
  onExit,
}) => {
  const [showTechDetails, setShowTechDetails] = useState(false);

  const stepMeta = steps[currentStepIndex] ?? steps[0];
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === steps.length - 1;

  const p1Pct =
    currentStepData.p1DemandKw > 0
      ? Math.min(100, (currentStepData.p1ServedKw / currentStepData.p1DemandKw) * 100)
      : 100;
  const p2Pct =
    currentStepData.p2DemandKw > 0
      ? Math.min(100, (currentStepData.p2ServedKw / currentStepData.p2DemandKw) * 100)
      : 100;
  const p3Pct =
    currentStepData.p3DemandKw > 0
      ? Math.min(100, (currentStepData.p3ServedKw / currentStepData.p3DemandKw) * 100)
      : 100;

  const epistemicTone =
    stepMeta.epistemicTag === 'Simulated Model'
      ? 'text-cyan-300'
      : stepMeta.epistemicTag === 'Proposed Strategy Demo'
      ? 'text-amber-300'
      : stepMeta.epistemicTag === 'Illustrative Scenario'
      ? 'text-sky-300'
      : 'text-emerald-300';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* TOP BAR: Compact Step Progress & Exit Controls */}
      <div className="pointer-events-auto mx-auto w-full max-w-4xl bg-[#0B0F17]/95 border border-slate-700/90 rounded-lg px-3 py-2 shadow-xl space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">
              {mode === 'guided' ? 'Guided Microgrid Walkthrough' : '2-Min Project Overview'}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-xs font-mono-tabular text-cyan-300 font-semibold whitespace-nowrap">
              Step {currentStepIndex + 1} of {steps.length}
            </span>
            <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
            <span className={`text-[11px] font-medium whitespace-nowrap ${epistemicTone}`}>
              {stepMeta.epistemicTag}
              {stepMeta.epistemicTag === 'Proposed Strategy Demo' && !pythonBackendConnected
                ? ' (Browser Prototype)'
                : ''}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {mode === 'guided' && isFirstStep && (
              <button
                type="button"
                onClick={onSkipIntro}
                className="px-2.5 py-1 rounded text-[11px] font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center gap-1 whitespace-nowrap"
              >
                <FastForward className="w-3 h-3 text-cyan-400" />
                <span>Skip Introduction</span>
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className="px-2.5 py-1 rounded text-[11px] font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center gap-1 whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5 text-slate-300" />
              <span>Exit to 3D Explore</span>
            </button>
          </div>
        </div>

        {/* Interactive Clickable 8-Segment Step Bar */}
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
          role="tablist"
          aria-label="Simulation steps"
        >
          {steps.map((s, idx) => {
            const completed = idx < currentStepIndex;
            const active = idx === currentStepIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectStep(idx)}
                title={`Step ${idx + 1}: ${s.title}`}
                className="group flex flex-col gap-1 text-left focus:outline-none"
              >
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      completed
                        ? 'bg-emerald-500 w-full'
                        : active
                        ? 'bg-cyan-400'
                        : 'bg-transparent w-0'
                    }`}
                    style={active ? { width: `${Math.max(4, Math.min(100, stepProgressPct))}%` } : undefined}
                  />
                </div>
                <span
                  className={`hidden md:block text-[10px] truncate transition-colors ${
                    active
                      ? 'text-cyan-200 font-semibold'
                      : completed
                      ? 'text-slate-300'
                      : 'text-slate-500 group-hover:text-slate-300'
                  }`}
                >
                  {idx + 1}. {s.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* BOTTOM DECK: Compact Story Caption, Live Telemetry Strip & Playback Controls */}
      <div className="pointer-events-auto mx-auto w-full max-w-4xl bg-[#0B0F17]/95 border border-slate-700/90 rounded-lg p-3 sm:p-3.5 shadow-2xl space-y-2.5">
        {/* Story Heading + Live Context Metrics */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-2.5">
          <div className="space-y-1 min-w-0 flex-1">
            <h2 className="text-sm sm:text-base font-semibold text-slate-50 leading-snug">
              {stepMeta.stepNumber}. {stepMeta.title}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed">
              {stepMeta.plainSummary}
            </p>
          </div>

          {/* Live Telemetry Readout Tied to Real Simulation State */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5 shrink-0 lg:w-64 text-[11px] font-mono-tabular">
            <div className="bg-[#07090E] border border-slate-800 rounded px-2 py-1 flex items-center justify-between gap-2">
              <span className="text-slate-400 font-sans">Time</span>
              <span className="text-slate-100 font-semibold">{formattedTime.slice(0, 5)} EAT</span>
            </div>
            <div className="bg-[#07090E] border border-slate-800 rounded px-2 py-1 flex items-center justify-between gap-2">
              <span className="text-slate-400 font-sans">Solar PV</span>
              <span className="text-amber-300 font-semibold">{currentStepData.pvGenerationKw.toFixed(0)} kW</span>
            </div>
            <div className="bg-[#07090E] border border-slate-800 rounded px-2 py-1 flex items-center justify-between gap-2">
              <span className="text-slate-400 font-sans">Battery</span>
              <span className="text-cyan-300 font-semibold">{currentStepData.batterySocPct.toFixed(0)}%</span>
            </div>
            <div className="bg-[#07090E] border border-slate-800 rounded px-2 py-1 flex items-center justify-between gap-2">
              <span className="text-slate-400 font-sans">Grid</span>
              <span
                className={`font-semibold ${
                  currentStepData.gridConnected ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {currentStepData.gridConnected ? 'Connected' : 'Islanded'}
              </span>
            </div>
          </div>
        </div>

        {/* Step 6 Dedicated Priority Allocation Demonstration Meter */}
        {stepMeta.priorityFocus && (
          <div className="bg-[#07090E] border border-amber-500/40 rounded-md p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {pythonBackendConnected
                    ? 'Proposed Priority Dispatch Strategy (Python Solver Connected)'
                    : 'Demonstration of Proposed Energy Management Strategy (Prototype Heuristic)'}
                </span>
              </span>
              <span className="text-slate-400 font-mono-tabular">
                Reserve SoC: {currentStepData.batterySocPct.toFixed(0)}%
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
              <PriorityBar
                tier="1. Critical Services"
                examples="Healthcare, water pumping, emergency comms"
                pct={p1Pct}
                color="bg-emerald-500"
                textColor="text-emerald-300"
              />
              <PriorityBar
                tier="2. Important Services"
                examples="Schools, cold food storage, emergency shelter"
                pct={p2Pct}
                color="bg-cyan-500"
                textColor="text-cyan-300"
              />
              <PriorityBar
                tier="3. General Consumers"
                examples="Households & nonessential commercial loads"
                pct={p3Pct}
                color="bg-amber-500"
                textColor="text-amber-300"
              />
            </div>
          </div>
        )}

        {/* Collapsible Technical Context & Honesty Note */}
        <div className="border-t border-slate-800/80 pt-1.5">
          <button
            type="button"
            onClick={() => setShowTechDetails((v) => !v)}
            className="text-[11px] text-slate-400 hover:text-slate-200 inline-flex items-center gap-1"
          >
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            <span>Engineering context & prototype transparency note</span>
            {showTechDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          {showTechDetails && (
            <div className="mt-1.5 p-2 rounded bg-[#07090E] border border-slate-800 text-[11px] text-slate-300 space-y-1">
              <div>
                <span className="text-cyan-300 font-medium">Engineering model: </span>
                {stepMeta.technicalContext}
              </div>
              <div className="text-amber-200/90 flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <span>{stepMeta.transparencyNote}</span>
              </div>
            </div>
          )}
        </div>

        {/* Transport Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevStep}
              disabled={isFirstStep}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap"
            >
              <SkipBack className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Prev</span>
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              className="px-3.5 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : isLastStep && stepProgressPct >= 99 ? 'Play Again' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={onNextStep}
              disabled={isLastStep}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap"
            >
              <span className="hidden sm:inline">Next</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onReplayStep}
              title="Replay current step from the start"
              className="px-2.5 py-1.5 rounded bg-[#07090E] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs flex items-center gap-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Replay Step</span>
            </button>

            <button
              type="button"
              onClick={onRestartAll}
              title="Restart demonstration from Step 1"
              className="px-2.5 py-1.5 rounded bg-[#07090E] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs flex items-center gap-1 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden md:inline">Restart All</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Speed Selector: 0.5x, 1x, 1.5x, 2x */}
            <div
              className="flex items-center gap-0.5 bg-[#07090E] border border-slate-700 rounded p-0.5"
              role="group"
              aria-label="Playback speed"
            >
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onChangeSpeed(sp)}
                  className={`px-2 py-1 rounded text-[11px] font-mono-tabular font-medium transition-colors whitespace-nowrap ${
                    speed === sp
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            {/* Optional Voice Narration Toggle */}
            <button
              type="button"
              onClick={onToggleVoice}
              disabled={!voiceSupported}
              title={
                !voiceSupported
                  ? 'Browser voice synthesis unavailable; captions remain visible'
                  : voiceEnabled
                  ? 'Mute voice narration'
                  : 'Enable optional browser voice narration'
              }
              className={`px-2.5 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap disabled:opacity-45 ${
                voiceEnabled && voiceSupported
                  ? 'bg-cyan-600/20 border-cyan-500/50 text-cyan-200'
                  : 'bg-[#07090E] border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {voiceEnabled && voiceSupported ? (
                <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span className="hidden sm:inline">
                {voiceEnabled && voiceSupported ? 'Voice On' : 'Voice Off'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const PriorityBar: React.FC<{
  tier: string;
  examples: string;
  pct: number;
  color: string;
  textColor: string;
}> = ({ tier, examples, pct, color, textColor }) => (
  <div className="bg-[#0B0F17] border border-slate-800 rounded p-2 space-y-1">
    <div className="flex items-center justify-between gap-1">
      <span className="font-semibold text-slate-100 truncate">{tier}</span>
      <span className={`font-mono-tabular font-semibold ${textColor}`}>{pct.toFixed(0)}%</span>
    </div>
    <div className="w-full h-1.5 bg-slate-800 rounded overflow-hidden">
      <div className={`h-full ${color} transition-all duration-200`} style={{ width: `${pct}%` }} />
    </div>
    <div className="text-[10px] text-slate-400 truncate">{examples}</div>
  </div>
);
