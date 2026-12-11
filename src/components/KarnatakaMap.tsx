import { useState, useMemo } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, MapPin } from 'lucide-react';
import {
  KARNATAKA_DISTRICTS,
  MAP_VIEWBOX,
  type KarnatakaDistrict,
  type KarnatakaRegion,
} from '../data/karnatakaDistricts';
import type { DistrictTelemetry, RiskLevel } from '../types/flood';
import { getRiskStyles } from '../utils/floodRisk';

interface KarnatakaMapProps {
  selectedDistrictId: string;
  onSelectDistrict: (districtId: string) => void;
  telemetryByDistrict: Record<string, DistrictTelemetry>;
  regionFilter: 'ALL' | KarnatakaRegion;
  onRegionFilterChange: (region: 'ALL' | KarnatakaRegion) => void;
  riskFilter: 'ALL' | RiskLevel;
  onRiskFilterChange: (risk: 'ALL' | RiskLevel) => void;
  userCoords: { lat: number; lon: number; insideKarnataka: boolean } | null;
}

const REGIONS: Array<'ALL' | KarnatakaRegion> = [
  'ALL',
  'Coastal',
  'Malnad',
  'North Interior',
  'South Interior',
];

export function KarnatakaMap({
  selectedDistrictId,
  onSelectDistrict,
  telemetryByDistrict,
  regionFilter,
  onRegionFilterChange,
  riskFilter,
  onRiskFilterChange,
  userCoords,
}: KarnatakaMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const hoveredDistrict = useMemo(
    () => KARNATAKA_DISTRICTS.find((d) => d.id === hoveredId) ?? null,
    [hoveredId],
  );

  // Project user coordinates into the exact same SVG coordinate space if inside Karnataka
  const userSvgPos = useMemo(() => {
    if (!userCoords || !userCoords.insideKarnataka) return null;
    const minLon = 74.05,
      maxLon = 78.59,
      minLat = 11.58,
      maxLat = 18.48;
    const cosLat = Math.cos((15 * Math.PI) / 180);
    const W = MAP_VIEWBOX.width,
      H = MAP_VIEWBOX.height,
      PAD = 24;
    const geoW = (maxLon - minLon) * cosLat;
    const geoH = maxLat - minLat;
    const scale = Math.min((W - 2 * PAD) / geoW, (H - 2 * PAD) / geoH);
    const offX = (W - geoW * scale) / 2;
    const offY = (H - geoH * scale) / 2;
    return {
      x: offX + (userCoords.lon - minLon) * cosLat * scale,
      y: offY + (maxLat - userCoords.lat) * scale,
    };
  }, [userCoords]);

  const handleZoomIn = () => setZoom((z) => Math.min(2.2, Number((z + 0.3).toFixed(1))));
  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.3).toFixed(1)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Focus view center when zooming onto selected district
  const selectedDist: KarnatakaDistrict | undefined = KARNATAKA_DISTRICTS.find(
    (d) => d.id === selectedDistrictId,
  );

  const viewBoxStr = useMemo(() => {
    if (zoom === 1) return `0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`;
    const vw = MAP_VIEWBOX.width / zoom;
    const vh = MAP_VIEWBOX.height / zoom;
    const cx = selectedDist ? selectedDist.svgX + pan.x : MAP_VIEWBOX.width / 2 + pan.x;
    const cy = selectedDist ? selectedDist.svgY + pan.y : MAP_VIEWBOX.height / 2 + pan.y;
    const vx = Math.max(0, Math.min(MAP_VIEWBOX.width - vw, cx - vw / 2));
    const vy = Math.max(0, Math.min(MAP_VIEWBOX.height - vh, cy - vh / 2));
    return `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }, [zoom, pan, selectedDist]);

  const hoveredTelemetry = hoveredDistrict ? telemetryByDistrict[hoveredDistrict.id] : undefined;
  const hoveredRiskStyles = getRiskStyles(hoveredTelemetry?.risk.level ?? 'UNAVAILABLE');

  return (
    <section
      id="karnataka-map"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Interactive Karnataka District Risk Map
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Select any of the 31 districts to inspect live rainfall, weather, and flood-risk telemetry.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in map"
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-sky-700 hover:bg-slate-50 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out map"
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-sky-700 hover:bg-slate-50 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset map zoom"
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-sky-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap min-h-[40px] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Region & Risk Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {REGIONS.map((reg) => {
            const active = regionFilter === reg;
            return (
              <button
                key={reg}
                type="button"
                onClick={() => onRegionFilterChange(reg)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-sky-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {reg === 'ALL' ? 'All Regions' : reg}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((lvl) => {
            const active = riskFilter === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onRiskFilterChange(lvl)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl === 'ALL' ? 'All Levels' : lvl.charAt(0) + lvl.slice(1).toLowerCase()}
              </button>
            );
          })}
        </div>
      </div>

      {/* Map Canvas + Hover Info Bar */}
      <div className="relative mt-4 bg-slate-50/80 border border-slate-200/80 rounded-lg overflow-hidden">
        {/* Top-left subtle legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white/90 border-b border-slate-200/80 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-3 h-3 rounded-xs bg-emerald-600 inline-block" aria-hidden="true" />
              LOW (Green)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-3 h-3 rounded-xs bg-amber-500 inline-block" aria-hidden="true" />
              MEDIUM (Yellow)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-3 h-3 rounded-xs bg-red-600 inline-block" aria-hidden="true" />
              HIGH (Red)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
              <span className="w-3 h-3 rounded-xs bg-slate-300 inline-block" aria-hidden="true" />
              Unavailable
            </span>
          </div>

          {userCoords && (
            <span className="inline-flex items-center gap-1 text-sky-700 font-medium">
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              {userCoords.insideKarnataka ? 'GPS Located in Karnataka' : 'GPS Outside Karnataka'}
            </span>
          )}
        </div>

        <div className="relative flex items-center justify-center p-2 sm:p-4 min-h-[460px] lg:min-h-[560px]">
          <svg
            viewBox={viewBoxStr}
            className="w-full h-auto max-h-[580px] select-none"
            role="img"
            aria-label="Interactive Choropleth Map of all 31 Districts in Karnataka"
          >
            <g>
              {KARNATAKA_DISTRICTS.map((dist) => {
                const tel = telemetryByDistrict[dist.id];
                const riskLevel: RiskLevel = tel?.risk.level ?? 'UNAVAILABLE';
                const styles = getRiskStyles(riskLevel);
                const isSelected = dist.id === selectedDistrictId;
                const isHovered = dist.id === hoveredId;

                const matchesRegion = regionFilter === 'ALL' || dist.region === regionFilter;
                const matchesRisk = riskFilter === 'ALL' || riskLevel === riskFilter;
                const dimmed = !matchesRegion || !matchesRisk;

                return (
                  <path
                    key={dist.id}
                    d={dist.path}
                    fill={isHovered ? styles.mapFillHover : styles.mapFill}
                    fillOpacity={dimmed ? 0.2 : isSelected ? 0.96 : 0.78}
                    stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                    strokeWidth={isSelected ? 2.4 / zoom : 1.1 / zoom}
                    strokeLinejoin="round"
                    className="cursor-pointer transition-opacity duration-150 focus:outline-none"
                    tabIndex={0}
                    role="button"
                    aria-label={`${dist.name} district — ${styles.label}`}
                    aria-pressed={isSelected}
                    onMouseEnter={() => setHoveredId(dist.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === dist.id ? null : prev))}
                    onClick={() => onSelectDistrict(dist.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectDistrict(dist.id);
                      }
                    }}
                  />
                );
              })}
            </g>

            {/* District Labels for major / non-overlapping readability */}
            <g className="pointer-events-none">
              {KARNATAKA_DISTRICTS.map((dist) => {
                const isSelected = dist.id === selectedDistrictId;
                const matchesRegion = regionFilter === 'ALL' || dist.region === regionFilter;
                const tel = telemetryByDistrict[dist.id];
                const riskLevel: RiskLevel = tel?.risk.level ?? 'UNAVAILABLE';
                const matchesRisk = riskFilter === 'ALL' || riskLevel === riskFilter;
                if ((!matchesRegion || !matchesRisk) && !isSelected) return null;

                // Compact label rendering; show all labels when zoomed in, or key/selected districts at 1x
                const showAtDefault =
                  isSelected ||
                  zoom >= 1.3 ||
                  ![
                    'bengaluru-rural',
                    'ramanagara',
                    'dharwad',
                    'gadag',
                    'haveri',
                    'mandya',
                    'yadgir',
                  ].includes(dist.id);

                if (!showAtDefault) return null;

                const shortName = dist.name
                  .replace(' Urban', '')
                  .replace('Chikkamagaluru', 'Chikkamag.')
                  .replace('Chamarajanagar', 'Chamarajan.')
                  .replace('Chikkaballapur', 'Chikkabal.')
                  .replace('Dakshina Kannada', 'D. Kannada')
                  .replace('Uttara Kannada', 'U. Kannada');

                return (
                  <text
                    key={`lbl-${dist.id}`}
                    x={dist.svgX}
                    y={dist.svgY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={(isSelected ? 10.5 : 8.5) / Math.sqrt(zoom)}
                    fontWeight={isSelected ? 700 : 600}
                    fill={riskLevel === 'UNAVAILABLE' ? '#1E293B' : '#FFFFFF'}
                    style={{
                      paintOrder: 'stroke',
                      stroke: riskLevel === 'UNAVAILABLE' ? 'rgba(255,255,255,0.85)' : 'rgba(15,23,42,0.72)',
                      strokeWidth: (isSelected ? 3 : 2.2) / Math.sqrt(zoom),
                      strokeLinejoin: 'round',
                    }}
                  >
                    {shortName}
                  </text>
                );
              })}

              {/* Selected District Highlight Ring */}
              {selectedDist && (
                <circle
                  cx={selectedDist.svgX}
                  cy={selectedDist.svgY - 11 / Math.sqrt(zoom)}
                  r={3.2 / Math.sqrt(zoom)}
                  fill="#0284C7"
                  stroke="#FFFFFF"
                  strokeWidth={1.5 / Math.sqrt(zoom)}
                />
              )}

              {/* User GPS Pin */}
              {userSvgPos && (
                <g transform={`translate(${userSvgPos.x}, ${userSvgPos.y})`}>
                  <circle
                    r={6.5 / Math.sqrt(zoom)}
                    fill="#0284C7"
                    fillOpacity={0.28}
                  />
                  <circle
                    r={4 / Math.sqrt(zoom)}
                    fill="#0284C7"
                    stroke="#FFFFFF"
                    strokeWidth={1.5 / Math.sqrt(zoom)}
                  />
                </g>
              )}
            </g>
          </svg>
        </div>

        {/* Fixed bottom-of-map live hover readout bar (avoids covering polygons on mobile & desktop) */}
        <div className="px-4 py-3 bg-white border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-sm min-h-[52px]">
          {hoveredDistrict ? (
            <>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-display font-semibold text-slate-900">
                  {hoveredDistrict.name}
                </span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="text-slate-600 text-xs">{hoveredDistrict.region}</span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className={`text-xs font-semibold ${hoveredRiskStyles.textClass}`}>
                  {hoveredRiskStyles.label}
                </span>
              </div>
              <div className="flex items-center gap-4 font-mono tabular-nums text-xs text-slate-700">
                <span>
                  24h Rain:{' '}
                  <strong>
                    {hoveredTelemetry?.risk.past24hRainMm !== null &&
                    hoveredTelemetry?.risk.past24hRainMm !== undefined
                      ? `${hoveredTelemetry.risk.past24hRainMm.toFixed(1)} mm`
                      : 'N/A'}
                  </strong>
                </span>
                <span>
                  Next 24h:{' '}
                  <strong>
                    {hoveredTelemetry?.risk.next24hRainMm !== null &&
                    hoveredTelemetry?.risk.next24hRainMm !== undefined
                      ? `${hoveredTelemetry.risk.next24hRainMm.toFixed(1)} mm`
                      : 'N/A'}
                  </strong>
                </span>
                <span>
                  Temp:{' '}
                  <strong>
                    {hoveredTelemetry?.current?.temperatureC !== null &&
                    hoveredTelemetry?.current?.temperatureC !== undefined
                      ? `${hoveredTelemetry.current.temperatureC.toFixed(1)}°C`
                      : 'N/A'}
                  </strong>
                </span>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500 flex items-center justify-between w-full">
              <span>Hover or click any district polygon on the map to inspect live metrics.</span>
              <span className="font-mono tabular-nums text-slate-600 hidden sm:inline">
                Selected: {selectedDist?.name ?? 'Bengaluru Urban'}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
