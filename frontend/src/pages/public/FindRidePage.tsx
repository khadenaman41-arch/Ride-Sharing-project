import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Bike,
  Calendar,
  Car,
  MapPin,
  Search,
  Shield,
  Star,
} from "lucide-react";
import { searchMatchingRides } from "../../services/api";
import { LocationInput } from "../../components/maps/LocationInput";
import { CardSkeleton, EmptyState, ErrorState } from "../../components/shared/StatusUI";
import { cn, formatDateOnly, formatINR, formatTimeOnly, getErrorMessage } from "../../lib/utils";
import type { RideType, VehicleType } from "../../types/domain";

type FilterChip = "all" | "car" | "bike" | "women_friendly";

export function FindRidePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [originQuery, setOriginQuery] = useState(searchParams.get("from") ?? "");
  const [destQuery, setDestQuery] = useState(searchParams.get("to") ?? "");
  const [travelDate, setTravelDate] = useState(searchParams.get("date") ?? "");
  const [seatsNeeded] = useState(Number(searchParams.get("seats") ?? 1));
  const [showEditor, setShowEditor] = useState(false);

  const initialChip: FilterChip =
    searchParams.get("rideType") === "women_friendly"
      ? "women_friendly"
      : searchParams.get("vehicle") === "car"
      ? "car"
      : searchParams.get("vehicle") === "bike"
      ? "bike"
      : "all";

  const [activeChip, setActiveChip] = useState<FilterChip>(initialChip);

  const vehicleType: VehicleType | "" =
    activeChip === "car" ? "car" : activeChip === "bike" ? "bike" : "";
  const rideType: RideType | "" =
    activeChip === "women_friendly" ? "women_friendly" : "";

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["search-rides", originQuery, destQuery, travelDate, seatsNeeded, vehicleType, rideType],
    queryFn: () =>
      searchMatchingRides({
        originQuery: originQuery.trim() || undefined,
        destQuery: destQuery.trim() || undefined,
        travelDate: travelDate || undefined,
        seatsNeeded,
        vehicleType,
        rideType,
        limit: 30,
        offset: 0,
      }),
  });

  const handleApplySearch = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (originQuery.trim()) next.set("from", originQuery.trim());
    if (destQuery.trim()) next.set("to", destQuery.trim());
    if (travelDate) next.set("date", travelDate);
    if (vehicleType) next.set("vehicle", vehicleType);
    if (rideType) next.set("rideType", rideType);
    setSearchParams(next);
    setShowEditor(false);
  };

  const routeTitle =
    originQuery && destQuery
      ? `${originQuery} → ${destQuery}`
      : originQuery
      ? `From ${originQuery}`
      : destQuery
      ? `To ${destQuery}`
      : "All available routes";

  const chips: Array<{ id: FilterChip; label: string; icon?: typeof Shield }> = [
    { id: "all", label: "All" },
    { id: "car", label: "Cars" },
    { id: "bike", label: "Bikes" },
    { id: "women_friendly", label: "With Women", icon: Shield },
  ];

  return (
    <div className="space-y-4 px-4 py-4">
      {/* Compact Sticky Search Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowEditor((s) => !s)}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
              <MapPin className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate">{routeTitle}</span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              <span>{travelDate ? travelDate : "Any date · Tap to filter"}</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowEditor((s) => !s)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-navy-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-navy-800 dark:bg-navy-500"
          >
            <Search className="h-3.5 w-3.5" /> Search
          </button>
        </div>

        {showEditor && (
          <form
            onSubmit={handleApplySearch}
            className="mt-3.5 space-y-3 border-t border-slate-100 pt-3.5 dark:border-slate-800"
          >
            <LocationInput
              label="From"
              value={originQuery}
              placeholder="Indore"
              onTextChange={setOriginQuery}
              onSelect={(loc) => setOriginQuery(loc.name)}
            />
            <LocationInput
              label="To"
              value={destQuery}
              placeholder="Betul"
              onTextChange={setDestQuery}
              onSelect={(loc) => setDestQuery(loc.name)}
            />
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Date
              </label>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="input-field mt-1"
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary flex-1 py-2 text-xs">
                Apply Filters
              </button>
              <button
                type="button"
                onClick={() => {
                  setOriginQuery("");
                  setDestQuery("");
                  setTravelDate("");
                  setActiveChip("all");
                  setSearchParams(new URLSearchParams());
                  setShowEditor(false);
                }}
                className="btn-outline py-2 text-xs"
              >
                Clear
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Horizontal Filter Pill Chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 whitespace-nowrap">
        {chips.map((chip) => {
          const active = activeChip === chip.id;
          const Icon = chip.icon;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setActiveChip(chip.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition",
                active
                  ? "bg-navy-700 text-white shadow-sm dark:bg-navy-500"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
              )}
            >
              {Icon && <Icon className={cn("h-3.5 w-3.5", active ? "text-white" : "text-emerald-600 dark:text-emerald-400")} />}
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Ride Cards List */}
      {isLoading ? (
        <CardSkeleton count={3} />
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching rides found"
          description="Try switching filter chips or clearing your route/date."
          action={
            <button
              type="button"
              onClick={() => {
                setOriginQuery("");
                setDestQuery("");
                setTravelDate("");
                setActiveChip("all");
                setSearchParams(new URLSearchParams());
              }}
              className="btn-outline"
            >
              Show All Rides
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {data.map((ride) => {
            const isFree = ride.payment_mode === "no_payment" || Number(ride.price_per_seat) === 0;
            const isWomen = ride.ride_type === "women_friendly";
            const isBike = ride.vehicle_type === "bike";

            const badgeClass = isWomen
              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
              : isBike
              ? "bg-accent-100 text-accent-600 dark:bg-orange-950/60 dark:text-orange-300"
              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";

            const badgeLabel = isWomen
              ? "Women Friendly"
              : isBike
              ? "Bike Ride"
              : "Regular Ride";

            return (
              <div
                key={ride.ride_id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start gap-3">
                  {/* Driver Avatar */}
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-navy-100 text-sm font-bold text-navy-700 dark:bg-navy-900 dark:text-navy-200">
                    {ride.provider_avatar ? (
                      <img
                        src={ride.provider_avatar}
                        alt={ride.provider_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      ride.provider_name
                        .split(" ")
                        .map((p) => p[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()
                    )}
                  </div>

                  {/* Driver Info & Seats Pill */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-[15px] font-bold text-slate-900 dark:text-slate-100">
                            {ride.provider_name}
                          </span>
                          {ride.provider_verified && (
                            <BadgeCheck className="h-4 w-4 shrink-0 fill-emerald-600 text-white" />
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {Number(ride.provider_rating || 0).toFixed(1)}
                          </span>
                          <span>({ride.provider_completed_rides} rides)</span>
                        </div>
                      </div>

                      <span className="shrink-0 rounded-full bg-navy-50 px-2.5 py-1 text-[11px] font-semibold text-navy-700 dark:bg-navy-900 dark:text-navy-200">
                        {ride.available_seats} {ride.available_seats === 1 ? "Seat" : "Seats"} Left
                      </span>
                    </div>

                    {/* Vehicle, Date & Route */}
                    <div className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <div className="flex items-center gap-1.5">
                        {isBike ? (
                          <Bike className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        ) : (
                          <Car className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        )}
                        <span className="truncate font-medium">
                          {ride.vehicle_manufacturer} {ride.vehicle_model}
                          {ride.vehicle_registration_number ? (
                            <span className="font-mono"> • {ride.vehicle_registration_number}</span>
                          ) : null}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        <span>
                          {formatDateOnly(ride.departure_at)}, {formatTimeOnly(ride.departure_at)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="truncate font-medium">
                          {ride.origin_name} → {ride.destination_name}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Ride Type Badge + Optional Fare + Request to Join CTA */}
                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn("rounded-full px-3 py-1 text-[11px] font-semibold", badgeClass)}>
                      {badgeLabel}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                        isFree
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
                      )}
                    >
                      {isFree ? "Free" : formatINR(ride.price_per_seat)}
                    </span>
                  </div>

                  <Link
                    to={`/rides/${ride.ride_id}`}
                    className="shrink-0 rounded-xl bg-navy-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    Request to Join
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
