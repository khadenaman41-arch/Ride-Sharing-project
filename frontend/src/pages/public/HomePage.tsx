import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bike,
  Car,
  CheckCircle2,
  KeyRound,
  Search,
  ShieldCheck,
} from "lucide-react";
import { LocationInput } from "../../components/maps/LocationInput";
import type { GeoLocationOption } from "../../lib/maps";

const POPULAR_ROUTES = [
  { from: "Vijay Nagar, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore", distance: "9 km", estFare: "No payment" },
  { from: "Rajwada, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore", distance: "6 km", estFare: "No payment" },
  { from: "Super Corridor, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore", distance: "13 km", estFare: "₹40–₹60" },
  { from: "Rau / IIM Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore", distance: "10 km", estFare: "No payment" },
  { from: "Vijay Nagar, Indore", to: "Super Corridor, Indore", distance: "11 km", estFare: "₹40–₹70" },
  { from: "Bhawarkua, Indore", to: "Vijay Nagar, Indore", distance: "8 km", estFare: "₹30–₹60" },
  { from: "Indore", to: "Ujjain", distance: "55 km", estFare: "₹120–₹180" },
  { from: "Indore", to: "Bhopal", distance: "194 km", estFare: "₹350–₹450" },
];

export function HomePage() {
  const navigate = useNavigate();
  const [from, setFrom] = useState("Vijay Nagar, Indore");
  const [to, setTo] = useState("Radha Soami Satsang Ghar, Khandwa Naka, Indore");
  const [fromGeo, setFromGeo] = useState<GeoLocationOption | null>({
    name: "Vijay Nagar, Indore",
    state: "Indore · North-East IT & Commercial Hub",
    lat: 22.7533,
    lng: 75.8937,
  });
  const [toGeo, setToGeo] = useState<GeoLocationOption | null>({
    name: "Radha Soami Satsang Ghar, Khandwa Naka, Indore",
    state: "Indore · Prime Satsang & Community Hub",
    lat: 22.6775,
    lng: 75.8863,
  });
  const [date, setDate] = useState("");
  const [vehicleType, setVehicleType] = useState<"" | "bike" | "car">("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    if (fromGeo) {
      qs.set("olat", String(fromGeo.lat));
      qs.set("olng", String(fromGeo.lng));
    }
    if (toGeo) {
      qs.set("dlat", String(toGeo.lat));
      qs.set("dlng", String(toGeo.lng));
    }
    if (date) qs.set("date", date);
    if (vehicleType) qs.set("vehicle", vehicleType);
    navigate(`/rides?${qs.toString()}`);
  };

  return (
    <div>
      {/* Hero Split */}
      <section className="border-b border-slate-900/[0.08] bg-white dark:border-slate-800 dark:bg-slate-900/70">
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left: Headline & Search */}
            <div className="lg:col-span-7">
              <h1 className="text-[36px] font-medium leading-[1.08] tracking-[-0.025em] text-slate-900 dark:text-slate-100 sm:text-[52px]">
                Share daily bike and car rides across Indore
              </h1>
              <p className="mt-4 max-w-[36rem] text-[17px] leading-[1.6] text-slate-600 dark:text-slate-400">
                Travel between Vijay Nagar, Bhawarkua, Super Corridor, Rajwada, and Radha Soami
                Satsang Ghar at Khandwa Naka with verified local riders—split fuel costs or offer a
                free seva ride.
              </p>

              {/* Inline Search Panel */}
              <form
                onSubmit={handleSearch}
                className="mt-8 grid gap-3 rounded-2xl border border-slate-900/[0.08] bg-[#F6F7F9] p-4 dark:border-slate-700/80 dark:bg-slate-800/60 sm:grid-cols-2"
              >
                <LocationInput
                  label="Leaving from"
                  value={from}
                  placeholder="Vijay Nagar, Indore"
                  onTextChange={(t) => {
                    setFrom(t);
                    setFromGeo(null);
                  }}
                  onSelect={(loc) => {
                    setFrom(loc.name);
                    setFromGeo(loc);
                  }}
                />
                <LocationInput
                  label="Going to"
                  value={to}
                  placeholder="Radha Soami Satsang Ghar, Khandwa Naka, Indore"
                  onTextChange={(t) => {
                    setTo(t);
                    setToGeo(null);
                  }}
                  onSelect={(loc) => {
                    setTo(loc.name);
                    setToGeo(loc);
                  }}
                />
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Travel date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="input-field mt-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Vehicle</label>
                    <select
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value as "" | "bike" | "car")}
                      className="input-field mt-1"
                    >
                      <option value="">All</option>
                      <option value="car">Car</option>
                      <option value="bike">Bike</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button type="submit" className="btn-primary h-[42px] w-full">
                      <Search className="h-4 w-4 stroke-[1.5]" /> Find rides
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Right: Live Product Moment Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-900/[0.08] bg-[#F6F7F9] p-5 dark:border-slate-700/80 dark:bg-slate-800/60">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-200">Indore live departures</span>
                  <span className="font-mono tabular">OTP verified pickup</span>
                </div>

                <div className="mt-4 space-y-3">
                  {/* Sample Card 1: No Payment Satsang Ride */}
                  <div className="card p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                        <Car className="h-4 w-4 stroke-[1.5]" /> Maruti Baleno · 3 seats open
                      </span>
                      <span className="rounded-[6px] bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                        No payment
                      </span>
                    </div>
                    <div className="mt-3 space-y-2 border-l border-slate-300 pl-3.5 dark:border-slate-700">
                      <div className="relative">
                        <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-emerald-600" />
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Vijay Nagar, Indore</p>
                      </div>
                      <div className="relative">
                        <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-navy-700 dark:bg-navy-400" />
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          Radha Soami Satsang Ghar, Khandwa Naka
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-900/[0.06] pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <span>Via Palasia · Bhawarkua</span>
                      <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400">Free ride</span>
                    </div>
                  </div>

                  {/* Sample Card 2: Intra-city Expense Share */}
                  <div className="card p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                        <Bike className="h-4 w-4 stroke-[1.5]" /> Classic 350 · 1 pillion seat
                      </span>
                      <span className="font-mono text-sm font-medium text-slate-900 tabular dark:text-slate-100">₹50</span>
                    </div>
                    <div className="mt-3 space-y-2 border-l border-slate-300 pl-3.5 dark:border-slate-700">
                      <div className="relative">
                        <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-emerald-600" />
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Vijay Nagar, Indore</p>
                      </div>
                      <div className="relative">
                        <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-navy-700 dark:bg-navy-400" />
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Super Corridor (TCS / Infosys)</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-900/[0.06] pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <span>Extra ISI helmet included</span>
                      <span className="inline-flex items-center gap-1 font-mono text-slate-600 dark:text-slate-300">
                        <ShieldCheck className="h-3.5 w-3.5 stroke-[1.5] text-emerald-700 dark:text-emerald-400" /> Verified
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Prime Destination: Khandwa Naka Satsang Ghar */}
      <section className="mx-auto max-w-[1440px] px-4 pt-12 sm:px-6 lg:px-8">
        <div className="card flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Prime Indore destination · Khandwa Naka</p>
            <h2 className="mt-1.5 text-xl font-medium text-slate-900 dark:text-slate-100 sm:text-2xl">
              Radha Soami Satsang Ghar, Khandwa Naka, Indore
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Direct connections from every corner of Indore—Vijay Nagar, Super Corridor, Rajwada,
              Rau, Khajrana, and Annapurna—with dedicated No Payment free ride options.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/rides?${new URLSearchParams({
                    to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore",
                  }).toString()}`,
                )
              }
              className="btn-secondary"
            >
              Find rides to Satsang Ghar
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/rides?${new URLSearchParams({
                    to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore",
                    maxPrice: "0",
                  }).toString()}`,
                )
              }
              className="btn-outline"
            >
              No payment rides
            </button>
          </div>
        </div>
      </section>

      {/* Popular Indore Routes */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-medium text-slate-900 dark:text-slate-100">Popular Indore and nearby routes</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Tap a route to check matching departures and intermediate stops
            </p>
          </div>
          <Link to="/rides" className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:underline dark:text-navy-300">
            Explore all rides <ArrowRight className="h-4 w-4 stroke-[1.5]" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR_ROUTES.map((route) => (
            <button
              key={`${route.from}-${route.to}`}
              type="button"
              onClick={() =>
                navigate(`/rides?${new URLSearchParams({ from: route.from, to: route.to }).toString()}`)
              }
              className="card group p-5 text-left transition-colors duration-150 ease-calm hover:border-slate-900/20 hover:bg-slate-50/60 dark:hover:border-slate-700 dark:hover:bg-slate-800/70"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-slate-500 tabular dark:text-slate-400">{route.distance}</span>
                <span className="font-mono font-medium text-emerald-700 tabular dark:text-emerald-400">{route.estFare}</span>
              </div>
              <div className="mt-3 space-y-1.5 border-l border-slate-300 pl-3 dark:border-slate-700">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{route.from}</p>
                <p className="truncate text-sm text-slate-600 dark:text-slate-400">{route.to}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Capabilities */}
      <section className="border-y border-slate-900/[0.08] bg-white py-12 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="space-y-2">
              <Bike className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-400" />
              <h3 className="text-base font-medium text-slate-900 dark:text-slate-100">Bikepooling</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Single pillion rides capped at one passenger per trip, with extra helmet indicators.
              </p>
            </div>
            <div className="space-y-2">
              <Car className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-400" />
              <h3 className="text-base font-medium text-slate-900 dark:text-slate-100">Carpooling and stop matching</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Publish intermediate Indore stops so passengers along your exact corridor can join.
              </p>
            </div>
            <div className="space-y-2">
              <KeyRound className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-400" />
              <h3 className="text-base font-medium text-slate-900 dark:text-slate-100">Verified documents and pickup OTP</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                RC and insurance checks, atomic seat allocation, and 4-digit OTP boarding verification.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="card flex flex-col items-start justify-between gap-6 p-8 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-medium text-slate-900 dark:text-slate-100">Travelling across Indore today</h2>
            <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-400">
              Publish your route in under a minute, choose paid expense sharing or No Payment seva
              mode, and approve every passenger request yourself.
            </p>
            <div className="mt-4 flex flex-wrap gap-5 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 stroke-[1.5] text-emerald-700 dark:text-emerald-400" /> Approve every request
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 stroke-[1.5] text-emerald-700 dark:text-emerald-400" /> Zero double-booking
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Link to="/how-it-works" className="btn-outline">
              How it works
            </Link>
            <Link to="/dashboard/offer-ride" className="btn-primary">
              Offer a ride
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
