import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bike,
  Car,
  Clock,
  Filter,
  MapPin,
  Search,
  Star,
  Users,
} from "lucide-react";
import { searchMatchingRides } from "../../services/api";
import { LocationInput } from "../../components/maps/LocationInput";
import { CardSkeleton, EmptyState, ErrorState, VerifiedBadge } from "../../components/shared/StatusUI";
import { formatDateOnly, formatFare, formatTimeOnly, getErrorMessage } from "../../lib/utils";
import type { VehicleType } from "../../types/domain";

const PAGE_SIZE = 10;

export function FindRidePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [originQuery, setOriginQuery] = useState(searchParams.get("from") ?? "");
  const [destQuery, setDestQuery] = useState(searchParams.get("to") ?? "");
  const [originLat, setOriginLat] = useState<number | null>(
    searchParams.get("olat") ? Number(searchParams.get("olat")) : null,
  );
  const [originLng, setOriginLng] = useState<number | null>(
    searchParams.get("olng") ? Number(searchParams.get("olng")) : null,
  );
  const [destLat, setDestLat] = useState<number | null>(
    searchParams.get("dlat") ? Number(searchParams.get("dlat")) : null,
  );
  const [destLng, setDestLng] = useState<number | null>(
    searchParams.get("dlng") ? Number(searchParams.get("dlng")) : null,
  );
  const [travelDate, setTravelDate] = useState(searchParams.get("date") ?? "");
  const [seatsNeeded, setSeatsNeeded] = useState(Number(searchParams.get("seats") ?? 1));
  const [vehicleType, setVehicleType] = useState<VehicleType | "">(
    (searchParams.get("vehicle") as VehicleType | "") ?? "",
  );
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") ?? "");
  const [page, setPage] = useState(0);

  const queryKey = [
    "search-rides",
    originQuery,
    destQuery,
    originLat,
    originLng,
    destLat,
    destLng,
    travelDate,
    seatsNeeded,
    vehicleType,
    maxPrice,
    page,
  ];

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey,
    queryFn: () =>
      searchMatchingRides({
        originQuery,
        destQuery,
        originLat,
        originLng,
        destLat,
        destLng,
        travelDate: travelDate || undefined,
        seatsNeeded,
        vehicleType,
        maxPrice: maxPrice !== "" ? Number(maxPrice) : null,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
  });

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    const next = new URLSearchParams();
    if (originQuery) next.set("from", originQuery);
    if (destQuery) next.set("to", destQuery);
    if (travelDate) next.set("date", travelDate);
    if (vehicleType) next.set("vehicle", vehicleType);
    if (maxPrice !== "") next.set("maxPrice", maxPrice);
    next.set("seats", String(seatsNeeded));
    setSearchParams(next);
  };

  const totalCount = data?.[0]?.total_count ?? 0;
  const totalPages = Math.max(1, Math.ceil(Number(totalCount) / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-[28px] font-medium leading-tight text-slate-900 dark:text-slate-100 sm:text-[34px]">
          Find a ride in Indore
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Match rides across Indore localities, Radha Soami Satsang Ghar (Khandwa Naka), and nearby corridors.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { label: "All to Satsang Ghar (Khandwa Naka)", from: "", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Vijay Nagar to Satsang Ghar", from: "Vijay Nagar, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Rajwada to Satsang Ghar", from: "Rajwada, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Super Corridor to Satsang Ghar", from: "Super Corridor, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Rau to Satsang Ghar", from: "Rau / IIM Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Vijay Nagar to Super Corridor", from: "Vijay Nagar, Indore", to: "Super Corridor, Indore" },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setOriginQuery(preset.from);
                setDestQuery(preset.to);
                setOriginLat(null);
                setOriginLng(null);
                setDestLat(null);
                setDestLng(null);
                setPage(0);
              }}
              className="rounded-[6px] border border-slate-900/10 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Form */}
      <form onSubmit={handleApplyFilters} className="card mb-8 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-6">
        <LocationInput
          label="From"
          value={originQuery}
          placeholder="Vijay Nagar, Indore"
          onTextChange={(t) => {
            setOriginQuery(t);
            setOriginLat(null);
            setOriginLng(null);
          }}
          onSelect={(loc) => {
            setOriginQuery(loc.name);
            setOriginLat(loc.lat);
            setOriginLng(loc.lng);
          }}
        />
        <LocationInput
          label="Destination"
          value={destQuery}
          placeholder="Satsang Ghar, Khandwa Naka"
          onTextChange={(t) => {
            setDestQuery(t);
            setDestLat(null);
            setDestLng(null);
          }}
          onSelect={(loc) => {
            setDestQuery(loc.name);
            setDestLat(loc.lat);
            setDestLng(loc.lng);
          }}
        />
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Date</label>
          <input
            type="date"
            value={travelDate}
            onChange={(e) => setTravelDate(e.target.value)}
            className="input-field mt-1"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Vehicle</label>
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as VehicleType | "")}
            className="input-field mt-1"
          >
            <option value="">Bike &amp; Car</option>
            <option value="car">Car</option>
            <option value="bike">Bike</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Seats</label>
            <input
              type="number"
              min={1}
              max={6}
              value={seatsNeeded}
              onChange={(e) => setSeatsNeeded(Math.max(1, Number(e.target.value)))}
              className="input-field mt-1 tabular"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Max ₹</label>
            <input
              type="number"
              min={0}
              placeholder="0 = Free"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="input-field mt-1 tabular"
            />
          </div>
        </div>
        <div className="flex flex-col justify-end gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={maxPrice === "0"}
              onChange={(e) => {
                setMaxPrice(e.target.checked ? "0" : "");
                setPage(0);
              }}
              className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 dark:border-slate-600"
            />
            Free / No payment only
          </label>
          <button type="submit" className="btn-primary w-full">
            <Filter className="h-4 w-4 stroke-[1.5]" /> Search
          </button>
        </div>
      </form>

      {/* Results */}
      {isLoading ? (
        <CardSkeleton count={4} />
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5 stroke-[1.5]" />}
          title="No matching rides found"
          description="Try broadening your date, increasing your maximum budget, or clearing location filters."
          action={
            <button
              type="button"
              onClick={() => {
                setOriginQuery("");
                setDestQuery("");
                setOriginLat(null);
                setOriginLng(null);
                setDestLat(null);
                setDestLng(null);
                setTravelDate("");
                setVehicleType("");
                setMaxPrice("");
                setPage(0);
              }}
              className="btn-outline"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular">
              Showing <strong className="font-medium text-slate-900 dark:text-slate-100">{data.length}</strong> of{" "}
              <strong className="font-medium text-slate-900 dark:text-slate-100">{totalCount}</strong> available rides
            </span>
            <span>Sorted by route match and departure time</span>
          </div>

          {data.map((ride) => (
            <div
              key={ride.ride_id}
              className="card p-5 transition-colors duration-150 ease-calm hover:border-slate-900/20 dark:hover:border-slate-700"
            >
              <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-slate-100 px-2.5 py-1 font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      {ride.vehicle_type === "bike" ? (
                        <Bike className="h-3.5 w-3.5 stroke-[1.5]" />
                      ) : (
                        <Car className="h-3.5 w-3.5 stroke-[1.5]" />
                      )}
                      {ride.vehicle_manufacturer} {ride.vehicle_model}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular">
                      <Clock className="h-3.5 w-3.5 stroke-[1.5] text-slate-400 dark:text-slate-500" />
                      {formatDateOnly(ride.departure_at)} · {formatTimeOnly(ride.departure_at)}
                    </span>
                    {ride.match_score > 0 && (
                      <span className="font-mono text-emerald-700 tabular dark:text-emerald-400">
                        {Math.round(ride.match_score)}% match
                      </span>
                    )}
                  </div>

                  {/* Route Signature */}
                  <div className="space-y-1 border-l border-slate-300 pl-3.5 dark:border-slate-700">
                    <div className="relative flex items-center gap-2 text-base font-medium text-slate-900 dark:text-slate-100">
                      <span className="absolute -left-[19px] h-2 w-2 rounded-full bg-emerald-600" />
                      <span>{ride.origin_name}</span>
                    </div>
                    <div className="relative flex items-center gap-2 text-base font-medium text-slate-900 dark:text-slate-100">
                      <span className="absolute -left-[19px] h-2 w-2 rounded-full bg-navy-700 dark:bg-navy-400" />
                      <span>{ride.destination_name}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 stroke-[1.5] text-slate-400 dark:text-slate-500" />
                      {ride.pickup_location}
                    </span>
                    <span className="flex items-center gap-1.5 tabular">
                      <Users className="h-3.5 w-3.5 stroke-[1.5] text-slate-400 dark:text-slate-500" />
                      {ride.available_seats} seat{ride.available_seats > 1 ? "s" : ""} left
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {ride.provider_name.charAt(0)}
                    </div>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{ride.provider_name}</span>
                    <VerifiedBadge verified={ride.provider_verified && ride.vehicle_verified} />
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 tabular dark:text-slate-400">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {Number(ride.provider_rating || 0).toFixed(1)} · {ride.provider_completed_rides} rides
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-slate-900/[0.06] pt-4 dark:border-slate-800 md:flex-col md:items-end md:border-t-0 md:pt-0">
                  <div className="text-right">
                    {ride.payment_mode === "no_payment" || Number(ride.price_per_seat) === 0 ? (
                      <>
                        <span className="inline-block rounded-[6px] bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-700/15 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/25">
                          No payment
                        </span>
                        <p className="mt-1 text-lg font-medium text-emerald-700 dark:text-emerald-400">Free ride</p>
                      </>
                    ) : (
                      <>
                        <p className="font-mono text-2xl font-medium text-slate-900 tabular dark:text-slate-100">
                          {formatFare(ride.price_per_seat, ride.payment_mode)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">per passenger</p>
                      </>
                    )}
                  </div>
                  <Link to={`/rides/${ride.ride_id}`} className="btn-primary">
                    View details
                  </Link>
                </div>
              </div>
            </div>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="btn-outline"
              >
                Previous
              </button>
              <span className="font-mono text-xs text-slate-600 tabular dark:text-slate-400">
                Page {page + 1} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-outline"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
