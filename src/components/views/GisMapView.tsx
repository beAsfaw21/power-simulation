import React, { useState } from 'react';
import { Upload, MapPin, Layers, Trash2 } from 'lucide-react';
import { SAMPLE_ADAMA_GEOJSON } from '../../data/adamaDefaults';
import {
  ImportedGeoFeature,
  MicrogridAsset,
  SpatialLayerClass,
} from '../../types/microgrid';
import { parseGeoJsonToTwinFeatures } from '../../utils/geojsonParser';
import { LAYER_CLASS_COLORS } from '../three/AdamaStructures';

interface GisMapViewProps {
  assets: MicrogridAsset[];
  importedFeatures: ImportedGeoFeature[];
  centroid: [number, number] | null;
  onImportFeatures: (features: ImportedGeoFeature[], centroid: [number, number] | null) => void;
  showActualGisLayer: boolean;
  onToggleActualGisLayer: (show: boolean) => void;
  onSelectAsset: (id: string) => void;
  floodActive: boolean;
}

const ALL_CLASSES: SpatialLayerClass[] = [
  'Actual geographic data',
  'Modelled infrastructure',
  'Assumed buildings and loads',
  'Proposed future infrastructure',
];

export const GisMapView: React.FC<GisMapViewProps> = ({
  assets,
  importedFeatures,
  centroid,
  onImportFeatures,
  showActualGisLayer,
  onToggleActualGisLayer,
  onSelectAsset,
  floodActive,
}) => {
  const [visibleClasses, setVisibleClasses] = useState<Record<SpatialLayerClass, boolean>>({
    'Actual geographic data': true,
    'Modelled infrastructure': true,
    'Assumed buildings and loads': true,
    'Proposed future infrastructure': true,
  });
  const [importError, setImportError] = useState<string | null>(null);

  const handleToggleClass = (cls: SpatialLayerClass) => {
    const next = !visibleClasses[cls];
    setVisibleClasses((prev) => ({ ...prev, [cls]: next }));
    if (cls === 'Actual geographic data') {
      onToggleActualGisLayer(next);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(String(reader.result));
        const parsed = parseGeoJsonToTwinFeatures(json, 'Actual geographic data');
        if (parsed.error) {
          setImportError(parsed.error);
        } else {
          setImportError(null);
          onImportFeatures(parsed.features, parsed.centroid);
          onToggleActualGisLayer(true);
          setVisibleClasses((prev) => ({ ...prev, 'Actual geographic data': true }));
        }
      } catch {
        setImportError('Could not parse JSON. Ensure the file is valid QGIS GeoJSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSampleGeoJson = () => {
    const parsed = parseGeoJsonToTwinFeatures(SAMPLE_ADAMA_GEOJSON, 'Actual geographic data');
    setImportError(parsed.error);
    if (!parsed.error) {
      onImportFeatures(parsed.features, parsed.centroid);
      onToggleActualGisLayer(true);
      setVisibleClasses((prev) => ({ ...prev, 'Actual geographic data': true }));
    }
  };

  // Map local meters (-70..70 X, -55..55 Z) to SVG 800x520
  const toSvgX = (x: number) => 400 + x * 5.2;
  const toSvgY = (z: number) => 260 + z * 4.4;

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6 space-y-5 bg-[#07090E]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            GIS Spatial Layers & QGIS GeoJSON Integration
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Explicitly distinguishes imported geographic footprints from modelled electrical equipment, assumed buildings, and proposed microgrid assets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSampleGeoJson}
            className="px-3 py-1.5 text-xs font-medium bg-emerald-700 hover:bg-emerald-600 text-white rounded flex items-center gap-1.5 whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Load Sample Adama GeoJSON</span>
          </button>

          <label className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            <span>Import QGIS GeoJSON</span>
            <input
              type="file"
              accept=".geojson,.json"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          {importedFeatures.length > 0 && (
            <button
              type="button"
              onClick={() => onImportFeatures([], null)}
              className="px-2.5 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded flex items-center gap-1 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Clear Imported</span>
            </button>
          )}
        </div>
      </div>

      {importError && (
        <div className="bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs px-3 py-2 rounded">
          {importError}
        </div>
      )}

      {/* Layer Provenance Controls */}
      <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <Layers className="w-4 h-4 text-cyan-400" />
          <span>Layer Visibility & Classification</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {ALL_CLASSES.map((cls) => (
            <label key={cls} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={cls === 'Actual geographic data' ? showActualGisLayer : visibleClasses[cls]}
                onChange={() => handleToggleClass(cls)}
                className="accent-cyan-500"
              />
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block"
                style={{ backgroundColor: LAYER_CLASS_COLORS[cls] }}
              />
              <span>{cls}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 2D GIS Planimetric View */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-[#0B0F17] border border-slate-800 rounded-md p-3">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Planimetric Coordinate View (Local Metric Projection · 140m × 110m)</span>
            <span className="font-mono-tabular">
              {centroid ? `GeoJSON Centroid: ${centroid[1]}°N, ${centroid[0]}°E` : 'Synthetic Reference Frame (No GeoJSON Loaded)'}
            </span>
          </div>

          <svg
            viewBox="0 0 800 520"
            className="w-full h-[380px] bg-[#07090E] border border-slate-800 rounded"
            role="img"
            aria-label="2D GIS planimetric view of Adama neighborhood and imported GeoJSON layers"
          >
            {/* Coordinate grid */}
            {[-60, -40, -20, 0, 20, 40, 60].map((gx) => (
              <line
                key={`gx_${gx}`}
                x1={toSvgX(gx)}
                y1={10}
                x2={toSvgX(gx)}
                y2={510}
                stroke="#111827"
                strokeWidth="1"
              />
            ))}
            {[-40, -20, 0, 20, 40].map((gz) => (
              <line
                key={`gz_${gz}`}
                x1={10}
                y1={toSvgY(gz)}
                x2={790}
                y2={toSvgY(gz)}
                stroke="#111827"
                strokeWidth="1"
              />
            ))}

            {/* Roads */}
            <rect x={toSvgX(-70)} y={toSvgY(-3.5)} width={728} height={31} fill="#1E293B" opacity={0.65} />
            <rect x={toSvgX(-3.5)} y={toSvgY(-55)} width={36} height={484} fill="#1E293B" opacity={0.65} />

            {/* Eastern Flood Exposure Corridor */}
            <rect
              x={toSvgX(14)}
              y={toSvgY(-44)}
              width={235}
              height={390}
              fill={floodActive ? '#0EA5E9' : '#0284C7'}
              fillOpacity={floodActive ? 0.25 : 0.08}
              stroke="#0EA5E9"
              strokeDasharray="4 4"
              strokeOpacity={0.5}
            />
            <text x={toSvgX(38)} y={toSvgY(-39)} fill="#38BDF8" fontSize="10" textAnchor="middle">
              Eastern Drainage Flood-Exposure Zone
            </text>

            {/* Twin Assets by Layer Class */}
            {assets.map((asset) => {
              if (!visibleClasses[asset.layerClass]) return null;
              const cx = toSvgX(asset.position[0]);
              const cy = toSvgY(asset.position[2]);
              const rw = asset.footprint[0] * 4.5;
              const rh = asset.footprint[2] * 3.8;
              const color = LAYER_CLASS_COLORS[asset.layerClass];
              return (
                <g
                  key={asset.id}
                  className="cursor-pointer"
                  onClick={() => onSelectAsset(asset.id)}
                >
                  <rect
                    x={cx - rw / 2}
                    y={cy - rh / 2}
                    width={rw}
                    height={rh}
                    rx="3"
                    fill={color}
                    fillOpacity={0.22}
                    stroke={color}
                    strokeWidth="1.5"
                    strokeDasharray={asset.layerClass === 'Proposed future infrastructure' ? '4 2' : undefined}
                  />
                  <text
                    x={cx}
                    y={cy + 3}
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="9"
                    fontWeight="500"
                  >
                    {asset.name.split('(')[0].trim().slice(0, 20)}
                  </text>
                </g>
              );
            })}

            {/* Imported QGIS Actual Geographic Data */}
            {showActualGisLayer &&
              importedFeatures.map((feat) => {
                const pts = feat.polygonCoords.map(([x, z]) => `${toSvgX(x)},${toSvgY(z)}`).join(' ');
                if (feat.featureType === 'road') {
                  return (
                    <polyline
                      key={feat.id}
                      points={pts}
                      fill="none"
                      stroke="#34D399"
                      strokeWidth="3"
                    />
                  );
                }
                return (
                  <polygon
                    key={feat.id}
                    points={pts}
                    fill="#10B981"
                    fillOpacity={feat.featureType === 'boundary' ? 0.05 : 0.3}
                    stroke="#10B981"
                    strokeWidth="2"
                    strokeDasharray={feat.featureType === 'boundary' ? '6 4' : undefined}
                  />
                );
              })}
          </svg>
        </div>

        {/* Imported GeoJSON Feature Inventory */}
        <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-3.5 flex flex-col">
          <h3 className="text-sm font-semibold text-slate-200 mb-1">
            Imported GeoJSON Features ({importedFeatures.length})
          </h3>
          <p className="text-[11px] text-slate-400 mb-3">
            Uploaded QGIS layers are automatically projected into local meters and rendered simultaneously in 2D and 3D as <strong className="text-emerald-400">Actual geographic data</strong>.
          </p>

          {importedFeatures.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center border border-dashed border-slate-800 rounded p-4 text-xs text-slate-500">
              <p>No external QGIS GeoJSON loaded yet.</p>
              <p className="mt-1">Click &ldquo;Load Sample Adama GeoJSON&rdquo; or import your own `.geojson` file.</p>
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto max-h-[310px]">
              {importedFeatures.map((f) => (
                <div
                  key={f.id}
                  className="bg-[#07090E] border border-slate-800 rounded p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-emerald-300 truncate">{f.name}</span>
                    <span className="font-mono-tabular text-[10px] text-slate-400">{f.featureType}</span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Layer: {f.layerClass} · Vertices: {f.polygonCoords.length} · Est. Height: {f.heightM}m
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
