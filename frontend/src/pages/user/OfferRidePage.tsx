import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeftRight,
  Bike,
  CalendarClock,
  Car,
  CheckCircle2,
  HeartHandshake,
  IndianRupee,
  Luggage,
  MapPin,
  Minus,
  Plus,
  Route,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import { offerRideSchema } from "../../schemas";
import { getMyVehicles, publishRideWithStops } from "../../services/api";
import { LocationInput, RoutePreviewCard } from "../../components/maps/LocationInput";
import { haversineDistanceKm } from "../../lib/maps";
import { cn, formatFare, formatINR, getErrorMessage } from "../../lib/utils";

type OfferRideValues = z.infer<typeof offerRideSchema>;

interface IndorePreset {
  label: string;
  origin_name: string;
  origin_lat: number;
  origin_lng: number;
  pickup_location: string;
  destination_name: string;
  destination_lat: number;
  destination_lng: number;
  duration_mins: number;
  payment_mode: "expense_share" | "no_payment";
  suggested_price: number;
  stops: Array<{
    location_name: string;
    lat: number;
    lng: number;
    estimated_arrival_offset_mins: number;
    price_from_origin: number;
  }>;
}

const INDORE_PRESETS: IndorePreset[] = [
  {
    label: "Vijay Nagar → Satsang Ghar (Khandwa Naka)",
    origin_name: "Vijay Nagar, Indore",
    origin_lat: 22.7533,
    origin_lng: 75.8937,
    pickup_location: "C21 Mall Gate, Vijay Nagar, Indore",
    destination_name: "Radha Soami Satsang Ghar, Khandwa Naka, Indore",
    destination_lat: 22.6775,
    destination_lng: 75.8863,
    duration_mins: 30,
    payment_mode: "no_payment",
    suggested_price: 0,
    stops: [
      {
        location_name: "Palasia, Indore",
        lat: 22.7244,
        lng: 75.8839,
        estimated_arrival_offset_mins: 10,
        price_from_origin: 0,
      },
      {
        location_name: "Bhawarkua, Indore",
        lat: 22.6926,
        lng: 75.8676,
        estimated_arrival_offset_mins: 20,
        price_from_origin: 0,
      },
    ],
  },
  {
    label: "Rajwada → Satsang Ghar (Khandwa Naka)",
    origin_name: "Rajwada, Indore",
    origin_lat: 22.7186,
    origin_lng: 75.8554,
    pickup_location: "Rajwada Palace Main Gate, Indore",
    destination_name: "Radha Soami Satsang Ghar, Khandwa Naka, Indore",
    destination_lat: 22.6775,
    destination_lng: 75.8863,
    duration_mins: 22,
    payment_mode: "no_payment",
    suggested_price: 0,
    stops: [
      {
        location_name: "Navlakha, Indore",
        lat: 22.701,
        lng: 75.8768,
        estimated_arrival_offset_mins: 12,
        price_from_origin: 0,
      },
    ],
  },
  {
    label: "Super Corridor → Satsang Ghar (Khandwa Naka)",
    origin_name: "Super Corridor, Indore",
    origin_lat: 22.7712,
    origin_lng: 75.8095,
    pickup_location: "TCS Gate, Super Corridor, Indore",
    destination_name: "Radha Soami Satsang Ghar, Khandwa Naka, Indore",
    destination_lat: 22.6775,
    destination_lng: 75.8863,
    duration_mins: 40,
    payment_mode: "expense_share",
    suggested_price: 50,
    stops: [
      {
        location_name: "Indore Airport",
        lat: 22.7218,
        lng: 75.8011,
        estimated_arrival_offset_mins: 12,
        price_from_origin: 20,
      },
      {
        location_name: "Annapurna Road, Indore",
        lat: 22.6948,
        lng: 75.839,
        estimated_arrival_offset_mins: 22,
        price_from_origin: 35,
      },
    ],
  },
  {
    label: "Rau / IIM → Satsang Ghar (Khandwa Naka)",
    origin_name: "Rau / IIM Indore",
    origin_lat: 22.6345,
    origin_lng: 75.804,
    pickup_location: "Rau Circle, Indore",
    destination_name: "Radha Soami Satsang Ghar, Khandwa Naka, Indore",
    destination_lat: 22.6775,
    destination_lng: 75.8863,
    duration_mins: 25,
    payment_mode: "no_payment",
    suggested_price: 0,
    stops: [
      {
        location_name: "Tejaji Nagar, Indore",
        lat: 22.6584,
        lng: 75.8898,
        estimated_arrival_offset_mins: 15,
        price_from_origin: 0,
      },
    ],
  },
  {
    label: "Vijay Nagar → Super Corridor",
    origin_name: "Vijay Nagar, Indore",
    origin_lat: 22.7533,
    origin_lng: 75.8937,
    pickup_location: "C21 Mall Gate, Vijay Nagar, Indore",
    destination_name: "Super Corridor, Indore",
    destination_lat: 22.7712,
    destination_lng: 75.8095,
    duration_mins: 28,
    payment_mode: "expense_share",
    suggested_price: 50,
    stops: [
      {
        location_name: "MR-10 / Radisson, Indore",
        lat: 22.751,
        lng: 75.9012,
        estimated_arrival_offset_mins: 8,
        price_from_origin: 25,
      },
    ],
  },
  {
    label: "Bhawarkua → Vijay Nagar",
    origin_name: "Bhawarkua, Indore",
    origin_lat: 22.6926,
    origin_lng: 75.8676,
    pickup_location: "Apple Hospital / Bhawarkua Square, Indore",
    destination_name: "Vijay Nagar, Indore",
    destination_lat: 22.7533,
    destination_lng: 75.8937,
    duration_mins: 25,
    payment_mode: "expense_share",
    suggested_price: 60,
    stops: [
      {
        location_name: "Geeta Bhawan, Indore",
        lat: 22.7171,
        lng: 75.8819,
        estimated_arrival_offset_mins: 10,
        price_from_origin: 30,
      },
      {
        location_name: "Palasia, Indore",
        lat: 22.7244,
        lng: 75.8839,
        estimated_arrival_offset_mins: 16,
        price_from_origin: 45,
      },
    ],
  },
  {
    label: "Indore → Ujjain",
    origin_name: "Indore",
    origin_lat: 22.7196,
    origin_lng: 75.8577,
    pickup_location: "Aurobindo Hospital Gate, Ujjain Road, Indore",
    destination_name: "Ujjain",
    destination_lat: 23.1765,
    destination_lng: 75.7885,
    duration_mins: 75,
    payment_mode: "expense_share",
    suggested_price: 140,
    stops: [
      {
        location_name: "Sanwer",
        lat: 22.9718,
        lng: 75.8289,
        estimated_arrival_offset_mins: 35,
        price_from_origin: 80,
      },
    ],
  },
];

const LUGGAGE_OPTIONS = [
  "Small backpack only",
  "Laptop backpack + 1 handbag",
  "1 cabin bag + 1 backpack",
  "1 medium suitcase allowed",
];

const INSTRUCTION_CHIPS = [
  "Punctual departure",
  "UPI / cash expense split",
  "No smoking",
  "Call 10 mins before pickup",
  "AC car",
];

function getDefaultTomorrowDate(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export function OfferRidePage() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const { data: vehicles = [] } = useQuery({
    queryKey: ["my-vehicles", user?.id],
    queryFn: () => getMyVehicles(user!.id),
    enabled: Boolean(user?.id),
  });

  const verifiedVehicles = vehicles.filter((v) => v.verification_status === "verified" && v.is_active);
  const isProfileVerified = profile?.verification_status === "verified";
  const todayStr = new Date().toISOString().slice(0, 10);

  const {
    register,
    control,
    watch,
    setValue,
    replace,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OfferRideValues>({
    resolver: zodResolver(offerRideSchema),
    defaultValues: {
      vehicle_id: "",
      origin_name: "Vijay Nagar, Indore",
      origin_lat: 22.7533,
      origin_lng: 75.8937,
      destination_name: "Super Corridor, Indore",
      destination_lat: 22.7712,
      destination_lng: 75.8095,
      pickup_location: "C21 Mall Gate, Vijay Nagar, Indore",
      departure_date: getDefaultTomorrowDate(),
      departure_time: "09:00",
      estimated_duration_mins: 28,
      total_seats: 1,
      payment_mode: "expense_share",
      price_per_seat: 50,
      luggage_policy: "Small backpack only",
      helmet_provided: true,
      instructions: "",
      stops: [],
    },
  }) as ReturnType<typeof useForm<OfferRideValues>> & { replace?: never };

  const {
    fields,
    append,
    remove,
    replace: replaceStops,
  } = useFieldArray({ control, name: "stops" });
  void replace;

  const values = watch();
  const selectedVehicle = verifiedVehicles.find((v) => v.id === values.vehicle_id);
  const isBike = selectedVehicle?.vehicle_type === "bike";
  const maxSeats = isBike ? 1 : selectedVehicle?.max_passenger_capacity ?? 6;

  const distanceKm = useMemo(
    () =>
      haversineDistanceKm(
        Number(values.origin_lat || 22.7533),
        Number(values.origin_lng || 75.8937),
        Number(values.destination_lat || 22.7712),
        Number(values.destination_lng || 75.8095),
      ),
    [values.origin_lat, values.origin_lng, values.destination_lat, values.destination_lng],
  );

  const recommendedFare = useMemo(() => {
    const ratePerKm = isBike ? 4 : 5;
    return Math.max(30, Math.round((Math.max(4, distanceKm) * ratePerKm) / 10) * 10);
  }, [distanceKm, isBike]);

  const applyPreset = (preset: IndorePreset) => {
    setValue("origin_name", preset.origin_name);
    setValue("origin_lat", preset.origin_lat);
    setValue("origin_lng", preset.origin_lng);
    setValue("destination_name", preset.destination_name);
    setValue("destination_lat", preset.destination_lat);
    setValue("destination_lng", preset.destination_lng);
    setValue("pickup_location", preset.pickup_location);
    setValue("estimated_duration_mins", preset.duration_mins);
    setValue("payment_mode", preset.payment_mode);
    setValue("price_per_seat", preset.suggested_price);
    replaceStops(preset.stops);
  };

  const swapLocations = () => {
    const oName = values.origin_name;
    const oLat = values.origin_lat;
    const oLng = values.origin_lng;
    setValue("origin_name", values.destination_name);
    setValue("origin_lat", values.destination_lat);
    setValue("origin_lng", values.destination_lng);
    setValue("destination_name", oName);
    setValue("destination_lat", oLat);
    setValue("destination_lng", oLng);
  };

  const appendInstructionChip = (chip: string) => {
    const current = (values.instructions ?? "").trim();
    if (current.toLowerCase().includes(chip.toLowerCase())) return;
    setValue("instructions", current ? `${current} · ${chip}` : chip);
  };

  const submitRide = async (formVals: OfferRideValues, status: "draft" | "active") => {
    try {
      const departureDate = new Date(`${formVals.departure_date}T${formVals.departure_time}:00`);
      if (status === "active" && departureDate.getTime() <= Date.now()) {
        toast({
          variant: "error",
          title: "Invalid departure time",
          description: "Please choose a future date and time to publish an active ride.",
        });
        return;
      }

      await publishRideWithStops({
        vehicle_id: formVals.vehicle_id,
        origin_name: formVals.origin_name,
        origin_lat: formVals.origin_lat,
        origin_lng: formVals.origin_lng,
        destination_name: formVals.destination_name,
        destination_lat: formVals.destination_lat,
        destination_lng: formVals.destination_lng,
        pickup_location: formVals.pickup_location,
        departure_at: departureDate.toISOString(),
        total_seats: selectedVehicle?.vehicle_type === "bike" ? 1 : formVals.total_seats,
        price_per_seat: formVals.payment_mode === "no_payment" ? 0 : formVals.price_per_seat,
        payment_mode: formVals.payment_mode,
        luggage_policy: formVals.luggage_policy,
        instructions: formVals.instructions,
        helmet_provided: formVals.helmet_provided,
        estimated_duration_mins: formVals.estimated_duration_mins,
        status,
        stops: formVals.stops.map((s, idx) => ({ ...s, stop_order: idx + 1 })),
      });

      toast({
        variant: "success",
        title: status === "active" ? "Ride published" : "Draft saved",
        description:
          status === "active"
            ? "Passengers in Indore can now discover and request your ride."
            : "Your draft is saved in Published rides.",
      });
      navigate("/dashboard/my-rides");
    } catch (err) {
      toast({ variant: "error", title: "Could not save ride", description: getErrorMessage(err) });
    }
  };

  if (!isProfileVerified || verifiedVehicles.length === 0) {
    return (
      <div className="card p-8 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-3 text-xl font-bold text-navy-800 dark:text-slate-100">Verification Required to Publish Rides</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          For rider safety, only verified members with an admin-verified bike or car can publish journeys on SafarSaathi.
        </p>

        <div className="mx-auto mt-5 max-w-md space-y-2 text-left text-sm">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 dark:bg-slate-800/60">
            <span className="text-slate-700 dark:text-slate-300">1. Profile Verification</span>
            <span className={cn("font-semibold", isProfileVerified ? "text-emerald-700 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
              {isProfileVerified ? "Verified" : profile?.verification_status ?? "Pending"}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 dark:bg-slate-800/60">
            <span className="text-slate-700 dark:text-slate-300">2. Verified Bike or Car</span>
            <span
              className={cn(
                "font-semibold",
                verifiedVehicles.length > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400",
              )}
            >
              {verifiedVehicles.length > 0 ? `${verifiedVehicles.length} Ready` : "Upload RC & Insurance"}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {!isProfileVerified && (
            <Link to="/dashboard/profile" className="btn-outline">
              Complete Profile
            </Link>
          )}
          <Link to="/dashboard/vehicles" className="btn-primary">
            Manage Vehicles & Documents
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium text-slate-900 dark:text-slate-100">Offer a ride</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Publish your Indore city commute or nearby corridor ride and split travel costs fairly.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-700/15 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/25">
          <ShieldCheck className="h-3.5 w-3.5 stroke-[1.5]" /> Verified provider
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Form Column */}
        <form
          onSubmit={handleSubmit((vals) => submitRide(vals, "active"))}
          className="space-y-6 lg:col-span-2"
        >
          {/* 1. Route & Indore Presets */}
          <section className="card p-6">
            <div className="flex items-center gap-2 text-base font-medium text-slate-900 dark:text-slate-100">
              <Route className="h-4 w-4 stroke-[1.5] text-slate-500 dark:text-slate-400" />
              1. Route and pickup details
            </div>

            <div className="mt-3">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Quick Indore route templates
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {INDORE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="rounded-[6px] border border-slate-900/10 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <LocationInput
                label="Starting Point"
                value={values.origin_name}
                placeholder="Vijay Nagar, Indore"
                onTextChange={(t) => setValue("origin_name", t)}
                onSelect={(loc) => {
                  setValue("origin_name", loc.name);
                  setValue("origin_lat", loc.lat);
                  setValue("origin_lng", loc.lng);
                }}
              />
              <button
                type="button"
                onClick={swapLocations}
                className="btn-outline h-10 w-10 p-0 self-end"
                title="Swap starting point and destination"
                aria-label="Swap starting point and destination"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <LocationInput
                label="Destination"
                value={values.destination_name}
                placeholder="Super Corridor, Indore"
                onTextChange={(t) => setValue("destination_name", t)}
                onSelect={(loc) => {
                  setValue("destination_name", loc.name);
                  setValue("destination_lat", loc.lat);
                  setValue("destination_lng", loc.lng);
                }}
              />
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Exact Pickup Landmark
              </label>
              <div className="relative mt-1">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600 dark:text-emerald-400" />
                <input
                  {...register("pickup_location")}
                  className="input-field pl-9"
                  placeholder="e.g., C21 Mall Main Gate, Vijay Nagar, Indore"
                />
              </div>
              {errors.pickup_location && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.pickup_location.message}</p>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  "Radha Soami Satsang Ghar Gate, Khandwa Naka",
                  "C21 Mall Gate, Vijay Nagar",
                  "Bhawarkua Square",
                  "56 Dukan, Palasia",
                  "Radisson Square MR-10",
                  "Indore Junction Platform 1",
                ].map((lm) => (
                  <button
                    key={lm}
                    type="button"
                    onClick={() => setValue("pickup_location", lm)}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    + {lm}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 2. Date & Time */}
          <section className="card p-6">
            <div className="flex items-center gap-2 text-base font-bold text-navy-800 dark:text-slate-100">
              <CalendarClock className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              2. Schedule
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Departure Date</label>
                <input
                  type="date"
                  min={todayStr}
                  {...register("departure_date")}
                  className="input-field mt-1"
                />
                {errors.departure_date && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.departure_date.message}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Departure Time</label>
                <input
                  type="time"
                  {...register("departure_time")}
                  className="input-field mt-1"
                />
                {errors.departure_time && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.departure_time.message}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Est. Duration (mins)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1440}
                  {...register("estimated_duration_mins")}
                  className="input-field mt-1"
                  placeholder="30"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { label: "Morning (09:00 AM)", date: getDefaultTomorrowDate(), time: "09:00" },
                { label: "Afternoon (02:00 PM)", date: getDefaultTomorrowDate(), time: "14:00" },
                { label: "Evening (06:30 PM)", date: getDefaultTomorrowDate(), time: "18:30" },
              ].map((slot) => (
                <button
                  key={slot.label}
                  type="button"
                  onClick={() => {
                    setValue("departure_date", slot.date);
                    setValue("departure_time", slot.time);
                  }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Tomorrow · {slot.label}
                </button>
              ))}
            </div>
          </section>

          {/* 3. Vehicle, Seats & Cost Sharing */}
          <section className="card p-6">
            <div className="flex items-center gap-2 text-base font-bold text-navy-800 dark:text-slate-100">
              <Car className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              3. Vehicle, Seats &amp; Cost Share
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Select Your Verified Vehicle
              </label>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {verifiedVehicles.map((v) => {
                  const selected = values.vehicle_id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setValue("vehicle_id", v.id);
                        setValue(
                          "total_seats",
                          v.vehicle_type === "bike" ? 1 : Math.min(3, v.max_passenger_capacity),
                        );
                        setValue("helmet_provided", v.vehicle_type === "bike");
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border p-3.5 text-left transition",
                        selected
                          ? "border-navy-700 bg-navy-50/70 ring-2 ring-navy-700/20 dark:border-navy-400 dark:bg-navy-900/50 dark:ring-navy-400/25"
                          : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600",
                      )}
                    >
                      <div
                        className={cn(
                          "rounded-xl p-2.5",
                          selected ? "bg-navy-700 text-white dark:bg-navy-500" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                        )}
                      >
                        {v.vehicle_type === "bike" ? (
                          <Bike className="h-5 w-5" />
                        ) : (
                          <Car className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-slate-900 dark:text-slate-100">
                          {v.manufacturer} {v.model}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {v.registration_number} · Max {v.max_passenger_capacity} seat
                          {v.max_passenger_capacity > 1 ? "s" : ""}
                        </p>
                      </div>
                      {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
              {errors.vehicle_id && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.vehicle_id.message}</p>
              )}
            </div>

            <div className="mt-5">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Payment Mode</label>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setValue("payment_mode", "expense_share");
                    if (Number(values.price_per_seat) === 0) {
                      setValue("price_per_seat", recommendedFare);
                    }
                  }}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border p-3.5 text-left transition",
                    values.payment_mode === "expense_share"
                      ? "border-navy-700 bg-navy-50/70 ring-2 ring-navy-700/20 dark:border-navy-400 dark:bg-navy-900/50 dark:ring-navy-400/25"
                      : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600",
                  )}
                >
                  <div className="rounded-xl bg-navy-100 p-2 text-navy-700 dark:bg-navy-900 dark:text-navy-300">
                    <IndianRupee className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Expense Share (Paid)</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Split fuel or toll charges per seat</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setValue("payment_mode", "no_payment");
                    setValue("price_per_seat", 0);
                  }}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border p-3.5 text-left transition",
                    values.payment_mode === "no_payment"
                      ? "border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-500/25 dark:border-emerald-500 dark:bg-emerald-950/50"
                      : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600",
                  )}
                >
                  <div className="rounded-xl bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                    <HeartHandshake className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">No Payment Mode (Free)</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">₹0 · Seva / free community ride</p>
                  </div>
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Available Passenger Seats
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <button
                    type="button"
                    disabled={isBike || values.total_seats <= 1}
                    onClick={() => setValue("total_seats", Math.max(1, Number(values.total_seats) - 1))}
                    className="btn-outline h-10 w-10 p-0"
                    aria-label="Decrease seats"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <div className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2 font-bold text-navy-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100">
                    <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{isBike ? 1 : values.total_seats} seat(s)</span>
                  </div>
                  <button
                    type="button"
                    disabled={isBike || values.total_seats >= maxSeats}
                    onClick={() =>
                      setValue("total_seats", Math.min(maxSeats, Number(values.total_seats) + 1))
                    }
                    className="btn-outline h-10 w-10 p-0"
                    aria-label="Increase seats"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                {isBike && (
                  <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                    Safety rule: Bike rides carry 1 pillion rider.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Price Per Passenger (₹)
                  </label>
                  {values.payment_mode !== "no_payment" && (
                    <button
                      type="button"
                      onClick={() => setValue("price_per_seat", recommendedFare)}
                      className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      Suggested: ₹{recommendedFare}
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <IndianRupee className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  <input
                    type="number"
                    min={values.payment_mode === "no_payment" ? 0 : 10}
                    max={50000}
                    disabled={values.payment_mode === "no_payment"}
                    {...register("price_per_seat")}
                    className="input-field pl-9 font-bold"
                  />
                </div>
                {values.payment_mode === "no_payment" && (
                  <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    No Payment selected — passengers travel completely free (₹0).
                  </p>
                )}
                {errors.price_per_seat && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.price_per_seat.message}</p>
                )}
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Luggage Policy
                </label>
                <div className="relative mt-1">
                  <Luggage className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  <select {...register("luggage_policy")} className="input-field pl-9">
                    {LUGGAGE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-end pb-1">
                <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                  <input
                    type="checkbox"
                    {...register("helmet_provided")}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 dark:border-slate-600"
                  />
                  Extra ISI helmet provided (for bike rides)
                </label>
              </div>
            </div>
          </section>

          {/* 4. Intermediate Stops */}
          <section className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-medium text-slate-900 dark:text-slate-100">
                  4. Intermediate stops (optional)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Passengers searching for stops along your path will match with your ride.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  append({
                    location_name: "Palasia, Indore",
                    lat: 22.7244,
                    lng: 75.8839,
                    estimated_arrival_offset_mins: 15,
                    price_from_origin:
                      values.payment_mode === "no_payment"
                        ? 0
                        : Math.max(20, Math.round(Number(values.price_per_seat || 50) * 0.6)),
                  })
                }
                className="btn-outline py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5 stroke-[1.5]" /> Add stop
              </button>
            </div>

            {fields.length > 0 && (
              <div className="mt-4 space-y-3">
                {fields.map((field, index) => (
                  <div
                    key={field.id}
                    className="grid items-end gap-3 rounded-xl border border-slate-900/[0.08] bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50 sm:grid-cols-[1.5fr_0.8fr_0.8fr_auto]"
                  >
                    <LocationInput
                      label={`Stop ${index + 1}`}
                      value={watch(`stops.${index}.location_name`)}
                      placeholder="Palasia, Indore"
                      onTextChange={(t) => setValue(`stops.${index}.location_name`, t)}
                      onSelect={(loc) => {
                        setValue(`stops.${index}.location_name`, loc.name);
                        setValue(`stops.${index}.lat`, loc.lat);
                        setValue(`stops.${index}.lng`, loc.lng);
                      }}
                    />
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        +Mins
                      </label>
                      <input
                        type="number"
                        min={1}
                        {...register(`stops.${index}.estimated_arrival_offset_mins`)}
                        className="input-field mt-1 tabular"
                        placeholder="15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Fare (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        {...register(`stops.${index}.price_from_origin`)}
                        className="input-field mt-1 tabular"
                        placeholder="35"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="btn-outline h-10 px-3 text-red-600 dark:text-red-400"
                      aria-label={`Remove stop ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4 stroke-[1.5]" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Travel Instructions & Actions */}
          <section className="card p-6">
            <h2 className="text-base font-medium text-slate-900 dark:text-slate-100">5. Travel instructions</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {INSTRUCTION_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => appendInstructionChip(chip)}
                  className="rounded-[6px] border border-slate-900/10 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  + {chip}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              {...register("instructions")}
              className="input-field mt-3"
              placeholder="Share pickup notes, luggage rules, or UPI preference"
            />

            <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-900/[0.06] pt-5 dark:border-slate-800">
              <button type="submit" disabled={isSubmitting} className="btn-primary px-6 py-2.5">
                <Send className="h-4 w-4 stroke-[1.5]" />
                {isSubmitting ? "Publishing ride" : "Publish ride"}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmit((vals) => submitRide(vals, "draft"))}
                className="btn-outline px-5 py-2.5"
              >
                Save as draft
              </button>
            </div>
          </section>
        </form>

        {/* Live Preview Sidebar */}
        <aside className="space-y-4 lg:col-span-1">
          <div className="sticky top-20 space-y-4">
            <div className="card p-5">
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Passenger card preview
              </span>
              <h3 className="mt-2 text-base font-medium text-slate-900 dark:text-slate-100">
                {values.origin_name || "Origin"} to {values.destination_name || "Destination"}
              </h3>
              <p className="mt-1 font-mono text-xs text-slate-500 tabular dark:text-slate-400">
                {values.departure_date || "Date"} · {values.departure_time || "Time"} · ~{distanceKm} km
              </p>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-900/[0.06] bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Per passenger</p>
                  <p className="font-mono text-lg font-medium text-slate-900 tabular dark:text-slate-100">
                    {formatFare(Number(values.price_per_seat || 0), values.payment_mode)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Share potential</p>
                  <p className="font-mono text-sm font-medium text-emerald-700 tabular dark:text-emerald-400">
                    {values.payment_mode === "no_payment"
                      ? "Free seva ride"
                      : formatINR(
                          Number(values.price_per_seat || 0) *
                            (isBike ? 1 : Number(values.total_seats || 1)),
                        )}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Pickup:</strong> {values.pickup_location || "Enter pickup landmark"}
                </p>
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Vehicle:</strong>{" "}
                  {selectedVehicle
                    ? `${selectedVehicle.manufacturer} ${selectedVehicle.model} (${selectedVehicle.vehicle_type.toUpperCase()})`
                    : "Select a vehicle"}
                </p>
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Luggage:</strong> {values.luggage_policy}
                </p>
              </div>
            </div>

            <RoutePreviewCard
              originName={values.origin_name || "Origin"}
              originLat={Number(values.origin_lat || 22.7533)}
              originLng={Number(values.origin_lng || 75.8937)}
              destName={values.destination_name || "Destination"}
              destLat={Number(values.destination_lat || 22.7712)}
              destLng={Number(values.destination_lng || 75.8095)}
              stops={values.stops}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
