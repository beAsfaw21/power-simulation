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
} from 'lucide-react';
import { AppView } from '../types/microgrid';

interface LeftSidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; sub: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'twin_3d', label: '3D Neighborhood', sub: 'Interactive digital twin', icon: Box },
  { id: 'rooftop_solar', label: 'Rooftop Solar', sub: 'Distributed PV & prosumers', icon: Sun },
  { id: 'gis_map', label: 'GIS & GeoJSON', sub: 'Spatial layers & QGIS import', icon: MapIcon },
  { id: 'network', label: 'Electrical Network', sub: 'Buses, losses & EMS dispatch', icon: Network },
  { id: 'scenarios', label: 'Disaster Scenarios', sub: 'Scenarios A–I resilience', icon: AlertTriangle },
  { id: 'ai_optimization', label: 'AI & Optimization', sub: 'Forecast & strategy bench', icon: BrainCircuit },
  { id: 'analytics', label: 'Research Dashboard', sub: 'Tech, economic & equity', icon: BarChart3 },
  { id: 'team_progress', label: 'Team Progress', sub: '3-member research tracker', icon: Users },
  { id: 'scientific_register', label: 'Scientific Register', sub: 'Assumptions & exports', icon: FileCheck2 },
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeView,
  onSelectView,
  mobileOpen,
  onCloseMobile,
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
        <div className="px-4 py-3 border-b border-slate-800">
          <p className="text-xs font-medium text-slate-400">Research Modules</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Adama Urban Microgrid Study</p>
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
          <div className="font-medium text-slate-300">Prototype Research Notice</div>
          <p className="text-[10px] leading-relaxed text-slate-500">
            Simulated outputs use transparent synthetic and published assumptions. Not field measurements.
          </p>
        </div>
      </aside>
    </>
  );
};
