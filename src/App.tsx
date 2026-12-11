import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
  AlertCircle,
  MapPin,
  Clock,
  ChevronDown,
  Database,
} from 'lucide-react';
import {
  KARNATAKA_DISTRICTS,
  type KarnatakaRegion,
} from './data/karnatakaDistricts';
import type { RiskLevel, StatewideFloodResponse } from './types/flood';
import { findNearestKarnatakaDistrict } from './utils/geo';
import { TopBar } from './components/TopBar';
import { KarnatakaMap } from './components/KarnatakaMap';
import { DistrictInspector } from './components/DistrictInspector';
import { ForecastPanel } from './components/ForecastPanel';
import { WarningsAndWatchlist } from './components/WarningsAndWatchlist';
import { SafetyPreparedness } from './components/SafetyPreparedness';

const AUTO_REFRESH_SECONDS = 300; // 5 minutes

export default function App() {
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('bengaluru-urban');
  const [regionFilter, setRegionFilter] = useState<'ALL' | KarnatakaRegion>('ALL');
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');

  const [snapshot, setSnapshot] = useState<StatewideFloodResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(true);
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState<number>(AUTO_REFRESH_SECONDS);

  const [locating, setLocating] = useState<boolean>(false);
  const [locationFeedback, setLocationFeedback] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lon: number;
    insideKarnataka: boolean;
  } | null>(null);

  const loadStatewideTelemetry = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setFetchError(null);

    try {
      const url = forceRefresh
        ? '/api/floodlens/karnataka?refresh=1'
        : '/api/floodlens/karnataka';
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const data: StatewideFloodResponse = await res.json();
      setSnapshot(data);
      setSecondsUntilRefresh(AUTO_REFRESH_SECONDS);

      if (!data.sources.openMeteoWeather.available) {
        setFetchError(
          data.sources.openMeteoWeather.error ||
            'Open-Meteo Weather API is currently unavailable. Showing verified availability status only.',
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error loading live weather data';
      setFetchError(`Unable to fetch live weather telemetry (${msg}).`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStatewideTelemetry(false);
  }, [loadStatewideTelemetry]);

  // Countdown + Auto-Refresh interval
  useEffect(() => {
    if (!autoRefreshEnabled) return;
    const timer = setInterval(() => {
      setSecondsUntilRefresh((prev) => {
        if (prev <= 1) {
          loadStatewideTelemetry(true);
          return AUTO_REFRESH_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [autoRefreshEnabled, loadStatewideTelemetry]);

  const handleDetectLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocationFeedback('Geolocation is not supported by your browser. Please select a district manually.');
      return;
    }

    setLocating(true);
    setLocationFeedback(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const match = findNearestKarnatakaDistrict(latitude, longitude);
        setUserCoords({
          lat: latitude,
          lon: longitude,
          insideKarnataka: match.insideKarnatakaBounds,
        });
        setSelectedDistrictId(match.district.id);
        setLocating(false);

        if (match.insideKarnatakaBounds) {
          setLocationFeedback(
            `Detected location matched to ${match.district.name} (${match.distanceKm} km from district HQ).`,
          );
        } else {
          setLocationFeedback(
            `Your coordinates (${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°E) are outside Karnataka. Showing nearest Karnataka district: ${match.district.name}.`,
          );
        }
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationFeedback('Location permission denied. Select any Karnataka district from the dropdown or map.');
        } else {
          setLocationFeedback('Unable to determine GPS position right now. Please select a district manually.');
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }, []);

  const selectedDistrict = useMemo(
    () => KARNATAKA_DISTRICTS.find((d) => d.id === selectedDistrictId) ?? KARNATAKA_DISTRICTS[0],
    [selectedDistrictId],
  );

  const telemetryByDistrict = snapshot?.districts ?? {};
  const selectedTelemetry = telemetryByDistrict[selectedDistrict.id];

  // Statewide summary counts
  const riskCounts = useMemo(() => {
    const counts = { HIGH: 0, MEDIUM: 0, LOW: 0, UNAVAILABLE: 0 };
    for (const dist of KARNATAKA_DISTRICTS) {
      const lvl = telemetryByDistrict[dist.id]?.risk.level ?? 'UNAVAILABLE';
      counts[lvl] += 1;
    }
    return counts;
  }, [telemetryByDistrict]);

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar locating={locating} onDetectLocation={handleDetectLocation} />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Hero / Control Strip */}
        <section
          id="overview"
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
                <span className="font-medium text-teal-700">Karnataka Hydrological Network</span>
                <span aria-hidden="true">·</span>
                <span>31 Districts</span>
                <span aria-hidden="true">·</span>
                <span>Open-Meteo + GloFAS + NDMA SACHET</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
                Hyperlocal Flood Prediction &amp; Early-Warning System
              </h1>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Live rainfall tracking, river discharge anomalies, and verified district-level flood-risk classifications across Coastal, Malnad, North Interior, and South Interior Karnataka.
              </p>
            </div>

            {/* District Selector + Refresh Controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <div className="relative min-w-[240px]">
                <label htmlFor="district-select" className="sr-only">
                  Select Karnataka District
                </label>
                <select
                  id="district-select"
                  value={selectedDistrictId}
                  onChange={(e) => setSelectedDistrictId(e.target.value)}
                  className="w-full appearance-none bg-slate-50 hover:bg-white border border-slate-300 rounded-lg pl-3.5 pr-9 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600 cursor-pointer min-h-[42px]"
                >
                  {(['Coastal', 'Malnad', 'North Interior', 'South Interior'] as const).map((reg) => (
                    <optgroup key={reg} label={`${reg} Karnataka`}>
                      {KARNATAKA_DISTRICTS.filter((d) => d.region === reg).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.hq})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>

              <button
                type="button"
                onClick={() => loadStatewideTelemetry(true)}
                disabled={refreshing}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 min-h-[42px]"
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{refreshing ? 'Updating...' : 'Refresh Data'}</span>
              </button>
            </div>
          </div>

          {/* Location Feedback or API Error Banner */}
          {locationFeedback && (
            <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs text-sky-900 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-sky-700 shrink-0" aria-hidden="true" />
                <span>{locationFeedback}</span>
              </span>
              <button
                type="button"
                onClick={() => setLocationFeedback(null)}
                className="text-sky-700 hover:underline font-medium cursor-pointer whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {fetchError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
                <span>{fetchError}</span>
              </span>
              <button
                type="button"
                onClick={() => loadStatewideTelemetry(true)}
                className="font-semibold text-red-800 hover:underline cursor-pointer whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {/* Bottom Strip: Statewide Risk Counts & Verified Source Timestamp */}
          <div className="pt-4 border-t border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            {/* Risk Distribution Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setRiskFilter((f) => (f === 'HIGH' ? 'ALL' : 'HIGH'))}
                className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  riskFilter === 'HIGH'
                    ? 'bg-red-50 border-red-300'
                    : 'bg-slate-50/70 border-slate-200 hover:border-red-200'
                }`}
              >
                <div className="text-xs text-slate-500">High Risk Districts</div>
                <div className="font-mono tabular-nums text-xl font-bold text-red-700 mt-0.5">
                  {loading && !snapshot ? '—' : riskCounts.HIGH}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRiskFilter((f) => (f === 'MEDIUM' ? 'ALL' : 'MEDIUM'))}
                className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  riskFilter === 'MEDIUM'
                    ? 'bg-amber-50 border-amber-300'
                    : 'bg-slate-50/70 border-slate-200 hover:border-amber-200'
                }`}
              >
                <div className="text-xs text-slate-500">Medium Risk Districts</div>
                <div className="font-mono tabular-nums text-xl font-bold text-amber-700 mt-0.5">
                  {loading && !snapshot ? '—' : riskCounts.MEDIUM}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRiskFilter((f) => (f === 'LOW' ? 'ALL' : 'LOW'))}
                className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  riskFilter === 'LOW'
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-slate-50/70 border-slate-200 hover:border-emerald-200'
                }`}
              >
                <div className="text-xs text-slate-500">Low Risk Districts</div>
                <div className="font-mono tabular-nums text-xl font-bold text-emerald-700 mt-0.5">
                  {loading && !snapshot ? '—' : riskCounts.LOW}
                </div>
              </button>

              <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70">
                <div className="text-xs text-slate-500">Unavailable Feeds</div>
                <div className="font-mono tabular-nums text-xl font-bold text-slate-700 mt-0.5">
                  {loading && !snapshot ? '—' : riskCounts.UNAVAILABLE}
                </div>
              </div>
            </div>

            {/* Timestamp, Auto-Refresh Toggle & Source Status */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
                <span>
                  Updated:{' '}
                  <strong className="text-slate-900">
                    {snapshot?.fetchedAtIst ?? (loading ? 'Loading...' : 'Unavailable')}
                  </strong>
                </span>
              </div>

              <span className="hidden sm:inline text-slate-300" aria-hidden="true">|</span>

              <button
                type="button"
                onClick={() => setAutoRefreshEnabled((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer whitespace-nowrap"
              >
                <span>
                  Auto-refresh: {autoRefreshEnabled ? `On (${formatCountdown(secondsUntilRefresh)})` : 'Paused'}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Asymmetric Split Stage: Interactive Map + Selected District Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 flex flex-col">
            <KarnatakaMap
              selectedDistrictId={selectedDistrictId}
              onSelectDistrict={setSelectedDistrictId}
              telemetryByDistrict={telemetryByDistrict}
              regionFilter={regionFilter}
              onRegionFilterChange={setRegionFilter}
              riskFilter={riskFilter}
              onRiskFilterChange={setRiskFilter}
              userCoords={userCoords}
            />
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <DistrictInspector
              district={selectedDistrict}
              telemetry={selectedTelemetry}
              loading={loading}
            />
          </div>
        </div>

        {/* 24-Hour & 7-Day Forecasts */}
        <ForecastPanel
          district={selectedDistrict}
          telemetry={selectedTelemetry}
          loading={loading}
        />

        {/* Early Warning Notifications & All 31 Districts Watchlist */}
        <WarningsAndWatchlist
          telemetryByDistrict={telemetryByDistrict}
          alerts={snapshot?.alerts ?? []}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={(id) => {
            setSelectedDistrictId(id);
            document.getElementById('karnataka-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          sachetAvailable={snapshot?.sources.ndmaSachet.available ?? false}
          loading={loading}
        />

        {/* Safety Instructions & Emergency Preparedness */}
        <SafetyPreparedness
          district={selectedDistrict}
          riskLevel={selectedTelemetry?.risk.level ?? 'UNAVAILABLE'}
        />
      </main>

      {/* Clean Data Attribution Footer */}
      <footer className="bg-white border-t border-slate-200 mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <div className="font-display font-semibold text-slate-800">
              FloodLens — Karnataka Flood Prediction &amp; Early-Warning Platform
            </div>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Database className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
              <span>
                Sources: Open-Meteo Forecast ({snapshot?.sources.openMeteoWeather.available ? 'Verified' : 'Unavailable'})
              </span>
              <span aria-hidden="true">·</span>
              <span>
                GloFAS Flood Discharge ({snapshot?.sources.openMeteoFlood.available ? 'Verified' : 'Unavailable'})
              </span>
              <span aria-hidden="true">·</span>
              <span>
                NDMA SACHET / IMD CAP ({snapshot?.sources.ndmaSachet.available ? 'Verified' : 'Unavailable'})
              </span>
            </p>
            {snapshot?.sources.imdPortal.note && (
              <p className="text-[11px] text-slate-400">{snapshot.sources.imdPortal.note}</p>
            )}
          </div>
          <div className="text-slate-500">
            All risk classifications are computed strictly from verified live meteorological feeds.
          </div>
        </div>
      </footer>
    </div>
  );
}
