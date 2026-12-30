export interface GeoLocationOption {
  name: string;
  state: string;
  lat: number;
  lng: number;
}

// Indore-first hubs & localities, with Radha Soami Satsang Ghar (Khandwa Naka) as prime hub
export const INDIA_CITIES: GeoLocationOption[] = [
  // Prime Indore Destination
  {
    name: "Radha Soami Satsang Ghar, Khandwa Naka, Indore",
    state: "Indore · Prime Satsang & Community Hub",
    lat: 22.6775,
    lng: 75.8863,
  },
  { name: "Khandwa Naka, Indore", state: "Indore · Khandwa Road", lat: 22.6788, lng: 75.8842 },

  // Core Indore Localities Covering Every Corner (North, South, East, West, Central)
  { name: "Vijay Nagar, Indore", state: "Indore · North-East IT & Commercial Hub", lat: 22.7533, lng: 75.8937 },
  { name: "Bhawarkua, Indore", state: "Indore · Central-South Student Hub", lat: 22.6926, lng: 75.8676 },
  { name: "Super Corridor, Indore", state: "Indore · North-West TCS / Infosys Park", lat: 22.7712, lng: 75.8095 },
  { name: "Palasia, Indore", state: "Indore · Central Business Area", lat: 22.7244, lng: 75.8839 },
  { name: "Rajwada, Indore", state: "Indore · Old City Center", lat: 22.7186, lng: 75.8554 },
  { name: "Rau / IIM Indore", state: "Indore · South-West AB Road", lat: 22.6345, lng: 75.804 },
  { name: "Indore Junction", state: "Indore · Central Railway Station", lat: 22.7177, lng: 75.8682 },
  { name: "Sarwate Bus Stand, Indore", state: "Indore · Central Bus Terminal", lat: 22.7145, lng: 75.867 },
  { name: "Indore Airport", state: "Indore · West (Aerodrome Road)", lat: 22.7218, lng: 75.8011 },
  { name: "MR-10 / Radisson, Indore", state: "Indore · North Ring Road", lat: 22.751, lng: 75.9012 },
  { name: "Geeta Bhawan, Indore", state: "Indore · AB Road Central", lat: 22.7171, lng: 75.8819 },
  { name: "LIG Square, Indore", state: "Indore · AB Road", lat: 22.7351, lng: 75.8895 },
  { name: "Navlakha, Indore", state: "Indore · Nemawar Road", lat: 22.701, lng: 75.8768 },
  { name: "Khajrana Square, Indore", state: "Indore · East Ring Road", lat: 22.7317, lng: 75.9073 },
  { name: "Nipania / Bombay Hospital, Indore", state: "Indore · East Bypass", lat: 22.7606, lng: 75.9061 },
  { name: "Bicholi Mardana, Indore", state: "Indore · South-East Bypass", lat: 22.6956, lng: 75.9154 },
  { name: "Annapurna Road, Indore", state: "Indore · West Indore", lat: 22.6948, lng: 75.839 },
  { name: "Rajendra Nagar, Indore", state: "Indore · South-West", lat: 22.6776, lng: 75.8364 },
  { name: "Banganga / Mari Mata, Indore", state: "Indore · North-West", lat: 22.7429, lng: 75.8473 },
  { name: "Pardesipura / Patnipura, Indore", state: "Indore · North-Central", lat: 22.7422, lng: 75.8712 },
  { name: "Tejaji Nagar, Indore", state: "Indore · South Khandwa Road Bypass", lat: 22.6584, lng: 75.8898 },
  { name: "IT Park / Bhanwarkuan Ring Road, Indore", state: "Indore · Khandwa Road", lat: 22.6852, lng: 75.8736 },
  { name: "Indore", state: "Madhya Pradesh · City Center", lat: 22.7196, lng: 75.8577 },

  // Indore Metropolitan & Nearby Commute Corridors
  { name: "Pithampur", state: "Indore Metro · Industrial Hub", lat: 22.6079, lng: 75.6911 },
  { name: "Mhow", state: "Indore Metro · Dr. Ambedkar Nagar", lat: 22.5522, lng: 75.7565 },
  { name: "Sanwer", state: "Indore Metro · Ujjain Road", lat: 22.9718, lng: 75.8289 },
  { name: "Dewas", state: "Indore Corridor · 38 km", lat: 22.9676, lng: 76.0534 },
  { name: "Ujjain", state: "Indore Corridor · 55 km", lat: 23.1765, lng: 75.7885 },

  // Wider Madhya Pradesh & Regional Routes
  { name: "Bhopal", state: "Madhya Pradesh", lat: 23.2599, lng: 77.4126 },
  { name: "Sehore", state: "Madhya Pradesh", lat: 23.2032, lng: 77.0844 },
  { name: "Betul", state: "Madhya Pradesh", lat: 21.9008, lng: 77.9006 },
  { name: "Itarsi", state: "Madhya Pradesh", lat: 22.6143, lng: 77.7625 },
  { name: "Ratlam", state: "Madhya Pradesh", lat: 23.3315, lng: 75.0367 },
  { name: "Khandwa", state: "Madhya Pradesh", lat: 21.8314, lng: 76.3498 },
  { name: "Khargone", state: "Madhya Pradesh", lat: 21.8235, lng: 75.6102 },
  { name: "Jabalpur", state: "Madhya Pradesh", lat: 23.1815, lng: 79.9864 },
  { name: "Gwalior", state: "Madhya Pradesh", lat: 26.2183, lng: 78.1828 },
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
 * prioritizing Indore localities & corridors first.
 */
export async function searchLocations(query: string): Promise<GeoLocationOption[]> {
  const q = query.trim();
  if (q.length < 2) return INDIA_CITIES.slice(0, 8);

  const localMatches = INDIA_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q.toLowerCase()) ||
      c.state.toLowerCase().includes(q.toLowerCase()),
  );

  if (localMatches.length >= 4) {
    return localMatches.slice(0, 8);
  }

  const provider = (import.meta.env.VITE_MAPS_PROVIDER as string | undefined) ?? "osm";

  try {
    if (provider === "google" && import.meta.env.VITE_GOOGLE_MAPS_API_KEY) {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        `${q}, Indore, Madhya Pradesh, India`,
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
        return [...localMatches, ...remote].slice(0, 8);
      }
    }

    // OpenStreetMap Nominatim biased towards Indore, Madhya Pradesh
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&viewbox=75.65,22.90,76.05,22.55&limit=4&q=${encodeURIComponent(
        q.toLowerCase().includes("indore") ? q : `${q}, Indore`,
      )}`,
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<{ display_name: string; lat: string; lon: string }>;
      const remote = rows.map((r) => ({
        name: r.display_name.split(",")[0].trim(),
        state: r.display_name.split(",").slice(1, 3).join(",").trim() || "Indore, MP",
        lat: Number(r.lat),
        lng: Number(r.lon),
      }));
      const seen = new Set(localMatches.map((m) => m.name.toLowerCase()));
      return [...localMatches, ...remote.filter((r) => !seen.has(r.name.toLowerCase()))].slice(0, 8);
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
