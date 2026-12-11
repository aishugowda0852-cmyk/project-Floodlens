import {
  CloudRain,
  Droplets,
  Thermometer,
  Wind,
  Gauge,
  Waves,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';
import type { KarnatakaDistrict } from '../data/karnatakaDistricts';
import type { DistrictTelemetry } from '../types/flood';
import { describeWmoCode, getRiskStyles } from '../utils/floodRisk';

interface DistrictInspectorProps {
  district: KarnatakaDistrict;
  telemetry: DistrictTelemetry | undefined;
  loading: boolean;
}

export function DistrictInspector({
  district,
  telemetry,
  loading,
}: DistrictInspectorProps) {
  const risk = telemetry?.risk;
  const riskStyles = getRiskStyles(risk?.level ?? 'UNAVAILABLE');
  const current = telemetry?.current;
  const weatherDesc = describeWmoCode(current?.weatherCode);

  const RiskIcon =
    risk?.level === 'HIGH'
      ? ShieldAlert
      : risk?.level === 'MEDIUM'
        ? AlertTriangle
        : risk?.level === 'LOW'
          ? ShieldCheck
          : HelpCircle;

  return (
    <aside className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
      {/* Header: District Identity */}
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
              <span>{district.region}</span>
              <span aria-hidden="true">·</span>
              <span>HQ: {district.hq}</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
              {district.name}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Basin: <span className="text-slate-700 font-medium">{district.basin}</span>
            </p>
          </div>
          <div className="text-right font-mono tabular-nums text-xs text-slate-500 shrink-0">
            <div>{district.lat.toFixed(2)}°N</div>
            <div>{district.lon.toFixed(2)}°E</div>
          </div>
        </div>

        {/* Flood Risk Classification Banner */}
        <div
          className={`mt-5 rounded-lg border p-4 ${riskStyles.bgClass} ${riskStyles.borderClass}`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <RiskIcon className={`w-5 h-5 shrink-0 ${riskStyles.textClass}`} aria-hidden="true" />
              <div>
                <div className="text-xs font-medium text-slate-600">Flood Risk Prediction</div>
                <div className={`font-display text-lg font-bold ${riskStyles.textClass}`}>
                  {loading && !telemetry ? 'Evaluating...' : riskStyles.label}
                </div>
              </div>
            </div>
            <span
              className={`w-3.5 h-3.5 rounded-full shrink-0 ${riskStyles.solidBgClass}`}
              aria-hidden="true"
            />
          </div>

          <p className="text-sm text-slate-700 mt-2.5 leading-relaxed">
            {loading && !telemetry
              ? 'Fetching verified live Open-Meteo and GloFAS telemetry...'
              : risk?.summary ?? 'Waiting for verified meteorological feed.'}
          </p>

          {risk && risk.factors.length > 0 && (
            <ul className="mt-3 pt-3 border-t border-black/10 space-y-1 text-xs text-slate-700">
              {risk.factors.map((factor, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-slate-400 select-none">•</span>
                  <span className="font-mono tabular-nums">{factor}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Weather & Rainfall Metrics Grid */}
      {loading && !telemetry ? (
        <div className="grid grid-cols-2 gap-3 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg bg-slate-100 border border-slate-200" />
          ))}
        </div>
      ) : !telemetry || !telemetry.dataAvailable || !current ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-center">
          <p className="text-sm font-medium text-slate-800">
            Live weather metrics are currently unavailable for {district.name}.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {telemetry?.error || 'Upstream meteorological service did not return verified data.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Current condition bar */}
          <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-sky-50/70 border border-sky-100">
            <div>
              <div className="text-xs text-slate-500">Current Weather Condition</div>
              <div className="font-display text-base font-semibold text-slate-900">
                {weatherDesc.label}
              </div>
            </div>
            <div className="text-right font-mono tabular-nums text-xs text-slate-600">
              <div>Cloud cover: {current.cloudCoverPct ?? '—'}%</div>
              <div>Obs: {current.observationTime.replace('T', ' ')} IST</div>
            </div>
          </div>

          {/* 6 KPI Grid */}
          <div className="grid grid-cols-2 gap-3">
            {/* Temperature */}
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Temperature</span>
                <Thermometer className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              </div>
              <div className="mt-1.5 flex items-baseline">
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                  {current.temperatureC !== null ? current.temperatureC.toFixed(1) : '—'}
                </span>
                <span className="text-xs font-mono text-slate-500 ml-1">°C</span>
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                Feels {current.apparentTemperatureC !== null ? `${current.apparentTemperatureC.toFixed(1)}°C` : '—'}
              </div>
            </div>

            {/* Humidity */}
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Humidity</span>
                <Droplets className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
              </div>
              <div className="mt-1.5 flex items-baseline">
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                  {current.humidityPct !== null ? Math.round(current.humidityPct) : '—'}
                </span>
                <span className="text-xs font-mono text-slate-500 ml-1">%</span>
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                Relative humidity
              </div>
            </div>

            {/* Current & Past 24h Rain */}
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Live Rainfall</span>
                <CloudRain className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              </div>
              <div className="mt-1.5 flex items-baseline">
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                  {current.precipitationMm !== null ? current.precipitationMm.toFixed(1) : '—'}
                </span>
                <span className="text-xs font-mono text-slate-500 ml-1">mm</span>
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                24h Past: {risk?.past24hRainMm !== null && risk?.past24hRainMm !== undefined ? `${risk.past24hRainMm.toFixed(1)} mm` : '—'}
              </div>
            </div>

            {/* Next 24h Forecast Rain */}
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Next 24h Rain</span>
                <CloudRain className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
              </div>
              <div className="mt-1.5 flex items-baseline">
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                  {risk?.next24hRainMm !== null && risk?.next24hRainMm !== undefined
                    ? risk.next24hRainMm.toFixed(1)
                    : '—'}
                </span>
                <span className="text-xs font-mono text-slate-500 ml-1">mm</span>
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                Peak: {risk?.peakHourlyRainMm !== null && risk?.peakHourlyRainMm !== undefined ? `${risk.peakHourlyRainMm.toFixed(1)} mm/h` : '—'}
              </div>
            </div>

            {/* Wind & Pressure */}
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Wind &amp; Pressure</span>
                <Wind className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
              </div>
              <div className="mt-1.5 flex items-baseline">
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                  {current.windSpeedKmh !== null ? current.windSpeedKmh.toFixed(1) : '—'}
                </span>
                <span className="text-xs font-mono text-slate-500 ml-1">km/h</span>
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums mt-1 inline-flex items-center gap-1">
                <Gauge className="w-3 h-3" aria-hidden="true" />
                {current.surfacePressureHpa !== null ? `${Math.round(current.surfacePressureHpa)} hPa` : '—'}
              </div>
            </div>

            {/* River Discharge (GloFAS) */}
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>River Discharge</span>
                <Waves className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
              </div>
              <div className="mt-1.5 flex items-baseline">
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                  {telemetry.river.available && telemetry.river.dischargeM3s !== null
                    ? telemetry.river.dischargeM3s.toFixed(1)
                    : 'N/A'}
                </span>
                {telemetry.river.available && (
                  <span className="text-xs font-mono text-slate-500 ml-1">m³/s</span>
                )}
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                {telemetry.river.available && telemetry.river.ratioToMean !== null
                  ? `${telemetry.river.ratioToMean.toFixed(2)}× basin mean`
                  : 'No major gauge in cell'}
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
