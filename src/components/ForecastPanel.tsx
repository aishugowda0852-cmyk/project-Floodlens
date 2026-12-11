import { useState } from 'react';
import { CloudRain, CalendarDays } from 'lucide-react';
import type { KarnatakaDistrict } from '../data/karnatakaDistricts';
import type { DistrictTelemetry } from '../types/flood';
import { describeWmoCode } from '../utils/floodRisk';

interface ForecastPanelProps {
  district: KarnatakaDistrict;
  telemetry: DistrictTelemetry | undefined;
  loading: boolean;
}

export function ForecastPanel({ district, telemetry, loading }: ForecastPanelProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const hourly = telemetry?.hourlyNext24h ?? [];
  const daily = telemetry?.dailyForecast ?? [];

  const maxPrecip = Math.max(5, ...hourly.map((h) => h.precipitationMm));
  const chartW = 720;
  const chartH = 220;
  const padL = 42;
  const padR = 38;
  const padT = 18;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const activePoint = hoverIdx !== null && hourly[hoverIdx] ? hourly[hoverIdx] : null;

  // Build SVG polyline for rain probability (0–100%)
  const probPoints = hourly
    .map((pt, i) => {
      const x = padL + ((i + 0.5) / Math.max(1, hourly.length)) * innerW;
      const pct = pt.probabilityPct ?? 0;
      const y = padT + innerH - (pct / 100) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <section id="forecast" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* 24-Hour Hourly Rainfall & Probability Chart */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
              <CloudRain className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <span>24-Hour Rainfall Forecast — {district.name}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hourly precipitation (mm) and rain probability (%) from Open-Meteo.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" aria-hidden="true" />
              Rainfall (mm)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 border-t-2 border-dashed border-teal-600 inline-block" aria-hidden="true" />
              Probability (%)
            </span>
          </div>
        </div>

        {/* Crosshair telemetry readout */}
        <div className="mt-3 mb-2 min-h-[28px] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200/70 rounded-lg px-3 py-1.5">
          {activePoint ? (
            <>
              <span className="text-slate-800 font-semibold">{activePoint.label}</span>
              <div className="flex items-center gap-4 text-slate-700">
                <span>Rain: <strong>{activePoint.precipitationMm.toFixed(1)} mm</strong></span>
                <span>Prob: <strong>{activePoint.probabilityPct !== null ? `${activePoint.probabilityPct}%` : '—'}</strong></span>
                <span>Temp: <strong>{activePoint.temperatureC !== null ? `${activePoint.temperatureC.toFixed(1)}°C` : '—'}</strong></span>
              </div>
            </>
          ) : (
            <span className="text-slate-500">
              Hover over any hour bar to inspect exact rainfall, probability, and temperature.
            </span>
          )}
        </div>

        {loading && hourly.length === 0 ? (
          <div className="h-[220px] rounded-lg bg-slate-100 animate-pulse mt-2" />
        ) : !telemetry?.dataAvailable || hourly.length === 0 ? (
          <div className="h-[220px] flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500 mt-2">
            Hourly rainfall forecast is currently unavailable for {district.name}.
          </div>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full min-w-[480px] h-auto select-none"
              role="img"
              aria-label={`24 hour rainfall forecast chart for ${district.name}`}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {/* Horizontal Y-axis gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                const y = padT + innerH - frac * innerH;
                const mmVal = (frac * maxPrecip).toFixed(1);
                const pctVal = Math.round(frac * 100);
                return (
                  <g key={idx}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth={1}
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748B"
                      className="font-mono"
                    >
                      {mmVal}
                    </text>
                    <text
                      x={chartW - padR + 6}
                      y={y + 3}
                      textAnchor="start"
                      fontSize="10"
                      fill="#0D9488"
                      className="font-mono"
                    >
                      {pctVal}%
                    </text>
                  </g>
                );
              })}

              {/* Precipitation Bars */}
              {hourly.map((pt, i) => {
                const slotW = innerW / hourly.length;
                const barW = Math.max(8, slotW * 0.56);
                const x = padL + i * slotW + (slotW - barW) / 2;
                const barH = Math.max(pt.precipitationMm > 0 ? 3 : 0, (pt.precipitationMm / maxPrecip) * innerH);
                const y = padT + innerH - barH;
                const isActive = hoverIdx === i;

                return (
                  <g key={pt.time}>
                    {isActive && (
                      <rect
                        x={padL + i * slotW}
                        y={padT}
                        width={slotW}
                        height={innerH}
                        fill="#E0F2FE"
                        fillOpacity={0.5}
                      />
                    )}
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={2}
                      fill={isActive ? '#0369A1' : '#0284C7'}
                    />
                    {/* Invisible wider hover target */}
                    <rect
                      x={padL + i * slotW}
                      y={padT}
                      width={slotW}
                      height={innerH + padB}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoverIdx(i)}
                    />
                    {/* X-axis tick every 4 hours */}
                    {i % 4 === 0 && (
                      <text
                        x={padL + i * slotW + slotW / 2}
                        y={chartH - 10}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748B"
                        className="font-mono"
                      >
                        {pt.label.replace(':00 ', '')}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Probability dashed line */}
              {hourly.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#0D9488"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  points={probPoints}
                  className="pointer-events-none"
                />
              )}

              {/* Active point dot on probability line */}
              {hoverIdx !== null && hourly[hoverIdx] && (
                <circle
                  cx={padL + ((hoverIdx + 0.5) / hourly.length) * innerW}
                  cy={
                    padT +
                    innerH -
                    ((hourly[hoverIdx].probabilityPct ?? 0) / 100) * innerH
                  }
                  r={4}
                  fill="#0D9488"
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                  className="pointer-events-none"
                />
              )}
            </svg>
          </div>
        )}
      </div>

      {/* 7-Day Rainfall & Weather Outlook Table */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-teal-600" aria-hidden="true" />
            <span>7-Day Rainfall &amp; Weather Outlook</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daily cumulative precipitation, peak rain probability, and temperature range.
          </p>
        </div>

        {loading && daily.length === 0 ? (
          <div className="space-y-2.5 mt-4 animate-pulse">
            {Array.from({ length: 7 }).map((_, idx) => (
              <div key={idx} className="h-9 bg-slate-100 rounded" />
            ))}
          </div>
        ) : !telemetry?.dataAvailable || daily.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-500">
            7-day forecast unavailable for {district.name}.
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium">
                  <th className="py-2 pr-2">Day</th>
                  <th className="py-2 px-2">Condition</th>
                  <th className="py-2 px-2 text-right">Rain</th>
                  <th className="py-2 px-2 text-right">Prob</th>
                  <th className="py-2 pl-2 text-right">Min / Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {daily.slice(0, 7).map((day) => {
                  const cond = describeWmoCode(day.weatherCode);
                  const rainVal = day.precipitationSumMm ?? 0;
                  const heavyHighlight = rainVal >= 64.5 ? 'text-red-700 font-semibold' : rainVal >= 25 ? 'text-amber-800 font-semibold' : 'text-slate-900';

                  return (
                    <tr key={day.date} className="hover:bg-slate-50/80 transition-colors h-10">
                      <td className="py-2 pr-2 font-medium text-slate-900 whitespace-nowrap">
                        {day.dayLabel}
                      </td>
                      <td className="py-2 px-2 text-slate-600 truncate max-w-[125px]" title={cond.label}>
                        {cond.label}
                      </td>
                      <td className={`py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap ${heavyHighlight}`}>
                        {day.precipitationSumMm !== null ? `${day.precipitationSumMm.toFixed(1)} mm` : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {day.probabilityMaxPct !== null ? `${Math.round(day.probabilityMaxPct)}%` : '—'}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {day.tempMinC !== null && day.tempMaxC !== null
                          ? `${Math.round(day.tempMinC)}° / ${Math.round(day.tempMaxC)}°`
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
