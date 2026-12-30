export interface GeoLocationOption {
  name: string;
  state: string;
  lat: number;
  lng: number;
}

// Curated Indian intercity hub coordinates (with Madhya Pradesh corridors prioritized)
export const INDIA_CITIES: GeoLocationOption[] = [
  { name: "Indore", state: "Madhya Pradesh", lat: 22.7196, lng: 75.8577 },
  { name: "Bhopal", state: "Madhya Pradesh", lat: 23.2599, lng: 77.4126 },
  { name: "Ujjain", state: "Madhya Pradesh", lat: 23.1765, lng: 75.7885 },
  { name: "Dewas", state: "Madhya Pradesh", lat: 22.9676, lng: 76.0534 },
  { name: "Betul", state: "Madhya Pradesh", lat: 21.9008, lng: 77.9006 },
  { name: "Sehore", state: "Madhya Pradesh", lat: 23.2032, lng: 77.0844 },
  { name: "Itarsi", state: "Madhya Pradesh", lat: 22.6143, lng: 77.7625 },
  { name: "Jabalpur", state: "Madhya Pradesh", lat: 23.1815, lng: 79.9864 },
  { name: "Gwalior", state: "Madhya Pradesh", lat: 26.2183, lng: 78.1828 },
  { name: "Ratlam", state: "Madhya Pradesh", lat: 23.3315, lng: 75.0367 },
  { name: "Sagar", state: "Madhya Pradesh", lat: 23.8388, lng: 78.7378 },
  { name: "Rewa", state: "Madhya Pradesh", lat: 24.5362, lng: 81.3037 },
  { name: "Satna", state: "Madhya Pradesh", lat: 24.6005, lng: 80.8322 },
  { name: "Khandwa", state: "Madhya Pradesh", lat: 21.8314, lng: 76.3498 },
  { name: "Khargone", state: "Madhya Pradesh", lat: 21.8235, lng: 75.6102 },
  { name: "Pune", state: "Maharashtra", lat: 18.5204, lng: 73.8567 },
  { name: "Mumbai", state: "Maharashtra", lat: 19.076, lng: 72.8777 },
  { name: "Nagpur", state: "Maharashtra", lat: 21.1458, lng: 79.0882 },
  { name: "Jaipur", state: "Rajasthan", lat: 26.9124, lng: 75.7873 },
  { name: "Kota", state: "Rajasthan", lat: 25.2138, lng: 75.8648 },
  { name: "Ahmedabad", state: "Gujarat", lat: 23.0225, lng: 72.5714 },
  { name: "Delhi", state: "Delhi NCR", lat: 28.6139, lng: 77.209 },
];

export function findCityByName(query: string): GeoLocationOption | undefined {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return undefined;
  return (
    INDIA_CITIES.find((c) => c.name.toLowerCase() === normalized) ??
    INDIA_CITIES.find((c) => c.name.toLowerCase().includes(normalized))
  );
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.asin(Math.min(1, Math.sqrt(a))) * 10) / 10;
}

/**
 * Resolves a location string via configured Maps provider (Mappls/Google/OSM Nominatim)
 * with instant fallback to the curated Indian city dataset.
 */
export async function searchLocations(query: string): Promise<GeoLocationOption[]> {
  const q = query.trim();
  if (q.length < 2) return INDIA_CITIES.slice(0, 6);

  const localMatches = INDIA_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q.toLowerCase()) ||
      c.state.toLowerCase().includes(q.toLowerCase()),
  );

  if (localMatches.length >= 3) {
    return localMatches.slice(0, 6);
  }

  const provider = (import.meta.env.VITE_MAPS_PROVIDER as string | undefined) ?? "osm";

  try {
    if (provider === "google" && import.meta.env.VITE_GOOGLE_MAPS_API_KEY) {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        `${q}, India`,
      )}&key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        const remote = (json.results ?? []).slice(0, 4).map((r: any) => ({
          name: r.formatted_address.split(",")[0],
          state: r.formatted_address,
          lat: r.geometry.location.lat,
          lng: r.geometry.location.lng,
        }));
        return [...localMatches, ...remote].slice(0, 6);
      }
    }

    // OpenStreetMap Nominatim (no key required)
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=4&q=${encodeURIComponent(q)}`,
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<{ display_name: string; lat: string; lon: string }>;
      const remote = rows.map((r) => ({
        name: r.display_name.split(",")[0].trim(),
        state: r.display_name.split(",").slice(1, 3).join(",").trim() || "India",
        lat: Number(r.lat),
        lng: Number(r.lon),
      }));
      const seen = new Set(localMatches.map((m) => m.name.toLowerCase()));
      return [...localMatches, ...remote.filter((r) => !seen.has(r.name.toLowerCase()))].slice(0, 6);
    }
  } catch {
    // Graceful fallback to local matches
  }

  return localMatches;
}

export function buildExternalDirectionsUrl(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
): string {
  const provider = (import.meta.env.VITE_MAPS_PROVIDER as string | undefined) ?? "osm";
  if (provider === "mappls") {
    return `https://maps.mappls.com/direction?origin=${originLat},${originLng}&destination=${destLat},${destLng}`;
  }
  return `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}`;
}
