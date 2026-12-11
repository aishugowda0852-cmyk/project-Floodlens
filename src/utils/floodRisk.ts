import type {
  DistrictTelemetry,
  FloodRiskAssessment,
  OfficialAlert,
  RiskLevel,
} from '../types/flood';

export interface WeatherDescription {
  label: string;
  category: 'clear' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'heavy-rain' | 'thunderstorm';
}

export function describeWmoCode(code: number | null | undefined): WeatherDescription {
  if (code === null || code === undefined || Number.isNaN(code)) {
    return { label: 'Unavailable', category: 'cloudy' };
  }
  if (code === 0) return { label: 'Clear sky', category: 'clear' };
  if (code === 1) return { label: 'Mainly clear', category: 'clear' };
  if (code === 2) return { label: 'Partly cloudy', category: 'cloudy' };
  if (code === 3) return { label: 'Overcast', category: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Fog / mist', category: 'fog' };
  if (code === 51 || code === 53 || code === 55) return { label: 'Drizzle', category: 'drizzle' };
  if (code === 56 || code === 57) return { label: 'Freezing drizzle', category: 'drizzle' };
  if (code === 61) return { label: 'Light rain', category: 'rain' };
  if (code === 63) return { label: 'Moderate rain', category: 'rain' };
  if (code === 65) return { label: 'Heavy rain', category: 'heavy-rain' };
  if (code === 66 || code === 67) return { label: 'Cold rain', category: 'rain' };
  if (code === 71 || code === 73 || code === 75 || code === 77) return { label: 'Sleet / snow', category: 'rain' };
  if (code === 80) return { label: 'Light rain showers', category: 'rain' };
  if (code === 81) return { label: 'Moderate showers', category: 'rain' };
  if (code === 82) return { label: 'Violent rain showers', category: 'heavy-rain' };
  if (code === 95 || code === 96 || code === 99) return { label: 'Thunderstorm', category: 'thunderstorm' };
  return { label: `Weather code ${code}`, category: 'cloudy' };
}

/**
 * Deterministic, transparent Flood Risk Assessment strictly computed from verified live telemetry.
 * Follows India Meteorological Department (IMD) 24-hour rainfall thresholds + GloFAS river discharge anomaly
 * + official hydrological CAP alerts (NDMA SACHET / IMD / KSNDMC).
 */
export function assessDistrictFloodRisk(
  telemetry: Pick<DistrictTelemetry, 'dataAvailable' | 'current' | 'river'>,
  past24hRainMm: number | null,
  next24hRainMm: number | null,
  peakHourlyRainMm: number | null,
  maxRainProbPct: number | null,
  matchingAlerts: OfficialAlert[],
): FloodRiskAssessment {
  if (!telemetry.dataAvailable || !telemetry.current) {
    return {
      level: 'UNAVAILABLE',
      summary: 'Live meteorological data is currently unavailable for this district.',
      factors: ['Unable to verify real-time Open-Meteo telemetry.'],
      past24hRainMm: null,
      next24hRainMm: null,
      peakHourlyRainMm: null,
      maxRainProbPct: null,
    };
  }

  const past24 = past24hRainMm ?? 0;
  const next24 = next24hRainMm ?? 0;
  const peakHr = peakHourlyRainMm ?? 0;
  const curRain = telemetry.current.precipitationMm ?? 0;
  const max24hCombined = Math.max(past24, next24);
  const ratio = telemetry.river.available ? telemetry.river.ratioToMean : null;

  const hydroAlerts = matchingAlerts.filter((a) => a.isHydrological);
  const hasHighAlert = hydroAlerts.some(
    (a) =>
      a.severity.toUpperCase().includes('WARNING') ||
      a.severityColor.toLowerCase() === 'red' ||
      a.severityColor.toLowerCase() === 'orange',
  );
  const hasWatchAlert = hydroAlerts.length > 0 && !hasHighAlert;

  const factors: string[] = [];
  let level: RiskLevel = 'LOW';

  // High risk triggers (IMD Heavy Rainfall >= 64.5 mm/24h, flash downpour >= 25 mm/h, severe river surge >= 3.0x, or official Warning)
  if (
    max24hCombined >= 64.5 ||
    peakHr >= 25 ||
    curRain >= 25 ||
    (ratio !== null && ratio >= 3.0) ||
    hasHighAlert
  ) {
    level = 'HIGH';
  } else if (
    max24hCombined >= 25 ||
    peakHr >= 10 ||
    curRain >= 10 ||
    (ratio !== null && ratio >= 1.8) ||
    hasWatchAlert
  ) {
    level = 'MEDIUM';
  } else {
    level = 'LOW';
  }

  // Build explicit human-readable rationale factors strictly from verified numbers
  if (past24 > 0.1) {
    factors.push(`Observed 24h rainfall: ${past24.toFixed(1)} mm`);
  } else {
    factors.push('Observed 24h rainfall: 0.0 mm (dry conditions)');
  }

  if (next24 > 0.1) {
    factors.push(
      `Forecast next 24h: ${next24.toFixed(1)} mm (peak ${peakHr.toFixed(1)} mm/h${
        maxRainProbPct !== null ? `, up to ${Math.round(maxRainProbPct)}% prob` : ''
      })`,
    );
  } else {
    factors.push('Forecast next 24h: minimal or no rainfall expected');
  }

  if (telemetry.river.available && telemetry.river.dischargeM3s !== null) {
    const rText =
      ratio !== null
        ? `${telemetry.river.dischargeM3s.toFixed(1)} m³/s (${ratio.toFixed(2)}× seasonal mean)`
        : `${telemetry.river.dischargeM3s.toFixed(1)} m³/s`;
    factors.push(`GloFAS river discharge: ${rText}`);
  } else {
    factors.push('GloFAS river discharge: not applicable / unavailable for grid cell');
  }

  if (hydroAlerts.length > 0) {
    factors.push(`Official hydrological CAP alert active (${hydroAlerts[0].source})`);
  }

  const summary =
    level === 'HIGH'
      ? 'High flood or waterlogging potential based on heavy rainfall accumulation, runoff surge, or official alerts.'
      : level === 'MEDIUM'
        ? 'Moderate hydrological watch due to elevated rainfall forecast, intensity spikes, or rising discharge.'
        : 'Low flood risk. Verified rainfall and river discharge remain well below IMD heavy-rainfall thresholds.';

  return {
    level,
    summary,
    factors,
    past24hRainMm: past24hRainMm !== null ? Number(past24hRainMm.toFixed(1)) : null,
    next24hRainMm: next24hRainMm !== null ? Number(next24hRainMm.toFixed(1)) : null,
    peakHourlyRainMm: peakHourlyRainMm !== null ? Number(peakHourlyRainMm.toFixed(1)) : null,
    maxRainProbPct: maxRainProbPct !== null ? Math.round(maxRainProbPct) : null,
  };
}

export function getRiskStyles(level: RiskLevel) {
  switch (level) {
    case 'HIGH':
      return {
        label: 'HIGH RISK',
        shortLabel: 'High',
        bgClass: 'bg-red-50',
        borderClass: 'border-red-200',
        textClass: 'text-red-800',
        solidBgClass: 'bg-red-600',
        mapFill: '#DC2626',
        mapFillHover: '#B91C1C',
        mapStroke: '#991B1B',
      };
    case 'MEDIUM':
      return {
        label: 'MEDIUM RISK',
        shortLabel: 'Medium',
        bgClass: 'bg-amber-50',
        borderClass: 'border-amber-300',
        textClass: 'text-amber-900',
        solidBgClass: 'bg-amber-500',
        mapFill: '#EAB308',
        mapFillHover: '#CA8A04',
        mapStroke: '#A16207',
      };
    case 'LOW':
      return {
        label: 'LOW RISK',
        shortLabel: 'Low',
        bgClass: 'bg-emerald-50',
        borderClass: 'border-emerald-200',
        textClass: 'text-emerald-800',
        solidBgClass: 'bg-emerald-600',
        mapFill: '#16A34A',
        mapFillHover: '#15803D',
        mapStroke: '#166534',
      };
    default:
      return {
        label: 'DATA UNAVAILABLE',
        shortLabel: 'Unavailable',
        bgClass: 'bg-slate-100',
        borderClass: 'border-slate-300',
        textClass: 'text-slate-700',
        solidBgClass: 'bg-slate-500',
        mapFill: '#CBD5E1',
        mapFillHover: '#94A3B8',
        mapStroke: '#64748B',
      };
  }
}

export function getSafetyGuidance(level: RiskLevel): {
  headline: string;
  immediateActions: string[];
  preparednessChecklist: string[];
} {
  if (level === 'HIGH') {
    return {
      headline: 'Immediate Flood Precaution & Evacuation Readiness',
      immediateActions: [
        'Avoid low-lying roads, underpasses, riverbanks, and overflowing stormwater drains.',
        'Move vehicles, essential electronics, and important documents to upper floors or higher ground.',
        'Follow official district administration and KSNDMC evacuation instructions immediately.',
        'Never drive or walk through moving floodwater — 30 cm of water can sweep away vehicles.',
      ],
      preparednessChecklist: [
        'Keep a waterproof grab-bag with drinking water, torch, power bank, medications, and ID cards.',
        'Switch off main electrical breakers and LPG gas valves if water enters ground-floor rooms.',
        'Monitor official SACHET / IMD alerts and keep emergency contacts (112 / 1077) on speed dial.',
      ],
    };
  }
  if (level === 'MEDIUM') {
    return {
      headline: 'Heightened Watch & Drainage Caution',
      immediateActions: [
        'Check local drainage channels and clear blockages near compound walls or street inlets.',
        'Plan commutes around known waterlogging hotspots, railway underpasses, and tank bund roads.',
        'Monitor hourly rainfall updates on FloodLens before travelling through Malnad or Ghat passes.',
      ],
      preparednessChecklist: [
        'Charge phones and backup battery packs in case localized squalls disrupt power lines.',
        'Keep rain gear, emergency flashlight, and potable water stocked for 24–48 hours.',
        'Review nearest community shelter or high-ground route in your taluk/ward.',
      ],
    };
  }
  return {
    headline: 'Routine Monitoring & Monsoon Readiness',
    immediateActions: [
      'Current rainfall and basin discharge levels are within normal thresholds; no immediate flood hazard.',
      'Continue normal activities while staying aware of afternoon convective showers or local advisories.',
      'Report blocked stormwater grates or encroached drains to your local municipal or panchayat office.',
    ],
    preparednessChecklist: [
      'Save District Emergency Operations Centre (1077) and State Helpline (112 / 1070) numbers.',
      'Ensure household first-aid kit, waterproof document pouch, and backup lighting are accessible.',
      'Enable automatic refresh on FloodLens during active monsoon months (June–November).',
    ],
  };
}
