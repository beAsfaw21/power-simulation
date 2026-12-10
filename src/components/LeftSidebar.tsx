import React from 'react';
import {
  Box,
  Sun,
  Map as MapIcon,
  Network,
  AlertTriangle,
  BrainCircuit,
  BarChart3,
  Users,
  FileCheck2,
  Play,
  Film,
} from 'lucide-react';
import { AppView } from '../types/microgrid';

interface LeftSidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onStartGuided?: () => void;
  onStartOverview?: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'twin_3d', label: '3D Neighborhood', sub: 'Interactive community grid', icon: Box },
  { id: 'rooftop_solar', label: 'Rooftop Solar', sub: 'Building panels & sharing', icon: Sun },
  { id: 'gis_map', label: 'GIS & Spatial Map', sub: 'District layout & GeoJSON', icon: MapIcon },
  { id: 'network', label: 'Power Network', sub: 'Feeders, buses & dispatch', icon: Network },
  { id: 'scenarios', label: 'Disaster Scenarios', sub: 'Outage & storm stress tests', icon: AlertTriangle },
  { id: 'ai_optimization', label: 'AI & Dispatch (Demo)', sub: 'Proposed smart strategies', icon: BrainCircuit },
  { id: 'analytics', label: 'Impact Dashboard', sub: 'Energy, cost & fairness', icon: BarChart3 },
  { id: 'team_progress', label: 'Research Progress', sub: 'Milestones & tasks', icon: Users },
  { id: 'scientific_register', label: 'Assumptions & Models', sub: 'Transparency & exports', icon: FileCheck2 },
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeView,
  onSelectView,
  mobileOpen,
  onCloseMobile,
  onStartGuided,
  onStartOverview,
}) => {
  const handleSelect = (view: AppView) => {
    onSelectView(view);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-60 bg-[#0B0F17] border-r border-slate-800 flex flex-col shrink-0 transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-4 py-3 border-b border-slate-800 space-y-2">
          <div>
            <p className="text-xs font-medium text-slate-300">Explore Modules</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Adama Microgrid Study</p>
          </div>
          {(onStartGuided || onStartOverview) && (
            <div className="space-y-1.5 pt-0.5">
              {onStartGuided && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile();
                    onStartGuided();
                  }}
                  className="w-full px-2.5 py-1.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Play className="w-3 h-3 text-cyan-300 fill-cyan-300 shrink-0" />
                  <span className="truncate">Watch Guided Simulation</span>
                </button>
              )}
              {onStartOverview && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile();
                    onStartOverview();
                  }}
                  className="w-full px-2.5 py-1 rounded bg-[#07090E] hover:bg-slate-800 border border-slate-700 text-amber-200 text-[11px] font-medium flex items-center gap-1.5 transition-colors"
                >
                  <Film className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="truncate">2-Min Project Overview</span>
                </button>
              )}
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto p-2 space-y-1" aria-label="Primary Workspace Modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors flex items-start gap-2.5 ${
                  active
                    ? 'bg-cyan-500/12 border-cyan-500/40 text-cyan-100'
                    : 'bg-transparent border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-medium leading-tight whitespace-nowrap truncate">
                    {item.label}
                  </div>
                  <div className="text-[10px] text-slate-500 leading-tight mt-0.5 truncate">
                    {item.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
          <div className="font-medium text-amber-300/90">Research Prototype Notice</div>
          <p className="text-[10px] leading-relaxed text-slate-500">
            Simulated models &amp; illustrative scenarios. Detailed optimization &amp; field validation are in progress.
          </p>
        </div>
      </aside>
    </>
  );
};
