import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bike,
  Car,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { LocationInput } from "../../components/maps/LocationInput";
import type { GeoLocationOption } from "../../lib/maps";

const POPULAR_ROUTES = [
  { from: "Vijay Nagar, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore", distance: "9 km", estFare: "Free / No Payment" },
  { from: "Rajwada, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore", distance: "6 km", estFare: "Free / No Payment" },
  { from: "Super Corridor, Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore", distance: "13 km", estFare: "₹40 – ₹60" },
  { from: "Rau / IIM Indore", to: "Radha Soami Satsang Ghar, Khandwa Naka, Indore", distance: "10 km", estFare: "Free / No Payment" },
  { from: "Vijay Nagar, Indore", to: "Super Corridor, Indore", distance: "11 km", estFare: "₹40 – ₹70" },
  { from: "Bhawarkua, Indore", to: "Vijay Nagar, Indore", distance: "8 km", estFare: "₹30 – ₹60" },
  { from: "Indore", to: "Ujjain", distance: "55 km", estFare: "₹120 – ₹180" },
  { from: "Indore", to: "Bhopal", distance: "194 km", estFare: "₹350 – ₹450" },
];

export function HomePage() {
  const navigate = useNavigate();
  const [from, setFrom] = useState("Vijay Nagar, Indore");
  const [to, setTo] = useState("Super Corridor, Indore");
  const [fromGeo, setFromGeo] = useState<GeoLocationOption | null>({
    name: "Vijay Nagar, Indore",
    state: "Indore · Commercial & IT Hub",
    lat: 22.7533,
    lng: 75.8937,
  });
  const [toGeo, setToGeo] = useState<GeoLocationOption | null>({
    name: "Super Corridor, Indore",
    state: "Indore · TCS / Infosys IT Park",
    lat: 22.7712,
    lng: 75.8095,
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
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-navy-800 via-navy-700 to-navy-600 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
              <ShieldCheck className="h-4 w-4" /> Indore&apos;s Peer-to-Peer Bike &amp; Carpooling Network
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Your Journey. <span className="text-emerald-400">Shared.</span>
            </h1>
            <p className="mt-4 text-lg text-slate-200">
              Share daily city commutes across Vijay Nagar, Bhawarkua, Super Corridor, Palasia &amp;
              Rajwada — plus nearby Ujjain, Dewas, Pithampur &amp; Bhopal routes with verified riders.
            </p>
          </div>

          {/* Search Bar Card */}
          <form
            onSubmit={handleSearch}
            className="mt-10 grid gap-4 rounded-2xl bg-white p-5 text-slate-900 shadow-xl md:grid-cols-5"
          >
            <LocationInput
              label="Leaving From"
              value={from}
              placeholder="e.g., Vijay Nagar, Indore"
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
              label="Going To"
              value={to}
              placeholder="e.g., Super Corridor, Indore"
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
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Travel Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Vehicle Type
              </label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as "" | "bike" | "car")}
                className="input-field mt-1"
              >
                <option value="">All (Bike & Car)</option>
                <option value="car">Carpooling</option>
                <option value="bike">Bikepooling</option>
              </select>
            </div>
            <div className="flex items-end">
              <button type="submit" className="btn-secondary w-full py-3">
                <Search className="h-4 w-4" /> Find Rides
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Prime Indore Satsang Hub Spotlight */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-5 rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              Prime Indore Destination · Khandwa Naka
            </span>
            <h2 className="mt-2.5 text-xl font-extrabold text-navy-800 sm:text-2xl">
              Radha Soami Satsang Ghar, Khandwa Naka, Indore
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Every corner of Indore (Vijay Nagar, Super Corridor, Rajwada, Rau, Annapurna, Khajrana) connected — including <strong>No Payment (Free Seva)</strong> rides.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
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
              Find Rides to Satsang Ghar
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
              Free / No Payment Rides
            </button>
          </div>
        </div>
      </section>

      {/* Popular Indore Routes */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-navy-800">Popular Indore &amp; Nearby Routes</h2>
            <p className="mt-1 text-sm text-slate-600">
              Daily bike &amp; carpool routes inside Indore and across nearby MP corridors
            </p>
          </div>
          <Link to="/rides" className="inline-flex items-center gap-1 text-sm font-semibold text-navy-700 hover:underline">
            Explore all rides <ArrowRight className="h-4 w-4" />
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
              className="card group p-5 text-left transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
                <span>{route.distance}</span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5">{route.estFare}</span>
              </div>
              <div className="mt-3 flex items-center gap-2 text-base font-bold text-navy-800">
                <span>{route.from}</span>
                <ArrowRight className="h-4 w-4 text-accent-500 transition group-hover:translate-x-1" />
                <span>{route.to}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Tap to search upcoming departures</p>
            </button>
          ))}
        </div>
      </section>

      {/* Bike & Carpooling Features */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-6">
              <div className="inline-flex rounded-xl bg-navy-700 p-3 text-white">
                <Bike className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-navy-800">Bikepooling</h3>
              <p className="mt-2 text-sm text-slate-600">
                Fast, budget-friendly solo pillion rides (strictly capped at 1 passenger) with helmet safety flags.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-6">
              <div className="inline-flex rounded-xl bg-emerald-600 p-3 text-white">
                <Car className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-navy-800">Carpooling</h3>
              <p className="mt-2 text-sm text-slate-600">
                Share empty car seats on intercity highways, specify intermediate stops, and cut travel expenses.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-6">
              <div className="inline-flex rounded-xl bg-accent-500 p-3 text-white">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-navy-800">Verified & OTP Protected</h3>
              <p className="mt-2 text-sm text-slate-600">
                Admin-verified vehicles & documents, 4-digit pickup OTPs, emergency contacts, and real-time chat.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-navy-700 p-8 text-white md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Driving between cities soon?</h2>
            <p className="mt-2 max-w-xl text-sm text-slate-200">
              Publish your journey on SafarSaathi, verify your vehicle documents once, and share travel costs with verified co-travellers.
            </p>
            <ul className="mt-4 flex flex-wrap gap-4 text-xs text-emerald-300">
              <li className="flex items-center gap-1"><CheckCircle2 className="h-4 w-4" /> Approve every request</li>
              <li className="flex items-center gap-1"><Users className="h-4 w-4" /> Zero double-booking</li>
              <li className="flex items-center gap-1"><MapPin className="h-4 w-4" /> Add highway stops</li>
            </ul>
          </div>
          <Link to="/dashboard/offer-ride" className="btn-accent shrink-0 px-6 py-3 text-base">
            Offer a Ride Now
          </Link>
        </div>
      </section>
    </div>
  );
}
