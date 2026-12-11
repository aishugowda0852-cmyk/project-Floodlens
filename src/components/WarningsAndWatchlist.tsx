import { useMemo, useState } from 'react';
import {
  BellRing,
  Search,
  ArrowUpDown,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Radio,
} from 'lucide-react';
import { KARNATAKA_DISTRICTS } from '../data/karnatakaDistricts';
import type { DistrictTelemetry, OfficialAlert, RiskLevel } from '../types/flood';
import { getRiskStyles } from '../utils/floodRisk';

interface WarningsAndWatchlistProps {
  telemetryByDistrict: Record<string, DistrictTelemetry>;
  alerts: OfficialAlert[];
  selectedDistrictId: string;
  onSelectDistrict: (districtId: string) => void;
  sachetAvailable: boolean;
  loading: boolean;
}

type SortKey = 'risk' | 'name' | 'past24' | 'next24' | 'temp';

const RISK_RANK: Record<RiskLevel, number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
  UNAVAILABLE: 0,
};

export function WarningsAndWatchlist({
  telemetryByDistrict,
  alerts,
  selectedDistrictId,
  onSelectDistrict,
  sachetAvailable,
  loading,
}: WarningsAndWatchlistProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('risk');
  const [sortAsc, setSortAsc] = useState(false);

  const elevatedDistricts = useMemo(() => {
    return KARNATAKA_DISTRICTS.filter((d) => {
      const lvl = telemetryByDistrict[d.id]?.risk.level;
      return lvl === 'HIGH' || lvl === 'MEDIUM';
    }).sort((a, b) => {
      const ra = RISK_RANK[telemetryByDistrict[a.id]?.risk.level ?? 'UNAVAILABLE'];
      const rb = RISK_RANK[telemetryByDistrict[b.id]?.risk.level ?? 'UNAVAILABLE'];
      if (rb !== ra) return rb - ra;
      const rainA = telemetryByDistrict[a.id]?.risk.next24hRainMm ?? 0;
      const rainB = telemetryByDistrict[b.id]?.risk.next24hRainMm ?? 0;
      return rainB - rainA;
    });
  }, [telemetryByDistrict]);

  const filteredAndSortedDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = KARNATAKA_DISTRICTS.filter(
      (d) =>
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.hq.toLowerCase().includes(q) ||
        d.basin.toLowerCase().includes(q),
    );

    return list.sort((a, b) => {
      const ta = telemetryByDistrict[a.id];
      const tb = telemetryByDistrict[b.id];
      let cmp = 0;

      if (sortKey === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortKey === 'risk') {
        cmp =
          RISK_RANK[ta?.risk.level ?? 'UNAVAILABLE'] -
          RISK_RANK[tb?.risk.level ?? 'UNAVAILABLE'];
        if (cmp === 0) {
          cmp = (ta?.risk.next24hRainMm ?? -1) - (tb?.risk.next24hRainMm ?? -1);
        }
      } else if (sortKey === 'past24') {
        cmp = (ta?.risk.past24hRainMm ?? -1) - (tb?.risk.past24hRainMm ?? -1);
      } else if (sortKey === 'next24') {
        cmp = (ta?.risk.next24hRainMm ?? -1) - (tb?.risk.next24hRainMm ?? -1);
      } else if (sortKey === 'temp') {
        cmp = (ta?.current?.temperatureC ?? -99) - (tb?.current?.temperatureC ?? -99);
      }

      return sortAsc ? cmp : -cmp;
    });
  }, [searchQuery, sortKey, sortAsc, telemetryByDistrict]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'name');
    }
  };

  return (
    <section id="warnings" className="space-y-6">
      {/* Early Warning Notifications Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
              <BellRing className="w-4 h-4 text-sky-700" aria-hidden="true" />
              <span>Karnataka Early Warning &amp; Alert Notifications</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Combines verified FloodLens threshold triggers (IMD rainfall &amp; GloFAS discharge) with live NDMA SACHET / Karnataka SDMA CAP alerts.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
            {elevatedDistricts.length} Elevated District{elevatedDistricts.length === 1 ? '' : 's'}
            <span className="mx-2 text-slate-300" aria-hidden="true">|</span>
            {alerts.length} Official CAP Alert{alerts.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-5">
          {/* Left: Threshold-Triggered District Flood Advisories */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              District Flood-Risk Advisories (Medium &amp; High)
            </h3>

            {loading && Object.keys(telemetryByDistrict).length === 0 ? (
              <div className="h-28 rounded-lg bg-slate-100 animate-pulse" />
            ) : elevatedDistricts.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-emerald-900">
                    All Monitored Districts at Low Flood Risk
                  </div>
                  <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                    No Karnataka district currently exceeds IMD moderate-to-heavy rainfall (&ge;25 mm/24h) or river discharge surge thresholds.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {elevatedDistricts.map((dist) => {
                  const tel = telemetryByDistrict[dist.id];
                  const styles = getRiskStyles(tel.risk.level);
                  const Icon = tel.risk.level === 'HIGH' ? ShieldAlert : AlertTriangle;

                  return (
                    <button
                      key={dist.id}
                      type="button"
                      onClick={() => onSelectDistrict(dist.id)}
                      className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${styles.bgClass} ${styles.borderClass} hover:brightness-98`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 font-display font-semibold text-sm text-slate-900">
                          <Icon className={`w-4 h-4 ${styles.textClass}`} aria-hidden="true" />
                          {dist.name}
                        </span>
                        <span className={`text-xs font-bold ${styles.textClass}`}>
                          {styles.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">
                        {tel.risk.summary}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-3 text-xs font-mono tabular-nums text-slate-600">
                        <span>24h Past: {tel.risk.past24hRainMm?.toFixed(1) ?? '—'} mm</span>
                        <span>Next 24h: {tel.risk.next24hRainMm?.toFixed(1) ?? '—'} mm</span>
                        {tel.river.available && tel.river.dischargeM3s !== null && (
                          <span>Flow: {tel.river.dischargeM3s.toFixed(1)} m³/s</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Live Official NDMA SACHET / IMD / KSNDMC CAP Feed */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center justify-between">
              <span>Official CAP Alerts (NDMA SACHET / IMD / SDMA)</span>
              <span className="text-xs font-normal text-slate-500">
                {sachetAvailable ? 'Feed Connected' : 'Feed Unavailable'}
              </span>
            </h3>

            {!sachetAvailable ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                The external NDMA SACHET CAP feed could not be reached right now. FloodLens is continuing flood-risk monitoring using live Open-Meteo weather and GloFAS river discharge feeds.
              </div>
            ) : alerts.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 flex items-start gap-3">
                <Radio className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-medium text-slate-800">
                    No Active Official Karnataka CAP Alerts
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    NDMA SACHET / IMD currently reports zero active severe weather or flood alerts targeting Karnataka districts.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {alerts.map((alert) => {
                  const isRed =
                    alert.severityColor.toLowerCase() === 'red' ||
                    alert.severity.toUpperCase().includes('WARNING');
                  const isOrange =
                    alert.severityColor.toLowerCase() === 'orange' ||
                    alert.severity.toUpperCase().includes('ALERT');

                  const boxCls = isRed
                    ? 'bg-red-50 border-red-200'
                    : isOrange
                      ? 'bg-amber-50 border-amber-300'
                      : 'bg-sky-50 border-sky-200';
                  const titleCls = isRed
                    ? 'text-red-900'
                    : isOrange
                      ? 'text-amber-900'
                      : 'text-sky-900';

                  return (
                    <div key={alert.id} className={`rounded-lg border p-3.5 ${boxCls}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold ${titleCls}`}>
                          {alert.severity} · {alert.disasterType}
                        </span>
                        <span className="text-xs text-slate-600 font-medium">
                          {alert.source}
                        </span>
                      </div>
                      <p className="text-xs text-slate-800 mt-1.5 leading-relaxed">
                        {alert.message}
                      </p>
                      <div className="mt-2 text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                        <span>Area: {alert.areaDescription}</span>
                        {alert.effectiveEnd && <span>Valid until: {alert.effectiveEnd}</span>}
                        {!alert.isHydrological && (
                          <span className="text-slate-500">(Non-flood SDMA advisory)</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* All 31 Karnataka Districts Watchlist Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              All 31 Karnataka Districts — Live Telemetry Matrix
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any district row to open its full forecast and flood-risk breakdown above.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search district, basin, region..."
              aria-label="Search Karnataka districts"
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:bg-white min-h-[40px]"
            />
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 font-medium">
                <th className="py-2.5 pr-3">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>District</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-2.5 px-3 hidden sm:table-cell">Region</th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('past24')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                  >
                    <span>Past 24h</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('next24')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                  >
                    <span>Next 24h</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('temp')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                  >
                    <span>Temp</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right hidden md:table-cell">Humidity</th>
                <th className="py-2.5 px-3 text-right hidden lg:table-cell">River Flow</th>
                <th className="py-2.5 pl-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('risk')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                  >
                    <span>Risk Level</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAndSortedDistricts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    No districts match &ldquo;{searchQuery}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredAndSortedDistricts.map((dist) => {
                  const tel = telemetryByDistrict[dist.id];
                  const styles = getRiskStyles(tel?.risk.level ?? 'UNAVAILABLE');
                  const isSelected = dist.id === selectedDistrictId;

                  return (
                    <tr
                      key={dist.id}
                      onClick={() => onSelectDistrict(dist.id)}
                      className={`cursor-pointer transition-colors h-11 ${
                        isSelected ? 'bg-sky-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 pr-3 font-medium text-slate-900 whitespace-nowrap">
                        {dist.name}
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-600 hidden sm:table-cell whitespace-nowrap">
                        {dist.region}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                        {tel?.risk.past24hRainMm !== null && tel?.risk.past24hRainMm !== undefined
                          ? `${tel.risk.past24hRainMm.toFixed(1)} mm`
                          : 'N/A'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                        {tel?.risk.next24hRainMm !== null && tel?.risk.next24hRainMm !== undefined
                          ? `${tel.risk.next24hRainMm.toFixed(1)} mm`
                          : 'N/A'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                        {tel?.current?.temperatureC !== null && tel?.current?.temperatureC !== undefined
                          ? `${tel.current.temperatureC.toFixed(1)}°C`
                          : 'N/A'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-xs text-slate-600 hidden md:table-cell whitespace-nowrap">
                        {tel?.current?.humidityPct !== null && tel?.current?.humidityPct !== undefined
                          ? `${Math.round(tel.current.humidityPct)}%`
                          : 'N/A'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-xs text-slate-600 hidden lg:table-cell whitespace-nowrap">
                        {tel?.river.available && tel.river.dischargeM3s !== null
                          ? `${tel.river.dischargeM3s.toFixed(1)} m³/s`
                          : '—'}
                      </td>
                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${styles.textClass}`}>
                          <span className={`w-2 h-2 rounded-full ${styles.solidBgClass}`} aria-hidden="true" />
                          {styles.shortLabel.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
