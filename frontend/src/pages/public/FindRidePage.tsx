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
        maxPrice: maxPrice ? Number(maxPrice) : null,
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
    if (maxPrice) next.set("maxPrice", maxPrice);
    next.set("seats", String(seatsNeeded));
    setSearchParams(next);
  };

  const totalCount = data?.[0]?.total_count ?? 0;
  const totalPages = Math.max(1, Math.ceil(Number(totalCount) / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy-800 sm:text-3xl">Find a Ride in Indore &amp; Nearby</h1>
        <p className="mt-1 text-sm text-slate-600">
          Search intra-city Indore hubs (Vijay Nagar, Bhawarkua, Super Corridor, Palasia, Rau) &amp; nearby corridors.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { label: "All Rides → Satsang Ghar (Khandwa Naka)", from: "", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Vijay Nagar → Satsang Ghar", from: "Vijay Nagar, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Rajwada → Satsang Ghar", from: "Rajwada, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Super Corridor → Satsang Ghar", from: "Super Corridor, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Rau / IIM → Satsang Ghar", from: "Rau / IIM Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore" },
            { label: "Vijay Nagar → Super Corridor", from: "Vijay Nagar, Indore", to: "Super Corridor, Indore" },
            { label: "Bhawarkua → Vijay Nagar", from: "Bhawarkua, Indore", to: "Vijay Nagar, Indore" },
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
              className="rounded-full bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-700 hover:bg-navy-100"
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
          placeholder="Super Corridor, Indore"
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
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Date
          </label>
          <input
            type="date"
            value={travelDate}
            onChange={(e) => setTravelDate(e.target.value)}
            className="input-field mt-1"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Vehicle
          </label>
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as VehicleType | "")}
            className="input-field mt-1"
          >
            <option value="">Bike & Car</option>
            <option value="car">Car</option>
            <option value="bike">Bike</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Seats
            </label>
            <input
              type="number"
              min={1}
              max={6}
              value={seatsNeeded}
              onChange={(e) => setSeatsNeeded(Math.max(1, Number(e.target.value)))}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Max ₹
            </label>
            <input
              type="number"
              min={0}
              placeholder="0 = Free"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="input-field mt-1"
            />
          </div>
        </div>
        <div className="flex flex-col justify-end gap-1.5">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-emerald-700">
            <input
              type="checkbox"
              checked={maxPrice === "0"}
              onChange={(e) => {
                setMaxPrice(e.target.checked ? "0" : "");
                setPage(0);
              }}
              className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600"
            />
            Free / No Payment only
          </label>
          <button type="submit" className="btn-primary w-full">
            <Filter className="h-4 w-4" /> Search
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
          icon={<Search className="h-6 w-6" />}
          title="No matching rides found"
          description="Try broadening your date, increasing your maximum budget, or searching nearby cities."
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
              Clear All Filters
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>
              Showing <strong>{data.length}</strong> of <strong>{totalCount}</strong> available ride(s)
            </span>
            <span className="text-xs text-slate-500">Sorted by route match score & departure time</span>
          </div>

          {data.map((ride) => (
            <div key={ride.ride_id} className="card p-5 transition hover:border-navy-200 hover:shadow-md">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-3 py-1 text-xs font-semibold text-navy-700">
                      {ride.vehicle_type === "bike" ? <Bike className="h-3.5 w-3.5" /> : <Car className="h-3.5 w-3.5" />}
                      {ride.vehicle_type === "bike" ? "Bike" : "Car"} · {ride.vehicle_manufacturer} {ride.vehicle_model}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {formatDateOnly(ride.departure_at)} · {formatTimeOnly(ride.departure_at)}
                    </span>
                    {ride.match_score > 0 && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        {Math.round(ride.match_score)}% match
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-lg font-bold text-navy-800">
                    <span>{ride.origin_name}</span>
                    <span className="text-slate-400">→</span>
                    <span>{ride.destination_name}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      Pickup: {ride.pickup_location}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-navy-600" />
                      {ride.available_seats} seat(s) left
                    </span>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-100 text-xs font-bold text-navy-700">
                      {ride.provider_name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{ride.provider_name}</span>
                        <VerifiedBadge verified={ride.provider_verified && ride.vehicle_verified} />
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-0.5 text-amber-600 font-medium">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {Number(ride.provider_rating || 0).toFixed(1)}
                        </span>
                        <span>· {ride.provider_completed_rides} completed rides</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4 md:flex-col md:items-end md:border-t-0 md:pt-0">
                  <div className="text-right">
                    {ride.payment_mode === "no_payment" || Number(ride.price_per_seat) === 0 ? (
                      <>
                        <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                          No Payment
                        </span>
                        <p className="mt-1 text-xl font-extrabold text-emerald-700">Free Ride</p>
                      </>
                    ) : (
                      <>
                        <p className="text-2xl font-extrabold text-navy-800">
                          {formatFare(ride.price_per_seat, ride.payment_mode)}
                        </p>
                        <p className="text-xs text-slate-500">per passenger</p>
                      </>
                    )}
                  </div>
                  <Link to={`/rides/${ride.ride_id}`} className="btn-primary">
                    View Details
                  </Link>
                </div>
              </div>
            </div>
          ))}

          {/* Pagination */}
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
              <span className="text-sm font-medium text-slate-700">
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
