import { Link } from "react-router-dom";
import { Car, CheckCircle2, KeyRound, MessageSquare, Search } from "lucide-react";

const STEPS = [
  {
    icon: <Search className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-300" />,
    title: "1. Search or publish",
    desc: "Seekers search Indore and nearby corridor rides by origin, destination, date, and budget. Verified vehicle owners publish seats with pickup landmarks and intermediate stops.",
  },
  {
    icon: <CheckCircle2 className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-300" />,
    title: "2. Request and confirm",
    desc: "Passengers send a seat request. Providers review the passenger's verified profile and rating before accepting. Atomic database locking prevents double-booking.",
  },
  {
    icon: <MessageSquare className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-300" />,
    title: "3. Coordinate in real-time chat",
    desc: "Once accepted, a private 1:1 conversation opens automatically so you can confirm exact pickup timing and luggage details.",
  },
  {
    icon: <KeyRound className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-300" />,
    title: "4. Verify pickup OTP",
    desc: "Passengers receive a 4-digit pickup OTP. The provider verifies the OTP at boarding to start the trip, then both users exchange ratings after arrival.",
  },
];

export function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-[28px] font-medium text-slate-900 dark:text-slate-100 sm:text-[34px]">How SafarSaathi works</h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Simple, transparent peer-to-peer bikepooling and carpooling in four steps.
        </p>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {STEPS.map((s) => (
          <div key={s.title} className="card p-6">
            <div className="inline-flex rounded-[10px] bg-slate-100 p-2.5 dark:bg-slate-800">{s.icon}</div>
            <h2 className="mt-4 text-base font-medium text-slate-900 dark:text-slate-100">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/rides" className="btn-primary">
          Find a ride
        </Link>
        <Link to="/dashboard/offer-ride" className="btn-outline">
          <Car className="h-4 w-4 stroke-[1.5]" /> Offer a ride
        </Link>
      </div>
    </div>
  );
}
