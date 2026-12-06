import {
  ResearchMember,
  ResearchTask,
  ScenarioDefinition,
  SimulationParams,
  SimulationResult,
} from '../types/microgrid';

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSimulationCsv(
  result: SimulationResult,
  meta?: { simulationDate?: string; weatherMode?: string; weatherCondition?: string; simulationSpeed?: number }
): void {
  const headers = [
    'HourIndex',
    'Label',
    'Day',
    'HourOfDay',
    'WeatherCondition',
    'AirTemp_C',
    'RelativeHumidity_Pct',
    'CloudCover_Pct',
    'Rainfall_mm_h',
    'Visibility_km',
    'Irradiance_Wm2',
    'ForecastIrradiance_Wm2',
    'CellTemp_C',
    'PVGeneration_kW',
    'PVForecast_kW',
    'PVCurtailment_kW',
    'WindSpeed_ms',
    'WindDirection_deg',
    'WindRotor_RPM',
    'WindGeneration_kW',
    'BatteryPower_kW',
    'BatterySoC_Pct',
    'GridConnected',
    'GridImport_kW',
    'GridExport_kW',
    'StreetLighting_kW',
    'TotalDemand_kW',
    'TotalServed_kW',
    'TotalUnserved_kW',
    'P1_Demand_kW',
    'P1_Served_kW',
    'P2_Demand_kW',
    'P2_Served_kW',
    'P3_Demand_kW',
    'P3_Served_kW',
    'TxLoading_Pct',
    'Losses_kW',
    'NetworkStatus',
  ];

  const rows = result.steps.map((s) =>
    [
      s.hourIndex,
      `"${s.label}"`,
      s.dayNumber,
      s.hourOfDay,
      `"${s.weatherCondition ?? ''}"`,
      s.airTempC ?? '',
      s.relativeHumidityPct ?? '',
      s.cloudCoverPct ?? '',
      s.rainfallMmPerHr ?? 0,
      s.visibilityKm ?? '',
      s.irradianceWm2,
      s.forecastIrradianceWm2,
      s.cellTempC,
      s.pvGenerationKw,
      s.pvForecastKw,
      s.pvCurtailmentKw,
      s.windSpeedMs,
      s.windDirectionDeg ?? '',
      s.windRotorRpm,
      s.windGenerationKw,
      s.batteryPowerKw,
      s.batterySocPct,
      s.gridConnected,
      s.gridImportKw,
      s.gridExportKw,
      s.streetLightingLoadKw ?? 0,
      s.totalDemandKw,
      s.totalServedKw,
      s.totalUnservedKw,
      s.p1DemandKw,
      s.p1ServedKw,
      s.p2DemandKw,
      s.p2ServedKw,
      s.p3DemandKw,
      s.p3ServedKw,
      s.transformerLoadingPct,
      s.distributionLossesKw,
      `"${s.networkStatus}"`,
    ].join(',')
  );

  const simDate = meta?.simulationDate ?? result.simulationDate ?? '2026-06-21';
  const wxMode = meta?.weatherMode ?? result.weatherOperatingMode ?? 'scenario';
  const wxCond = meta?.weatherCondition ?? result.weatherCondition ?? 'automatic';
  const simSpeed = meta?.simulationSpeed ?? result.simulationSpeed ?? 1;
  const metaComment = `# Engine: ${result.engineLabel} | Date: ${simDate} (Africa/Addis_Ababa) | WeatherMode: ${wxMode} (${wxCond}) | Speed: ${simSpeed}x | Scenario: ${result.scenarioId} | Strategy: ${result.strategy} | Note: Simulated microgrid outputs (not field measurement)\n`;
  downloadTextFile(
    `adama_microgrid_sim_SCN-${result.scenarioId}_${simDate}.csv`,
    metaComment + [headers.join(','), ...rows].join('\n'),
    'text/csv;charset=utf-8'
  );
}

export function exportScenarioComparisonCsv(
  rows: {
    scenario: ScenarioDefinition;
    result: SimulationResult;
  }[]
): void {
  const headers = [
    'ScenarioCode',
    'ScenarioName',
    'TotalDemand_kWh',
    'SolarGeneration_kWh',
    'WindGeneration_kWh',
    'GridImport_kWh',
    'RenewableShare_Pct',
    'ENS_kWh',
    'CriticalLoadServed_Pct',
    'HouseholdAccess_Pct',
    'JainsFairnessIndex',
    'LCOE_USD_kWh',
    'AutonomousHours',
  ];

  const lines = rows.map(({ scenario, result }) => {
    const m = result.summary;
    return [
      scenario.code,
      `"${scenario.name}"`,
      m.totalDemandKwh,
      m.solarGenerationKwh,
      m.windGenerationKwh,
      m.gridImportKwh,
      m.renewableSharePct,
      m.energyNotSuppliedKwh,
      m.criticalLoadServedPct,
      m.householdAccessPct,
      m.jainsFairnessIndex,
      m.lcoeUsdPerKwh,
      m.autonomousHours,
    ].join(',');
  });

  downloadTextFile(
    'adama_scenario_comparison.csv',
    [headers.join(','), ...lines].join('\n'),
    'text/csv;charset=utf-8'
  );
}

export function exportParametersJson(
  params: SimulationParams,
  scenarioId: string,
  extraMeta?: { simulationDate?: string; simulationSpeed?: number; weatherSource?: string }
): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    project: 'Adama Disaster-Resilient Neighborhood Community Microgrid',
    timezone: 'Africa/Addis_Ababa',
    simulationDate: extraMeta?.simulationDate ?? params.simulationDate ?? '2026-06-21',
    simulationSpeedX: extraMeta?.simulationSpeed ?? 1,
    weatherSource: extraMeta?.weatherSource ?? params.weatherOperatingMode ?? 'scenario',
    activeScenario: scenarioId,
    scientificDisclaimer: 'User-defined & synthetic configuration parameters for prototype simulation.',
    parameters: params,
  };
  downloadTextFile(
    `adama_microgrid_config_SCN-${scenarioId}.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}

export function exportResearchProgressReport(
  members: ResearchMember[],
  tasks: ResearchTask[]
): void {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === 'Completed').length;
  const needsValidation = tasks.filter((t) => t.status === 'Needs validation').length;

  let md = `# Adama Community Microgrid Research Progress Report\n`;
  md += `Generated: ${new Date().toISOString()}\n\n`;
  md += `**Disclaimer:** Task completion tracks research workflow milestones and does NOT constitute independent field validation.\n\n`;
  md += `- Total Tasks: ${total}\n- Completed: ${completed}\n- Needs Validation: ${needsValidation}\n\n`;

  for (const member of members) {
    md += `## ${member.name}\n*${member.role} — ${member.focus}*\n\n`;
    const memberTasks = tasks.filter((t) => t.memberId === member.id);
    for (const t of memberTasks) {
      md += `- **[${t.status}] ${t.title}** (Updated: ${t.updatedAt})\n`;
      if (t.notes) md += `  - Notes: ${t.notes}\n`;
      if (t.datasetLink) md += `  - Dataset / Script: \`${t.datasetLink}\`\n`;
      if (t.resultSummary) md += `  - Summary: ${t.resultSummary}\n`;
    }
    md += `\n`;
  }

  downloadTextFile('adama_research_progress_report.md', md, 'text/markdown;charset=utf-8');
}

export function exportSvgChartAsPng(containerEl: HTMLElement | null, filename: string): boolean {
  if (!containerEl) return false;
  const svg = containerEl.querySelector('svg');
  if (!svg) return false;

  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svg);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const rect = svg.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(800, rect.width * 2);
    canvas.height = Math.max(400, rect.height * 2);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0B0F17';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
  return true;
}
