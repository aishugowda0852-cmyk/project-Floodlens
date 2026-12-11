import { KARNATAKA_DISTRICTS, type KarnatakaDistrict } from '../data/karnatakaDistricts';

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestKarnatakaDistrict(
  lat: number,
  lon: number,
): { district: KarnatakaDistrict; distanceKm: number; insideKarnatakaBounds: boolean } {
  let nearest = KARNATAKA_DISTRICTS[0];
  let bestDist = Infinity;

  for (const d of KARNATAKA_DISTRICTS) {
    const dist = haversineKm(lat, lon, d.lat, d.lon);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = d;
    }
  }

  // Approximate bounding box check for Karnataka (11.5N–18.5N, 74.0E–78.6E) + 60km proximity tolerance
  const insideKarnatakaBounds =
    lat >= 11.4 && lat <= 18.6 && lon >= 73.9 && lon <= 78.7 && bestDist <= 140;

  return {
    district: nearest,
    distanceKm: Math.round(bestDist),
    insideKarnatakaBounds,
  };
}
