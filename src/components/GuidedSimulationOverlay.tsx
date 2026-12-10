import React, { useEffect, useMemo, useState } from 'react';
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
  PanelLeft,
  PanelRight,
  PanelBottom,
  Sparkles,
  Minimize2,
  Maximize2,
  Check,
  MapPin,
} from 'lucide-react';
import { ExperienceMode, ExperienceStep } from '../data/guidedExperiences';
import { HourlySimulationStep, MicrogridAsset } from '../types/microgrid';
import {
  GuidedAnchorCallout,
  GuidedPlacementPreference,
  GuidedPlaybackSpeed,
  GuidedSectionPhase,
  ProjectedSubjectBounds,
  computeNonOccludingPlacement,
} from '../utils/playbackTiming';
import { PCC_INTERTIE_SPEC } from '../engine/urbanCityLayout';

export type { GuidedPlaybackSpeed };
const SPEED_OPTIONS: GuidedPlaybackSpeed[] = [0.5, 1, 1.5, 2];

interface GuidedSimulationOverlayProps {
  mode: ExperienceMode;
  steps: ExperienceStep[];
  currentStepIndex: number;
  stepProgressPct: number;
  phase: GuidedSectionPhase;
  readyToAdvance: boolean;
  isPlaying: boolean;
  speed: GuidedPlaybackSpeed;
  voiceEnabled: boolean;
  voiceSupported: boolean;
  currentStepData: HourlySimulationStep;
  formattedTime: string;
  pythonBackendConnected: boolean;
  assets: MicrogridAsset[];
  selectedAssetId: string;
  onSelectAsset: (assetId: string) => void;
  projectedSubjectBounds: ProjectedSubjectBounds | null;
  anchorCallouts: GuidedAnchorCallout[];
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

const PHASE_LABELS: Record<GuidedSectionPhase, { label: string; tone: string }> = {
  preparing: { label: 'Preparing scene', tone: 'text-slate-300' },
  camera_transition: { label: 'Moving camera', tone: 'text-sky-300' },
  explaining: { label: 'Explaining concept', tone: 'text-cyan-300' },
  demonstrating: { label: 'Live 3D demonstration', tone: 'text-amber-300' },
  completed: { label: 'Section complete', tone: 'text-emerald-300' },
};

export const GuidedSimulationOverlay: React.FC<GuidedSimulationOverlayProps> = ({
  mode,
  steps,
  currentStepIndex,
  stepProgressPct,
  phase,
  readyToAdvance,
  isPlaying,
  speed,
  voiceEnabled,
  voiceSupported,
  currentStepData,
  formattedTime,
  pythonBackendConnected,
  assets,
  selectedAssetId,
  onSelectAsset,
  projectedSubjectBounds,
  anchorCallouts,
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
  const [activeTermIdx, setActiveTermIdx] = useState<number | null>(null);
  const [placementPref, setPlacementPref] = useState<GuidedPlacementPreference>('auto');
  const [mobileExpanded, setMobileExpanded] = useState(true);
  const [inspectedCalloutId, setInspectedCalloutId] = useState<string | null>(null);
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      setViewportSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const stepMeta = steps[currentStepIndex] ?? steps[0];
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === steps.length - 1;

  // Reset per-step local disclosure toggles when changing steps
  useEffect(() => {
    setActiveTermIdx(null);
    setInspectedCalloutId(null);
  }, [stepMeta.id]);

  // If user clicks an asset directly in the 3D scene during guided mode, show its quick inspection card
  useEffect(() => {
    if (selectedAssetId && selectedAssetId !== stepMeta.selectedAssetId) {
      setInspectedCalloutId(selectedAssetId);
    }
  }, [selectedAssetId, stepMeta.selectedAssetId]);

  const resolvedDock = useMemo(
    () =>
      computeNonOccludingPlacement({
        subject: projectedSubjectBounds,
        viewportWidth: viewportSize.width,
        viewportHeight: viewportSize.height,
        preference: placementPref,
      }),
    [projectedSubjectBounds, viewportSize.width, viewportSize.height, placementPref]
  );

  const inspectedAsset = useMemo(() => {
    if (!inspectedCalloutId) return null;
    if (inspectedCalloutId === PCC_INTERTIE_SPEC.id) {
      return {
        id: PCC_INTERTIE_SPEC.id,
        name: PCC_INTERTIE_SPEC.name,
        role: 'Point of Common Coupling Intertie Switchgear',
        metric: currentStepData.gridConnected
          ? `Closed · ${currentStepData.gridImportKw.toFixed(1)} kW import`
          : 'Open · Zone E Islanded',
        note: PCC_INTERTIE_SPEC.description,
      };
    }
    const found = assets.find((a) => a.id === inspectedCalloutId);
    if (!found) return null;
    const alloc = currentStepData.allocations.find((a) => a.assetId === found.id);
    let metric: string = found.busId;
    if (found.type === 'solar_pv') {
      metric = `${currentStepData.pvGenerationKw.toFixed(1)} kW generated`;
    } else if (found.type === 'bess') {
      metric = `${currentStepData.batterySocPct.toFixed(1)}% SoC · ${
        currentStepData.batteryPowerKw >= 0 ? '+' : ''
      }${currentStepData.batteryPowerKw.toFixed(1)} kW`;
    } else if (found.type === 'wind_turbine') {
      metric = `${currentStepData.windGenerationKw.toFixed(1)} kW · ${currentStepData.windSpeedMs.toFixed(1)} m/s`;
    } else if (alloc) {
      metric = `${alloc.allocatedKw.toFixed(1)} / ${alloc.demandKw.toFixed(1)} kW (${alloc.status})`;
    }
    return {
      id: found.id,
      name: found.name,
      role: found.scientificLabel,
      metric,
      note: found.description,
    };
  }, [inspectedCalloutId, assets, currentStepData]);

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

  const phaseMeta = PHASE_LABELS[phase];

  const desktopCardPositionClass =
    resolvedDock === 'right'
      ? 'md:left-auto md:right-3 md:top-[106px] md:bottom-3 md:w-[378px] lg:w-[400px]'
      : resolvedDock === 'bottom-left'
      ? 'md:left-3 md:right-auto md:top-auto md:bottom-3 md:w-[450px] md:max-h-[54vh]'
      : resolvedDock === 'bottom-right'
      ? 'md:left-auto md:right-3 md:top-auto md:bottom-3 md:w-[450px] md:max-h-[54vh]'
      : 'md:left-3 md:right-auto md:top-[106px] md:bottom-3 md:w-[378px] lg:w-[400px]';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* 1. PROJECTED 3D ANCHORED CALLOUT PINS (clickable for quick inspection during guided playback) */}
      {anchorCallouts.map((c) => {
        if (!c.visible) return null;
        const isInspected = inspectedCalloutId === c.assetId || selectedAssetId === c.assetId;
        return (
          <button
            key={c.assetId}
            type="button"
            onClick={() => {
              onSelectAsset(c.assetId);
              setInspectedCalloutId(c.assetId);
            }}
            style={{
              left: `${(c.nx * 100).toFixed(2)}%`,
              top: `${(c.ny * 100).toFixed(2)}%`,
            }}
            className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-full transition-all duration-150 px-2 py-1 rounded border shadow-lg text-left flex items-center gap-1.5 whitespace-nowrap ${
              isInspected
                ? 'bg-[#082F49]/95 border-cyan-400 text-cyan-100 z-10'
                : c.isPrimary
                ? 'bg-[#0B0F17]/92 border-amber-400/80 text-slate-100 hover:border-cyan-400'
                : 'bg-[#0B0F17]/88 border-slate-700 text-slate-200 hover:border-cyan-400'
            }`}
            title={`Click to inspect ${c.label}`}
          >
            <MapPin
              className={`w-3 h-3 shrink-0 ${
                c.isPrimary ? 'text-amber-300' : 'text-cyan-300'
              }`}
            />
            <span className="text-[10px] font-semibold leading-none">{c.label}</span>
            {c.sublabel && (
              <span className="text-[10px] font-mono-tabular text-cyan-300/95 leading-none border-l border-slate-700 pl-1.5">
                {c.sublabel}
              </span>
            )}
          </button>
        );
      })}

      {/* 2. TOP BAR: Compact Interactive Timeline & Exit Controls */}
      <div className="pointer-events-auto absolute top-2.5 left-2.5 right-2.5 mx-auto max-w-5xl bg-[#0B0F17]/94 backdrop-blur-sm border border-slate-700/90 rounded-lg px-3 py-2 shadow-xl space-y-1.5">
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
            <span className="text-slate-600 hidden md:inline" aria-hidden="true">·</span>
            <span className={`text-[11px] font-medium whitespace-nowrap hidden md:inline ${phaseMeta.tone}`}>
              {phaseMeta.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {mode === 'guided' && isFirstStep && (
              <button
                type="button"
                onClick={onSkipIntro}
                className="px-2.5 py-1 min-h-[32px] rounded text-[11px] font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <FastForward className="w-3 h-3 text-cyan-400" />
                <span>Skip Intro</span>
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className="px-2.5 py-1 min-h-[32px] rounded text-[11px] font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5 text-slate-300" />
              <span>Exit to 3D Explore</span>
            </button>
          </div>
        </div>

        {/* Clickable 8-Step Visual Timeline */}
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
                className="group flex flex-col gap-1 text-left focus:outline-none py-0.5"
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
                    style={
                      active
                        ? { width: `${Math.max(4, Math.min(100, stepProgressPct))}%` }
                        : undefined
                    }
                  />
                </div>
                <span
                  className={`hidden md:flex items-center gap-1 text-[10px] truncate transition-colors ${
                    active
                      ? 'text-cyan-200 font-semibold'
                      : completed
                      ? 'text-slate-300'
                      : 'text-slate-500 group-hover:text-slate-300'
                  }`}
                >
                  {completed && <Check className="w-2.5 h-2.5 text-emerald-400 shrink-0" />}
                  <span className="truncate">
                    {idx + 1}. {s.shortLabel}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. QUICK ASSET POPOVER WHEN CLICKED IN 3D SCENE DURING GUIDED MODE */}
      {inspectedAsset && (
        <div
          className={`pointer-events-auto absolute top-[106px] z-30 w-72 bg-[#0B0F17]/95 backdrop-blur-sm border border-cyan-500/60 rounded-lg p-3 shadow-2xl space-y-1.5 ${
            resolvedDock === 'right' ? 'left-3' : 'right-3'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-cyan-400 font-semibold">
                3D Component Telemetry
              </div>
              <div className="text-xs font-semibold text-slate-100 truncate">{inspectedAsset.name}</div>
            </div>
            <button
              type="button"
              onClick={() => setInspectedCalloutId(null)}
              aria-label="Close component inspection"
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-[11px] font-mono-tabular text-amber-300 font-semibold">
            {inspectedAsset.metric}
          </div>
          <div className="text-[11px] text-slate-300 leading-snug">{inspectedAsset.note}</div>
          <div className="text-[10px] text-slate-500">{inspectedAsset.role}</div>
        </div>
      )}

      {/* 4. COLLAPSED MINIMAL BAR OR ADAPTIVE FLOATING EXPLANATION PANEL */}
      {resolvedDock === 'collapsed' ? (
        <div className="pointer-events-auto absolute bottom-3 left-3 right-3 sm:right-auto sm:w-auto bg-[#0B0F17]/95 backdrop-blur-sm border border-slate-700 rounded-lg px-3 py-2 shadow-2xl flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-100">
            {stepMeta.stepNumber}. {stepMeta.shortLabel}
          </span>
          <button
            type="button"
            onClick={onTogglePlay}
            className="px-2.5 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={onNextStep}
            disabled={isLastStep}
            className="px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Next</span>
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPlacementPref('auto')}
            className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Show Guide</span>
          </button>
        </div>
      ) : (
        <aside
          aria-label="Guided Simulation Explanation"
          className={`pointer-events-auto absolute transition-all duration-300 ease-out bg-[#0B0F17]/94 backdrop-blur-sm border border-slate-700/90 rounded-lg shadow-2xl flex flex-col overflow-hidden left-2.5 right-2.5 bottom-2.5 max-h-[58vh] md:max-h-none ${desktopCardPositionClass}`}
        >
          {/* Card Header: Title + Placement / Collapse Dock Controls */}
          <div className="px-3.5 pt-3 pb-2 border-b border-slate-800/80 shrink-0 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-medium text-cyan-300">
                  <span>{phaseMeta.label}</span>
                  {readyToAdvance && !isLastStep && (
                    <span className="text-emerald-300">· Advancing</span>
                  )}
                </div>
                <h2 className="text-sm sm:text-[15px] font-semibold text-slate-50 leading-snug mt-0.5">
                  {stepMeta.stepNumber}. {stepMeta.title}
                </h2>
              </div>

              {/* Placement Switcher (Desktop) & Mobile Sheet Toggle */}
              <div className="flex items-center gap-0.5 shrink-0">
                <div className="hidden md:flex items-center bg-[#07090E] border border-slate-800 rounded p-0.5">
                  <DockBtn
                    active={placementPref === 'auto'}
                    title="Auto-avoid explained 3D asset"
                    onClick={() => setPlacementPref('auto')}
                    icon={<Sparkles className="w-3 h-3" />}
                  />
                  <DockBtn
                    active={placementPref === 'left'}
                    title="Dock Left"
                    onClick={() => setPlacementPref('left')}
                    icon={<PanelLeft className="w-3 h-3" />}
                  />
                  <DockBtn
                    active={placementPref === 'right'}
                    title="Dock Right"
                    onClick={() => setPlacementPref('right')}
                    icon={<PanelRight className="w-3 h-3" />}
                  />
                  <DockBtn
                    active={placementPref === 'bottom'}
                    title="Dock Bottom"
                    onClick={() => setPlacementPref('bottom')}
                    icon={<PanelBottom className="w-3 h-3" />}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setMobileExpanded((v) => !v)}
                  title={mobileExpanded ? 'Compact view' : 'Expand details'}
                  className="md:hidden p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center rounded bg-slate-800 text-slate-200"
                >
                  {mobileExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setPlacementPref('collapsed')}
                  title="Minimize card to view full 3D scene"
                  className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Live Telemetry Row Tied to Real Simulation State */}
            <div className="grid grid-cols-4 gap-1 text-[10px] font-mono-tabular">
              <div className="bg-[#07090E] border border-slate-800 rounded px-1.5 py-1 flex flex-col">
                <span className="text-slate-500 font-sans text-[9px]">Time</span>
                <span className="text-slate-100 font-semibold truncate">{formattedTime.slice(0, 5)}</span>
              </div>
              <div className="bg-[#07090E] border border-slate-800 rounded px-1.5 py-1 flex flex-col">
                <span className="text-slate-500 font-sans text-[9px]">Solar PV</span>
                <span className="text-amber-300 font-semibold truncate">
                  {currentStepData.pvGenerationKw.toFixed(0)} kW
                </span>
              </div>
              <div className="bg-[#07090E] border border-slate-800 rounded px-1.5 py-1 flex flex-col">
                <span className="text-slate-500 font-sans text-[9px]">Battery</span>
                <span className="text-cyan-300 font-semibold truncate">
                  {currentStepData.batterySocPct.toFixed(0)}%
                </span>
              </div>
              <div className="bg-[#07090E] border border-slate-800 rounded px-1.5 py-1 flex flex-col">
                <span className="text-slate-500 font-sans text-[9px]">Grid</span>
                <span
                  className={`font-semibold truncate ${
                    currentStepData.gridConnected ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {currentStepData.gridConnected ? 'Online' : 'Islanded'}
                </span>
              </div>
            </div>
          </div>

          {/* Scrollable Structured Educational Content */}
          <div
            className={`flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 space-y-2.5 ${
              mobileExpanded ? 'block' : 'hidden md:block'
            }`}
          >
            <div className="space-y-2 text-xs leading-relaxed">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  1. What you&apos;re seeing
                </div>
                <p className="text-slate-200 mt-0.5">{stepMeta.whatYouAreSeeing}</p>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                  2. How it works
                </div>
                <p className="text-slate-200 mt-0.5">{stepMeta.howItWorks}</p>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  3. Why it matters
                </div>
                <p className="text-slate-200 mt-0.5">{stepMeta.whyItMatters}</p>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  4. What happens next
                </div>
                <p className="text-slate-300 mt-0.5">{stepMeta.whatHappensNext}</p>
              </div>
            </div>

            {/* Interactive Key Terms Glossary */}
            {stepMeta.keyTerms.length > 0 && (
              <div className="border-t border-slate-800/80 pt-2 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Key terms (click to define)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {stepMeta.keyTerms.map((kt, idx) => {
                    const active = activeTermIdx === idx;
                    return (
                      <button
                        key={kt.term}
                        type="button"
                        aria-expanded={active}
                        onClick={() => setActiveTermIdx(active ? null : idx)}
                        className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                            : 'bg-[#07090E] border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white'
                        }`}
                      >
                        {kt.term}
                      </button>
                    );
                  })}
                </div>
                {activeTermIdx !== null && stepMeta.keyTerms[activeTermIdx] && (
                  <div className="p-2 rounded bg-[#07090E] border border-cyan-500/40 text-[11px] text-slate-200 leading-snug">
                    <span className="font-semibold text-cyan-300">
                      {stepMeta.keyTerms[activeTermIdx].term}:{' '}
                    </span>
                    {stepMeta.keyTerms[activeTermIdx].definition}
                  </div>
                )}
              </div>
            )}

            {/* Step 6 Priority Allocation Meter */}
            {stepMeta.priorityFocus && (
              <div className="bg-[#07090E] border border-amber-500/40 rounded-md p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {pythonBackendConnected
                        ? 'Priority Dispatch (Solver Active)'
                        : 'Proposed Priority Allocation (Prototype)'}
                    </span>
                  </span>
                  <span className="text-slate-400 font-mono-tabular">
                    SoC: {currentStepData.batterySocPct.toFixed(0)}%
                  </span>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  <PriorityBar
                    tier="1. Critical (Clinic, Water)"
                    pct={p1Pct}
                    color="bg-emerald-500"
                    textColor="text-emerald-300"
                  />
                  <PriorityBar
                    tier="2. Important (Schools, Shelter)"
                    pct={p2Pct}
                    color="bg-cyan-500"
                    textColor="text-cyan-300"
                  />
                  <PriorityBar
                    tier="3. General (Homes, Market)"
                    pct={p3Pct}
                    color="bg-amber-500"
                    textColor="text-amber-300"
                  />
                </div>
              </div>
            )}

            {/* Collapsible Engineering Context & Transparency Note */}
            <div className="border-t border-slate-800/80 pt-2">
              <button
                type="button"
                onClick={() => setShowTechDetails((v) => !v)}
                className="text-[11px] text-slate-400 hover:text-slate-200 inline-flex items-center gap-1"
              >
                <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>Engineering notes &amp; prototype disclosure</span>
                {showTechDetails ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
              {showTechDetails && (
                <div className="mt-1.5 p-2 rounded bg-[#07090E] border border-slate-800 text-[11px] text-slate-300 space-y-1.5 leading-snug">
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
          </div>

          {/* Transport, Speed & Voice Controls Footer */}
          <div className="px-3.5 py-2.5 border-t border-slate-800/80 bg-[#07090E]/85 shrink-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onPrevStep}
                  disabled={isFirstStep}
                  title="Previous step"
                  className="px-2 py-1.5 min-h-[36px] rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Prev</span>
                </button>

                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="px-3 py-1.5 min-h-[36px] rounded bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>
                    {isPlaying
                      ? 'Pause'
                      : isLastStep && stepProgressPct >= 99
                      ? 'Play Again'
                      : 'Play'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onNextStep}
                  disabled={isLastStep}
                  title="Next step"
                  className="px-2 py-1.5 min-h-[36px] rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span className="hidden sm:inline">Next</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onReplayStep}
                  title="Replay current step from the start"
                  className="px-2 py-1.5 min-h-[36px] rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="hidden sm:inline">Replay</span>
                </button>

                <button
                  type="button"
                  onClick={onRestartAll}
                  title="Restart demonstration from Step 1"
                  className="px-2 py-1.5 min-h-[36px] rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-slate-300" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Speed Selector: 0.5x, 1x, 1.5x, 2x */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400 whitespace-nowrap">Pace</span>
                <div
                  className="flex items-center gap-0.5 bg-[#0B0F17] border border-slate-700 rounded p-0.5"
                  role="group"
                  aria-label="Guided playback speed"
                >
                  {SPEED_OPTIONS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => onChangeSpeed(sp)}
                      className={`px-2 py-1 rounded text-[11px] font-mono-tabular font-medium transition-colors whitespace-nowrap shrink-0 ${
                        speed === sp
                          ? 'bg-cyan-600 text-white'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Voice Narration Toggle */}
              <button
                type="button"
                onClick={onToggleVoice}
                disabled={!voiceSupported}
                title={
                  !voiceSupported
                    ? 'Browser voice synthesis unavailable; written explanations remain synced'
                    : voiceEnabled
                    ? 'Mute voice narration'
                    : 'Enable synchronized voice narration'
                }
                className={`px-2.5 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 ${
                  voiceEnabled && voiceSupported
                    ? 'bg-cyan-600/20 border-cyan-500/50 text-cyan-200'
                    : 'bg-[#0B0F17] border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {voiceEnabled && voiceSupported ? (
                  <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>{voiceEnabled && voiceSupported ? 'Voice On' : 'Voice Off'}</span>
              </button>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};

const DockBtn: React.FC<{
  active: boolean;
  title: string;
  onClick: () => void;
  icon: React.ReactNode;
}> = ({ active, title, onClick, icon }) => (
  <button
    type="button"
    title={title}
    aria-pressed={active}
    onClick={onClick}
    className={`p-1 rounded transition-colors ${
      active
        ? 'bg-cyan-600 text-white'
        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
    }`}
  >
    {icon}
  </button>
);

const PriorityBar: React.FC<{
  tier: string;
  pct: number;
  color: string;
  textColor: string;
}> = ({ tier, pct, color, textColor }) => (
  <div className="space-y-0.5">
    <div className="flex items-center justify-between gap-2">
      <span className="font-medium text-slate-200 truncate">{tier}</span>
      <span className={`font-mono-tabular font-semibold ${textColor}`}>{pct.toFixed(0)}%</span>
    </div>
    <div className="w-full h-1.5 bg-slate-800 rounded overflow-hidden">
      <div className={`h-full ${color} transition-all duration-200`} style={{ width: `${pct}%` }} />
    </div>
  </div>
);
