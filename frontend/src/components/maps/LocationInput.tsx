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
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">{label}</label>
      <div className="relative mt-1">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-slate-400 dark:text-slate-500" />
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
        <ul className="absolute z-30 mt-1.5 max-h-60 w-full overflow-auto rounded-xl border border-slate-900/10 bg-white p-1 shadow-[0_8px_24px_rgba(15,23,42,0.08)] dark:border-slate-700 dark:bg-slate-900 dark:shadow-[0_12px_28px_rgba(0,0,0,0.45)]">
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
                className="flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-left text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="truncate font-medium text-slate-900 dark:text-slate-100">{opt.name}</span>
                <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{opt.state}</span>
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
        <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
          <Navigation className="h-4 w-4 stroke-[1.5] text-slate-500 dark:text-slate-400" />
          <span>Route corridor</span>
          <span className="font-mono text-xs text-slate-500 tabular dark:text-slate-400">~{distanceKm} km</span>
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-navy-700 hover:underline dark:text-navy-300"
        >
          Open map <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
        </a>
      </div>

      <div className="mt-4 space-y-3 border-l border-slate-300 pl-4 dark:border-slate-700">
        <div className="relative">
          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-600 ring-1 ring-emerald-600/30 dark:border-slate-900" />
          <span className="text-xs text-slate-500 dark:text-slate-400">Origin</span>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{originName}</p>
        </div>
        {stops.map((stop, idx) => (
          <div key={idx} className="relative">
            <span className="absolute -left-[20px] top-1.5 h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500" />
            <span className="font-mono text-xs text-slate-500 tabular dark:text-slate-400">
              Stop {idx + 1}
              {stop.estimated_arrival_offset_mins ? ` · +${stop.estimated_arrival_offset_mins} min` : ""}
            </span>
            <p className="text-sm text-slate-700 dark:text-slate-300">{stop.location_name}</p>
          </div>
        ))}
        <div className="relative">
          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-navy-700 ring-1 ring-navy-700/30 dark:border-slate-900 dark:bg-navy-400" />
          <span className="text-xs text-slate-500 dark:text-slate-400">Destination</span>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{destName}</p>
        </div>
      </div>
    </div>
  );
}
