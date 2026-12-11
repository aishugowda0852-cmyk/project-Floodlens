export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'UNAVAILABLE';

export interface HourlyPoint {
  time: string;
  label: string;
  precipitationMm: number;
  rainMm: number;
  probabilityPct: number | null;
  temperatureC: number | null;
  weatherCode: number | null;
}

export interface DailyForecastPoint {
  date: string;
  dayLabel: string;
  weatherCode: number | null;
  tempMaxC: number | null;
  tempMinC: number | null;
  precipitationSumMm: number | null;
  rainSumMm: number | null;
  probabilityMaxPct: number | null;
  windMaxKmh: number | null;
}

export interface CurrentWeatherMetrics {
  observationTime: string;
  temperatureC: number | null;
  apparentTemperatureC: number | null;
  humidityPct: number | null;
  precipitationMm: number | null;
  rainMm: number | null;
  showersMm: number | null;
  weatherCode: number | null;
  cloudCoverPct: number | null;
  windSpeedKmh: number | null;
  surfacePressureHpa: number | null;
}

export interface RiverFloodMetrics {
  available: boolean;
  dischargeM3s: number | null;
  dischargeMeanM3s: number | null;
  dischargeMaxM3s: number | null;
  ratioToMean: number | null;
}

export interface FloodRiskAssessment {
  level: RiskLevel;
  summary: string;
  factors: string[];
  past24hRainMm: number | null;
  next24hRainMm: number | null;
  peakHourlyRainMm: number | null;
  maxRainProbPct: number | null;
}

export interface OfficialAlert {
  id: string;
  source: string;
  severity: string;
  severityColor: string;
  disasterType: string;
  isHydrological: boolean;
  areaDescription: string;
  matchedDistrictIds: string[];
  effectiveStart: string;
  effectiveEnd: string;
  message: string;
}

export interface DistrictTelemetry {
  districtId: string;
  dataAvailable: boolean;
  error?: string;
  current: CurrentWeatherMetrics | null;
  hourlyNext24h: HourlyPoint[];
  dailyForecast: DailyForecastPoint[];
  river: RiverFloodMetrics;
  risk: FloodRiskAssessment;
}

export interface SourceStatus {
  openMeteoWeather: { available: boolean; error?: string };
  openMeteoFlood: { available: boolean; error?: string };
  ndmaSachet: { available: boolean; totalNationalAlerts: number; karnatakaAlerts: number; error?: string };
  imdPortal: { available: boolean; note: string };
}

export interface StatewideFloodResponse {
  fetchedAt: string;
  fetchedAtIst: string;
  cached: boolean;
  sources: SourceStatus;
  districts: Record<string, DistrictTelemetry>;
  alerts: OfficialAlert[];
}
