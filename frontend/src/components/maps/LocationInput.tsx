import { useEffect, useState } from "react";
import { ExternalLink, MapPin, Navigation } from "lucide-react";
import {
  buildExternalDirectionsUrl,
  haversineDistanceKm,
  searchLocations,
  type GeoLocationOption,
} from "../../lib/maps";

export function LocationInput({
  label,
  value,
  placeholder,
  onSelect,
  onTextChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onSelect: (loc: GeoLocationOption) => void;
  onTextChange?: (text: string) => void;
}) {
  const [query, setQuery] = useState(value);
  const [options, setOptions] = useState<GeoLocationOption[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    searchLocations(query).then((res) => {
      if (active) setOptions(res);
    });
    return () => {
      active = false;
    };
  }, [query, open]);

  return (
    <div className="relative">
      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
        {label}
      </label>
      <div className="relative mt-1">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            onTextChange?.(val);
            setOpen(true);
          }}
          className="input-field pl-9"
        />
      </div>
      {open && options.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {options.map((opt) => (
            <li key={`${opt.name}-${opt.lat}-${opt.lng}`}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setQuery(opt.name);
                  onSelect(opt);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between px-3.5 py-2 text-left text-sm hover:bg-slate-50"
              >
                <span className="font-medium text-slate-900">{opt.name}</span>
                <span className="text-xs text-slate-500">{opt.state}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function RoutePreviewCard({
  originName,
  originLat,
  originLng,
  destName,
  destLat,
  destLng,
  stops = [],
}: {
  originName: string;
  originLat: number;
  originLng: number;
  destName: string;
  destLat: number;
  destLng: number;
  stops?: Array<{ location_name: string; estimated_arrival_offset_mins?: number | null }>;
}) {
  const distanceKm = haversineDistanceKm(originLat, originLng, destLat, destLng);
  const directionsUrl = buildExternalDirectionsUrl(originLat, originLng, destLat, destLng);

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-navy-700">
          <Navigation className="h-4 w-4 text-emerald-600" />
          Route Overview (~{distanceKm} km aerial / intercity corridor)
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:underline"
        >
          Open Route Map <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="mt-4 space-y-3 border-l-2 border-emerald-500 pl-4">
        <div>
          <span className="text-xs font-semibold uppercase text-emerald-700">Start</span>
          <p className="text-sm font-semibold text-slate-900">{originName}</p>
        </div>
        {stops.map((stop, idx) => (
          <div key={idx}>
            <span className="text-xs font-medium text-slate-500">
              Stop {idx + 1}
              {stop.estimated_arrival_offset_mins ? ` (+${stop.estimated_arrival_offset_mins} mins)` : ""}
            </span>
            <p className="text-sm font-medium text-slate-800">{stop.location_name}</p>
          </div>
        ))}
        <div>
          <span className="text-xs font-semibold uppercase text-accent-600">Destination</span>
          <p className="text-sm font-semibold text-slate-900">{destName}</p>
        </div>
      </div>
    </div>
  );
}
