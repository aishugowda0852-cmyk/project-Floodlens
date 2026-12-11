import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { KARNATAKA_DISTRICTS } from './src/data/karnatakaDistricts.ts';
import { assessDistrictFloodRisk } from './src/utils/floodRisk.ts';
import type {
  DistrictTelemetry,
  OfficialAlert,
  StatewideFloodResponse,
} from './src/types/flood.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes server cache to respect upstream APIs
let cachedPayload: { timestamp: number; data: StatewideFloodResponse } | null = null;

const DISTRICT_ALIASES: Array<{ id: string; aliases: string[] }> = [
  { id: 'bagalkot', aliases: ['bagalkot', 'bagalkote'] },
  { id: 'ballari', aliases: ['ballari', 'bellary'] },
  { id: 'belagavi', aliases: ['belagavi', 'belgaum'] },
  { id: 'bengaluru-rural', aliases: ['bengaluru rural', 'bangalore rural'] },
  { id: 'bengaluru-urban', aliases: ['bengaluru urban', 'bengaluru', 'bangalore urban', 'bangalore'] },
  { id: 'bidar', aliases: ['bidar'] },
  { id: 'chamarajanagar', aliases: ['chamarajanagar', 'chamrajnagar'] },
  { id: 'chikkaballapur', aliases: ['chikkaballapur', 'chikkaballapura', 'chikballapur'] },
  { id: 'chikkamagaluru', aliases: ['chikkamagaluru', 'chikmagalur'] },
  { id: 'chitradurga', aliases: ['chitradurga'] },
  { id: 'dakshina-kannada', aliases: ['dakshina kannada', 'mangaluru', 'mangalore'] },
  { id: 'davanagere', aliases: ['davanagere', 'davangere'] },
  { id: 'dharwad', aliases: ['dharwad', 'hubballi', 'hubli'] },
  { id: 'gadag', aliases: ['gadag'] },
  { id: 'hassan', aliases: ['hassan'] },
  { id: 'haveri', aliases: ['haveri'] },
  { id: 'kalaburagi', aliases: ['kalaburagi', 'gulbarga'] },
  { id: 'kodagu', aliases: ['kodagu', 'coorg', 'madikeri'] },
  { id: 'kolar', aliases: ['kolar'] },
  { id: 'koppal', aliases: ['koppal'] },
  { id: 'mandya', aliases: ['mandya'] },
  { id: 'mysuru', aliases: ['mysuru', 'mysore'] },
  { id: 'raichur', aliases: ['raichur'] },
  { id: 'ramanagara', aliases: ['ramanagara', 'ramanagar'] },
  { id: 'shivamogga', aliases: ['shivamogga', 'shimoga'] },
  { id: 'tumakuru', aliases: ['tumakuru', 'tumkur'] },
  { id: 'udupi', aliases: ['udupi'] },
  { id: 'uttara-kannada', aliases: ['uttara kannada', 'karwar'] },
  { id: 'vijayanagara', aliases: ['vijayanagara', 'hosapete', 'hospet'] },
  { id: 'vijayapura', aliases: ['vijayapura', 'bijapur'] },
  { id: 'yadgir', aliases: ['yadgir', 'yadgiri'] },
];

function matchDistrictsInText(text: string): string[] {
  const lower = text.toLowerCase();
  const matched = new Set<string>();
  for (const entry of DISTRICT_ALIASES) {
    for (const alias of entry.aliases) {
      if (lower.includes(alias)) {
        matched.add(entry.id);
        break;
      }
    }
  }
  return Array.from(matched);
}

async function fetchWithTimeout(url: string, timeoutMs = 9000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'FloodLens-Karnataka/1.0',
        Accept: 'application/json, text/html;q=0.9',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function formatIstTimestamp(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
    hour12: true,
  }).format(date) + ' IST';
}

function formatHourLabel(isoTime: string): string {
  // isoTime from Open-Meteo with timezone=Asia/Kolkata is "YYYY-MM-DDTHH:mm"
  const parts = isoTime.split('T');
  if (parts.length !== 2) return isoTime;
  const [hourStr, minStr] = parts[1].split(':');
  const h = Number(hourStr);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${minStr} ${ampm}`;
}

function formatDayLabel(dateStr: string): string {
  const dt = new Date(`${dateStr}T00:00:00+05:30`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(dt);
}

function isHydrologicalAlert(disasterType: string, message: string): boolean {
  const combined = `${disasterType} ${message}`.toLowerCase();
  const hydroKeywords = [
    'rain',
    'flood',
    'thunderstorm',
    'cyclone',
    'squall',
    'lightning',
    'landslide',
    'storm',
    'waterlogging',
    'river',
    'dam',
    'reservoir',
    'inundation',
    'cloudburst',
  ];
  return hydroKeywords.some((k) => combined.includes(k));
}

async function buildStatewideSnapshot(): Promise<StatewideFloodResponse> {
  const lats = KARNATAKA_DISTRICTS.map((d) => d.lat.toFixed(4)).join(',');
  const lons = KARNATAKA_DISTRICTS.map((d) => d.lon.toFixed(4)).join(',');

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,cloud_cover,wind_speed_10m,surface_pressure` +
    `&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,rain,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,rain_sum,precipitation_probability_max,wind_speed_10m_max` +
    `&past_days=1&forecast_days=7&timezone=Asia%2FKolkata`;

  const floodUrl =
    `https://flood-api.open-meteo.com/v1/flood?latitude=${lats}&longitude=${lons}` +
    `&daily=river_discharge,river_discharge_mean,river_discharge_max&past_days=1&forecast_days=5`;

  const sachetUrl = 'https://sachet.ndma.gov.in/cap_public_website/FetchAllAlertDetails';
  const imdSubdivUrl = 'https://mausam.imd.gov.in/imd_latest/contents/subdivisionwise-warning.php';

  const [weatherRes, floodRes, sachetRes, imdRes] = await Promise.allSettled([
    fetchWithTimeout(weatherUrl, 10000),
    fetchWithTimeout(floodUrl, 10000),
    fetchWithTimeout(sachetUrl, 8000),
    fetchWithTimeout(imdSubdivUrl, 6000),
  ]);

  let weatherData: any[] | null = null;
  let weatherErr: string | undefined;
  if (weatherRes.status === 'fulfilled' && weatherRes.value.ok) {
    const parsed = await weatherRes.value.json();
    weatherData = Array.isArray(parsed) ? parsed : [parsed];
  } else {
    weatherErr =
      weatherRes.status === 'rejected'
        ? 'Open-Meteo Weather request timed out or failed'
        : `Open-Meteo Weather HTTP ${weatherRes.value.status}`;
  }

  let floodData: any[] | null = null;
  let floodErr: string | undefined;
  if (floodRes.status === 'fulfilled' && floodRes.value.ok) {
    const parsed = await floodRes.value.json();
    floodData = Array.isArray(parsed) ? parsed : [parsed];
  } else {
    floodErr =
      floodRes.status === 'rejected'
        ? 'Open-Meteo GloFAS Flood API unavailable'
        : `Open-Meteo GloFAS HTTP ${floodRes.value.status}`;
  }

  let alerts: OfficialAlert[] = [];
  let sachetAvailable = false;
  let totalNationalAlerts = 0;
  let sachetErr: string | undefined;

  if (sachetRes.status === 'fulfilled' && sachetRes.value.ok) {
    try {
      const rawAlerts = await sachetRes.value.json();
      if (Array.isArray(rawAlerts)) {
        sachetAvailable = true;
        totalNationalAlerts = rawAlerts.length;
        for (const item of rawAlerts) {
          const area = String(item.area_description || '');
          const source = String(item.alert_source || 'IMD / NDMA');
          const msg = String(item.warning_message || '');
          const dtype = String(item.disaster_type || 'Weather Advisory');
          const matchedIds = matchDistrictsInText(`${area} ${msg}`);
          const mentionsKarnataka =
            area.toLowerCase().includes('karnataka') ||
            source.toLowerCase().includes('karnataka') ||
            msg.toLowerCase().includes('karnataka') ||
            matchedIds.length > 0;

          if (mentionsKarnataka) {
            const districtIds =
              matchedIds.length > 0
                ? matchedIds
                : KARNATAKA_DISTRICTS.map((d) => d.id);
            alerts.push({
              id: String(item.identifier || item.alert_id_sdma_autoinc || Math.random()),
              source,
              severity: String(item.severity || 'ADVISORY'),
              severityColor: String(item.severity_color || 'yellow'),
              disasterType: dtype,
              isHydrological: isHydrologicalAlert(dtype, msg),
              areaDescription: area || 'Karnataka',
              matchedDistrictIds: districtIds,
              effectiveStart: String(item.effective_start_time || ''),
              effectiveEnd: String(item.effective_end_time || ''),
              message: msg,
            });
          }
        }
      }
    } catch {
      sachetErr = 'Failed to parse NDMA SACHET CAP payload';
    }
  } else {
    sachetErr = 'NDMA SACHET CAP feed unreachable';
  }

  let imdAvailable = false;
  let imdNote =
    'IMD direct district API requires IP whitelisting; hydrological CAP warnings are ingested via NDMA SACHET.';
  if (imdRes.status === 'fulfilled' && imdRes.value.ok) {
    try {
      const html = await imdRes.value.text();
      if (
        html.toLowerCase().includes('coastal karnataka') ||
        html.toLowerCase().includes('interior karnataka')
      ) {
        imdAvailable = true;
        imdNote = 'IMD Mausam subdivision portal reachable; CAP alerts synced via NDMA SACHET.';
      }
    } catch {
      // keep default note
    }
  }

  const now = new Date();
  const districts: Record<string, DistrictTelemetry> = {};

  for (let i = 0; i < KARNATAKA_DISTRICTS.length; i++) {
    const dist = KARNATAKA_DISTRICTS[i];
    const w = weatherData?.[i];
    const f = floodData?.[i];

    const matchingAlerts = alerts.filter((a) => a.matchedDistrictIds.includes(dist.id));

    if (!w || !w.current) {
      const fallbackTelemetry: DistrictTelemetry = {
        districtId: dist.id,
        dataAvailable: false,
        error: weatherErr || 'District weather telemetry missing in upstream payload',
        current: null,
        hourlyNext24h: [],
        dailyForecast: [],
        river: {
          available: false,
          dischargeM3s: null,
          dischargeMeanM3s: null,
          dischargeMaxM3s: null,
          ratioToMean: null,
        },
        risk: assessDistrictFloodRisk(
          {
            dataAvailable: false,
            current: null,
            river: {
              available: false,
              dischargeM3s: null,
              dischargeMeanM3s: null,
              dischargeMaxM3s: null,
              ratioToMean: null,
            },
          },
          null,
          null,
          null,
          null,
          matchingAlerts,
        ),
      };
      districts[dist.id] = fallbackTelemetry;
      continue;
    }

    const currentTimeStr: string = w.current.time || '';
    const hourlyTimes: string[] = w.hourly?.time || [];
    const hourlyPrecip: Array<number | null> = w.hourly?.precipitation || [];
    const hourlyRain: Array<number | null> = w.hourly?.rain || [];
    const hourlyProb: Array<number | null> = w.hourly?.precipitation_probability || [];
    const hourlyTemp: Array<number | null> = w.hourly?.temperature_2m || [];
    const hourlyCode: Array<number | null> = w.hourly?.weather_code || [];

    // Locate the current hour index in hourly series (which starts from past_days=1)
    let curHourIdx = hourlyTimes.findIndex((t) => t >= currentTimeStr.slice(0, 13));
    if (curHourIdx < 0) curHourIdx = Math.min(24, Math.max(0, hourlyTimes.length - 24));

    // Past 24 hours precipitation sum
    const pastStart = Math.max(0, curHourIdx - 24);
    let past24hSum = 0;
    for (let h = pastStart; h < curHourIdx; h++) {
      past24hSum += Number(hourlyPrecip[h] ?? 0);
    }

    // Next 24 hours series & sum
    const nextEnd = Math.min(hourlyTimes.length, curHourIdx + 24);
    const hourlyNext24h = [];
    let next24hSum = 0;
    let peakHourly = 0;
    let maxProb = 0;

    for (let h = curHourIdx; h < nextEnd; h++) {
      const p = Number(hourlyPrecip[h] ?? 0);
      const r = Number(hourlyRain[h] ?? p);
      const prob = hourlyProb[h] !== null && hourlyProb[h] !== undefined ? Number(hourlyProb[h]) : null;
      next24hSum += p;
      if (p > peakHourly) peakHourly = p;
      if (prob !== null && prob > maxProb) maxProb = prob;

      hourlyNext24h.push({
        time: hourlyTimes[h],
        label: formatHourLabel(hourlyTimes[h]),
        precipitationMm: Number(p.toFixed(1)),
        rainMm: Number(r.toFixed(1)),
        probabilityPct: prob,
        temperatureC:
          hourlyTemp[h] !== null && hourlyTemp[h] !== undefined
            ? Number(Number(hourlyTemp[h]).toFixed(1))
            : null,
        weatherCode:
          hourlyCode[h] !== null && hourlyCode[h] !== undefined ? Number(hourlyCode[h]) : null,
      });
    }

    // Daily forecast (skip past day index 0 if date < today's current date)
    const dailyDates: string[] = w.daily?.time || [];
    const todayDate = currentTimeStr.slice(0, 10);
    const dailyForecast = [];
    for (let dIdx = 0; dIdx < dailyDates.length; dIdx++) {
      if (todayDate && dailyDates[dIdx] < todayDate) continue;
      dailyForecast.push({
        date: dailyDates[dIdx],
        dayLabel: dailyDates[dIdx] === todayDate ? 'Today' : formatDayLabel(dailyDates[dIdx]),
        weatherCode: w.daily?.weather_code?.[dIdx] ?? null,
        tempMaxC: w.daily?.temperature_2m_max?.[dIdx] ?? null,
        tempMinC: w.daily?.temperature_2m_min?.[dIdx] ?? null,
        precipitationSumMm: w.daily?.precipitation_sum?.[dIdx] ?? null,
        rainSumMm: w.daily?.rain_sum?.[dIdx] ?? null,
        probabilityMaxPct: w.daily?.precipitation_probability_max?.[dIdx] ?? null,
        windMaxKmh: w.daily?.wind_speed_10m_max?.[dIdx] ?? null,
      });
    }

    // River discharge metrics from GloFAS
    let river = {
      available: false,
      dischargeM3s: null as number | null,
      dischargeMeanM3s: null as number | null,
      dischargeMaxM3s: null as number | null,
      ratioToMean: null as number | null,
    };

    if (f && f.daily && Array.isArray(f.daily.time)) {
      const fIdx = Math.max(0, f.daily.time.findIndex((dt: string) => dt >= todayDate));
      const dVal = f.daily.river_discharge?.[fIdx];
      const dMean = f.daily.river_discharge_mean?.[fIdx];
      const dMax = f.daily.river_discharge_max?.[fIdx];
      if (typeof dVal === 'number' && !Number.isNaN(dVal)) {
        const meanNum = typeof dMean === 'number' && !Number.isNaN(dMean) ? dMean : null;
        const maxNum = typeof dMax === 'number' && !Number.isNaN(dMax) ? dMax : null;
        const ratioToMean = meanNum && meanNum > 0.05 ? Number((dVal / meanNum).toFixed(2)) : null;
        river = {
          available: true,
          dischargeM3s: Number(dVal.toFixed(2)),
          dischargeMeanM3s: meanNum !== null ? Number(meanNum.toFixed(2)) : null,
          dischargeMaxM3s: maxNum !== null ? Number(maxNum.toFixed(2)) : null,
          ratioToMean,
        };
      }
    }

    const currentMetrics = {
      observationTime: currentTimeStr,
      temperatureC: w.current.temperature_2m ?? null,
      apparentTemperatureC: w.current.apparent_temperature ?? null,
      humidityPct: w.current.relative_humidity_2m ?? null,
      precipitationMm: w.current.precipitation ?? null,
      rainMm: w.current.rain ?? null,
      showersMm: w.current.showers ?? null,
      weatherCode: w.current.weather_code ?? null,
      cloudCoverPct: w.current.cloud_cover ?? null,
      windSpeedKmh: w.current.wind_speed_10m ?? null,
      surfacePressureHpa: w.current.surface_pressure ?? null,
    };

    const risk = assessDistrictFloodRisk(
      { dataAvailable: true, current: currentMetrics, river },
      past24hSum,
      next24hSum,
      peakHourly,
      maxProb,
      matchingAlerts,
    );

    districts[dist.id] = {
      districtId: dist.id,
      dataAvailable: true,
      current: currentMetrics,
      hourlyNext24h,
      dailyForecast,
      river,
      risk,
    };
  }

  return {
    fetchedAt: now.toISOString(),
    fetchedAtIst: formatIstTimestamp(now),
    cached: false,
    sources: {
      openMeteoWeather: { available: weatherData !== null, error: weatherErr },
      openMeteoFlood: { available: floodData !== null, error: floodErr },
      ndmaSachet: {
        available: sachetAvailable,
        totalNationalAlerts,
        karnatakaAlerts: alerts.length,
        error: sachetErr,
      },
      imdPortal: { available: imdAvailable, note: imdNote },
    },
    districts,
    alerts,
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'FloodLens Karnataka', time: new Date().toISOString() });
  });

  app.get('/api/floodlens/karnataka', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      if (!forceRefresh && cachedPayload && Date.now() - cachedPayload.timestamp < CACHE_TTL_MS) {
        res.json({ ...cachedPayload.data, cached: true });
        return;
      }

      const data = await buildStatewideSnapshot();
      cachedPayload = { timestamp: Date.now(), data };
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected server error';
      res.status(500).json({ error: 'Failed to retrieve live meteorological data', detail: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FloodLens server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
