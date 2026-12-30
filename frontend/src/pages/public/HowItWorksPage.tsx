import { Link } from "react-router-dom";
import { Car, CheckCircle2, KeyRound, MessageSquare, Search } from "lucide-react";

const STEPS = [
  {
    icon: <Search className="h-6 w-6 text-emerald-600" />,
    title: "1. Search or Publish",
    desc: "Seekers search intercity bike or car rides by origin, destination, date, and budget. Verified vehicle owners publish spare seats with pickup landmarks and highway stops.",
  },
  {
    icon: <CheckCircle2 className="h-6 w-6 text-navy-700" />,
    title: "2. Request & Confirm",
    desc: "Passengers send a seat request. Providers review the passenger's verified profile and rating before accepting. Atomic database locking prevents double-booking.",
  },
  {
    icon: <MessageSquare className="h-6 w-6 text-accent-500" />,
    title: "3. Coordinate via Live Chat",
    desc: "Once accepted, an exclusive 1:1 conversation opens automatically so you can confirm exact pickup timing and luggage details.",
  },
  {
    icon: <KeyRound className="h-6 w-6 text-emerald-600" />,
    title: "4. Verify Pickup OTP & Share Costs",
    desc: "Passengers receive a 4-digit pickup OTP. The provider verifies the OTP at boarding to start the trip securely, then both users exchange ratings after arrival.",
  },
];

export function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold text-navy-800">How SafarSaathi Works</h1>
        <p className="mt-2 text-slate-600">
          Simple, transparent peer-to-peer bikepooling & carpooling in 4 steps.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {STEPS.map((s) => (
          <div key={s.title} className="card p-6">
            <div className="inline-flex rounded-xl bg-slate-100 p-3">{s.icon}</div>
            <h2 className="mt-4 text-lg font-bold text-navy-800">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap justify-center gap-4">
        <Link to="/rides" className="btn-primary">
          Find a Ride
        </Link>
        <Link to="/dashboard/offer-ride" className="btn-secondary">
          <Car className="h-4 w-4" /> Offer a Ride
        </Link>
      </div>
    </div>
  );
}
