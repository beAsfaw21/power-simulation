import React, { useState } from 'react';
import {
  Compass,
  Play,
  Film,
  X,
  CheckCircle2,
  FlaskConical,
  ShieldCheck,
} from 'lucide-react';

interface WelcomeIntroModalProps {
  open: boolean;
  onExploreFree: (dontShowAgain: boolean) => void;
  onStartGuided: (dontShowAgain: boolean) => void;
  onStartOverview: (dontShowAgain: boolean) => void;
}

export const WelcomeIntroModal: React.FC<WelcomeIntroModalProps> = ({
  open,
  onExploreFree,
  onStartGuided,
  onStartOverview,
}) => {
  const [dontShowAgain, setDontShowAgain] = useState(true);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-modal-title"
    >
      <div className="w-full max-w-2xl bg-[#0B0F17] border border-slate-700/90 rounded-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-start justify-between gap-4 bg-[#080B11]">
          <div className="space-y-1">
            <div className="text-[11px] font-medium uppercase tracking-wider text-cyan-400">
              Interactive Research Prototype · Adama, Ethiopia Study
            </div>
            <h1
              id="welcome-modal-title"
              className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50"
            >
              Welcome to ResilientGrid-AI
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl">
              Explore how an AI-assisted renewable community microgrid could improve energy
              reliability and resilience.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onExploreFree(dontShowAgain)}
            aria-label="Close welcome dialog"
            className="p-2 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Primary Action Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onStartGuided(dontShowAgain)}
              className="group text-left p-4 rounded-md bg-cyan-600/15 hover:bg-cyan-600/25 border border-cyan-500/50 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm">
                  <Play className="w-4 h-4 fill-cyan-400 text-cyan-400 shrink-0" />
                  <span>Watch the Guided Simulation</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Take an 8-step interactive 3D tour showing solar generation, battery storage,
                  outages, priority load management, and safe grid recovery.
                </p>
              </div>
              <span className="text-[11px] font-medium text-cyan-300 group-hover:underline">
                Recommended for first-time visitors · ~2 min
              </span>
            </button>

            <button
              type="button"
              onClick={() => onExploreFree(dontShowAgain)}
              className="group text-left p-4 rounded-md bg-[#07090E] hover:bg-slate-800/70 border border-slate-700 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-slate-100 font-semibold text-sm">
                  <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Explore the 3D Environment</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Jump directly into the interactive neighborhood twin. Click buildings, inspect
                  feeders, change weather, or test disaster scenarios yourself.
                </p>
              </div>
              <span className="text-[11px] font-medium text-slate-300 group-hover:text-white group-hover:underline">
                Free interactive camera & controls
              </span>
            </button>
          </div>

          {/* Optional 2-Minute Cinematic Overview Entry */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-md bg-[#07090E] border border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <Film className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="text-xs text-slate-300 leading-snug">
                <span className="font-medium text-slate-100">Prefer a continuous overview?</span>{' '}
                Watch the 2-minute narrated 3D project introduction film inside the live scene.
              </div>
            </div>
            <button
              type="button"
              onClick={() => onStartOverview(dontShowAgain)}
              className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-amber-200 whitespace-nowrap shrink-0"
            >
              Watch 2-Min Overview
            </button>
          </div>

          {/* Transparency & Scope Disclosure */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded-md bg-[#07090E] border border-slate-800 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>What This Demo Simulates Today</span>
              </div>
              <ul className="text-[11px] text-slate-400 space-y-1 leading-relaxed list-disc pl-4">
                <li>Hourly solar & wind generation curves for Adama weather conditions</li>
                <li>Central battery charging, reserve protection & outage islanding</li>
                <li>Illustrative 3-tier priority sharing across clinics, water, schools & homes</li>
              </ul>
            </div>

            <div className="p-3 rounded-md bg-[#07090E] border border-slate-800 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                <span>What Is Still Under Research</span>
              </div>
              <ul className="text-[11px] text-slate-400 space-y-1 leading-relaxed list-disc pl-4">
                <li>Full Python Pyomo/MILP optimization & ML forecasting validation</li>
                <li>Field utility feeder measurements & site wind-mast data</li>
                <li>Hardware protection relays, harmonics & inverter transient tests</li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-[11px] text-slate-400">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="accent-cyan-500 w-3.5 h-3.5 rounded"
              />
              <span>Don&apos;t open automatically next time (reopen anytime from the top bar)</span>
            </label>
            <div className="flex items-center gap-1.5 text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Synthetic & proposed demonstration model</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
