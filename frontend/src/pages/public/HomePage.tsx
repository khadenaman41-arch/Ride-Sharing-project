import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpDown,
  Bike,
  Calendar,
  Car,
  Clock,
  MapPin,
  Search,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import { findCityByName, type GeoLocationOption } from "../../lib/maps";
import { LocationInput } from "../../components/maps/LocationInput";
import { getMyVehicles, publishRideWithStops } from "../../services/api";
import { getErrorMessage } from "../../lib/utils";
import type { PaymentMode, RideType, VehicleType } from "../../types/domain";

function getDefaultDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function HomePage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { toast } = useToast();

  const [mode, setMode] = useState<"offer" | "find">("offer");
  const [from, setFrom] = useState("Indore");
  const [to, setTo] = useState("Betul");
  const [fromGeo, setFromGeo] = useState<GeoLocationOption | null>(
    findCityByName("Indore") ?? { name: "Indore", state: "Madhya Pradesh", lat: 22.7196, lng: 75.8577 },
  );
  const [toGeo, setToGeo] = useState<GeoLocationOption | null>(
    findCityByName("Betul") ?? { name: "Betul", state: "Madhya Pradesh", lat: 21.9008, lng: 77.9006 },
  );
  const [date, setDate] = useState(getDefaultDate());
  const [hour12, setHour12] = useState("09");
  const [minute, setMinute] = useState("00");
  const [meridiem, setMeridiem] = useState<"AM" | "PM">("AM");
  const [seats, setSeats] = useState(2);

  const getTime24 = () => {
    const h = Number(hour12);
    const h24 =
      meridiem === "AM" ? (h === 12 ? 0 : h) : h === 12 ? 12 : h + 12;
    return `${String(h24).padStart(2, "0")}:${minute}`;
  };
  const [vehicleType, setVehicleType] = useState<VehicleType>("car");
  const [rideType, setRideType] = useState<RideType>("regular");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("no_payment");
  const [pricePerSeat, setPricePerSeat] = useState("100");
  const [note, setNote] = useState("");
  const [posting, setPosting] = useState(false);

  const { data: myVehicles = [] } = useQuery({
    queryKey: ["my-vehicles", user?.id],
    queryFn: () => getMyVehicles(user!.id),
    enabled: Boolean(user?.id) && mode === "offer",
  });

  const verifiedVehicles = myVehicles.filter(
    (v) => v.verification_status === "verified" && v.is_active,
  );
  const matchingVehicle = verifiedVehicles.find((v) => v.vehicle_type === vehicleType);

  useEffect(() => {
    if (vehicleType === "bike" && seats > 1) {
      setSeats(1);
    }
  }, [vehicleType, seats]);

  const handleSwap = () => {
    const prevFrom = from;
    const prevFromGeo = fromGeo;
    setFrom(to);
    setFromGeo(toGeo);
    setTo(prevFrom);
    setToGeo(prevFromGeo);
  };

  const handleFindSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (from.trim()) qs.set("from", from.trim());
    if (to.trim()) qs.set("to", to.trim());
    if (date) qs.set("date", date);
    if (vehicleType) qs.set("vehicle", vehicleType);
    if (rideType === "women_friendly") qs.set("rideType", "women_friendly");
    qs.set("seats", String(seats));
    navigate(`/rides?${qs.toString()}`);
  };

  const handlePostRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({ variant: "info", title: "Please log in to post a ride" });
      navigate("/login", { state: { from: "/" } });
      return;
    }

    if (profile?.verification_status !== "verified" || !matchingVehicle) {
      toast({
        variant: "info",
        title: "Verification required",
        description:
          profile?.verification_status !== "verified"
            ? "Main Admin approval is pending for your profile."
            : `Please add & get a ${vehicleType} verified in My Vehicles first.`,
      });
      navigate("/dashboard/vehicles");
      return;
    }

    const originLoc = fromGeo ?? findCityByName(from);
    const destLoc = toGeo ?? findCityByName(to);
    if (!originLoc || !destLoc) {
      toast({
        variant: "error",
        title: "Select valid locations",
        description: "Pick both From and To locations from the suggestions list.",
      });
      return;
    }

    const departureDate = new Date(`${date}T${getTime24()}:00`);
    if (Number.isNaN(departureDate.getTime()) || departureDate.getTime() <= Date.now()) {
      toast({ variant: "error", title: "Choose a future date and time" });
      return;
    }

    const fare = paymentMode === "no_payment" ? 0 : Math.max(0, Number(pricePerSeat) || 0);
    if (paymentMode === "expense_share" && fare < 10) {
      toast({ variant: "error", title: "Minimum ₹10 for Expense Share, or switch to Free Ride" });
      return;
    }

    setPosting(true);
    try {
      await publishRideWithStops({
        vehicle_id: matchingVehicle.id,
        origin_name: originLoc.name,
        origin_lat: originLoc.lat,
        origin_lng: originLoc.lng,
        destination_name: destLoc.name,
        destination_lat: destLoc.lat,
        destination_lng: destLoc.lng,
        pickup_location: originLoc.name,
        departure_at: departureDate.toISOString(),
        total_seats: vehicleType === "bike" ? 1 : seats,
        price_per_seat: fare,
        payment_mode: paymentMode,
        ride_type: rideType,
        luggage_policy: vehicleType === "bike" ? "Small backpack only" : "Small bag allowed",
        instructions: note.trim() || undefined,
        helmet_provided: vehicleType === "bike",
        status: "active",
        stops: [],
      });
      toast({ variant: "success", title: "Ride posted successfully!" });
      navigate("/dashboard/history?tab=offered");
    } catch (err) {
      toast({ variant: "error", title: "Could not post ride", description: getErrorMessage(err) });
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="space-y-4 px-4 py-4">
      {/* Compact Hero Banner matching SafarSaathi palette */}
      <div className="relative overflow-hidden rounded-2xl bg-navy-50 shadow-sm dark:bg-slate-800">
        <img
          src="/hero-banner.jpg"
          alt=""
          className="h-36 w-full object-cover object-right sm:h-40"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#F0F4F8]/95 via-[#F0F4F8]/75 to-transparent dark:from-navy-900/95 dark:via-navy-900/70" />
        <div className="absolute inset-y-0 left-0 flex flex-col justify-center px-5 pr-28">
          <h1 className="text-[22px] font-extrabold leading-tight tracking-tight text-navy-800 dark:text-white">
            Travel Together,
            <br />
            <span className="text-emerald-700 dark:text-emerald-400">Travel Safer</span>
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            Find or offer rides on your route
          </p>
        </div>
      </div>

      {/* Mode Switcher Segmented Pill */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setMode("offer")}
          className={
            mode === "offer"
              ? "flex items-center justify-center gap-2 rounded-xl bg-navy-700 py-2.5 text-sm font-semibold text-white shadow-sm transition dark:bg-navy-500"
              : "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }
        >
          <Car className="h-4 w-4" /> Offer Ride
        </button>
        <button
          type="button"
          onClick={() => setMode("find")}
          className={
            mode === "find"
              ? "flex items-center justify-center gap-2 rounded-xl bg-navy-700 py-2.5 text-sm font-semibold text-white shadow-sm transition dark:bg-navy-500"
              : "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }
        >
          <Search className="h-4 w-4" /> Find Ride
        </button>
      </div>

      {/* Form Card */}
      <form
        onSubmit={mode === "offer" ? handlePostRide : handleFindSubmit}
        className="space-y-3"
      >
        {/* Unified From / To Card with Swap Button */}
        <div className="relative rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="pr-11">
            <LocationInput
              label="From"
              value={from}
              placeholder="Indore, Madhya Pradesh"
              onTextChange={(t) => {
                setFrom(t);
                setFromGeo(null);
              }}
              onSelect={(loc) => {
                setFrom(loc.name);
                setFromGeo(loc);
              }}
            />
            <div className="my-3 border-t border-slate-100 dark:border-slate-800" />
            <LocationInput
              label="To"
              value={to}
              placeholder="Betul, Madhya Pradesh"
              onTextChange={(t) => {
                setTo(t);
                setToGeo(null);
              }}
              onSelect={(loc) => {
                setTo(loc.name);
                setToGeo(loc);
              }}
            />
          </div>

          <button
            type="button"
            onClick={handleSwap}
            aria-label="Swap origin and destination"
            className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-navy-50 text-navy-700 shadow-sm transition hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400"
          >
            <ArrowUpDown className="h-4 w-4" />
          </button>
        </div>

        {/* Date & Time 2-Column Row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <Calendar className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full bg-transparent text-sm font-semibold text-slate-900 outline-none dark:text-slate-100"
            />
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Time (AM / PM)
            </label>
            <div className="mt-1 flex items-center gap-1">
              <select
                aria-label="Hour"
                value={hour12}
                onChange={(e) => setHour12(e.target.value)}
                className="min-w-0 bg-transparent text-sm font-semibold text-slate-900 outline-none dark:text-slate-100"
              >
                {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")).map((h) => (
                  <option key={h} value={h} className="dark:bg-slate-900">
                    {h}
                  </option>
                ))}
              </select>
              <span className="text-sm font-bold text-slate-400">:</span>
              <select
                aria-label="Minute"
                value={minute}
                onChange={(e) => setMinute(e.target.value)}
                className="min-w-0 bg-transparent text-sm font-semibold text-slate-900 outline-none dark:text-slate-100"
              >
                {["00", "15", "30", "45"].map((m) => (
                  <option key={m} value={m} className="dark:bg-slate-900">
                    {m}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setMeridiem((prev) => (prev === "AM" ? "PM" : "AM"))}
                className="ml-auto rounded-md bg-navy-50 px-1.5 py-0.5 text-[11px] font-bold text-navy-700 hover:bg-navy-100 dark:bg-navy-900 dark:text-emerald-400"
                title="Toggle AM / PM"
              >
                {meridiem}
              </button>
            </div>
          </div>
        </div>

        {/* Available Seats & Vehicle Type 2-Column Row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <Users className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />{" "}
              {mode === "offer" ? "Available Seats" : "Seats Needed"}
            </label>
            <select
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
              disabled={vehicleType === "bike"}
              className="mt-1 w-full bg-transparent text-sm font-semibold text-slate-900 outline-none disabled:opacity-70 dark:text-slate-100"
            >
              {vehicleType === "bike" ? (
                <option value={1}>1</option>
              ) : (
                [1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {vehicleType === "bike" ? (
                <Bike className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Car className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              )}{" "}
              Vehicle Type
            </label>
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value as VehicleType)}
              className="mt-1 w-full bg-transparent text-sm font-semibold text-slate-900 outline-none dark:text-slate-100"
            >
              <option value="car">Car</option>
              <option value="bike">Bike</option>
            </select>
          </div>
        </div>

        {/* Ride Type Radio Selector */}
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-navy-700 dark:text-emerald-400" /> Ride Type
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <label
              className={
                rideType === "regular"
                  ? "flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200"
                  : "flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              }
            >
              <input
                type="radio"
                name="rideType"
                value="regular"
                checked={rideType === "regular"}
                onChange={() => setRideType("regular")}
                className="accent-emerald-600"
              />
              Regular Ride
            </label>

            <label
              className={
                rideType === "women_friendly"
                  ? "flex cursor-pointer items-center gap-2 rounded-xl border border-rose-400 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-500 dark:bg-rose-950/40 dark:text-rose-200"
                  : "flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              }
            >
              <input
                type="radio"
                name="rideType"
                value="women_friendly"
                checked={rideType === "women_friendly"}
                onChange={() => setRideType("women_friendly")}
                className="accent-rose-600"
              />
              <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />
              Women Friendly
            </label>
          </div>
        </div>

        {/* Driver's Optional Fare Choice (Offer Ride mode only) */}
        {mode === "offer" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Fare / Share (Optional)
              </span>
              <div className="flex gap-1.5 rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setPaymentMode("no_payment")}
                  className={
                    paymentMode === "no_payment"
                      ? "rounded-md bg-white px-2.5 py-1 text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-300"
                      : "px-2.5 py-1 text-slate-500 dark:text-slate-400"
                  }
                >
                  Free (₹0)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode("expense_share")}
                  className={
                    paymentMode === "expense_share"
                      ? "rounded-md bg-white px-2.5 py-1 text-navy-700 shadow-sm dark:bg-slate-900 dark:text-navy-200"
                      : "px-2.5 py-1 text-slate-500 dark:text-slate-400"
                  }
                >
                  Expense Share
                </button>
              </div>
            </div>
            {paymentMode === "expense_share" && (
              <div className="mt-2.5 flex items-center gap-2">
                <span className="text-sm font-bold text-slate-500">₹</span>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={pricePerSeat}
                  onChange={(e) => setPricePerSeat(e.target.value)}
                  placeholder="100"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-navy-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <span className="shrink-0 text-xs text-slate-500">per seat</span>
              </div>
            )}
          </div>
        )}

        {/* Additional Note (Optional) */}
        {mode === "offer" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Additional Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Take NH-47 route..."
              className="mt-1.5 w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none dark:text-slate-100"
            />
          </div>
        )}

        {/* Primary CTA */}
        <button
          type="submit"
          disabled={posting}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-navy-700 py-3.5 text-base font-bold text-white shadow-md shadow-navy-700/20 transition hover:bg-navy-800 active:scale-[0.99] disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
        >
          {mode === "offer" ? (
            <>
              <Send className="h-4 w-4" />
              {posting ? "Posting Ride..." : "Post Ride"}
            </>
          ) : (
            <>
              <Search className="h-4 w-4" /> Search Rides
            </>
          )}
        </button>
      </form>

      {/* Subtle shortcut link for full OfferRide stops editor */}
      <div className="flex items-center justify-between px-1 text-[11px] text-slate-500 dark:text-slate-400">
        <Link to="/rides" className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
          Browse all active rides →
        </Link>
        <Link to="/dashboard/offer-ride" className="hover:underline">
          Add intermediate stops
        </Link>
      </div>
    </div>
  );
}
