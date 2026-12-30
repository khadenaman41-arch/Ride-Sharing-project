import { Globe, Leaf, ShieldCheck, Users } from "lucide-react";

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="card p-8 sm:p-10">
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          About SafarSaathi
        </span>
        <h1 className="mt-2 text-3xl font-extrabold text-navy-800">
          Your Journey. Shared.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          SafarSaathi is an Indian peer-to-peer bike and car ride-sharing platform designed to make
          intercity travel—starting with high-demand corridors like Indore–Bhopal, Indore–Ujjain,
          Bhopal–Betul, and Indore–Dewas—more affordable, reliable, and community-driven.
        </p>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-5">
            <Users className="h-6 w-6 text-navy-700" />
            <h2 className="mt-3 font-bold text-navy-800">Built for Everyday Commuters</h2>
            <p className="mt-1 text-sm text-slate-600">
              Vehicle owners offset fuel and toll costs while travellers get comfortable point-to-point intercity rides.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-5">
            <Leaf className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 font-bold text-navy-800">Fewer Empty Seats on Highways</h2>
            <p className="mt-1 text-sm text-slate-600">
              Higher vehicle occupancy reduces highway congestion and lowers per-passenger carbon emissions.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-5">
            <ShieldCheck className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 font-bold text-navy-800">Trust-First Verification</h2>
            <p className="mt-1 text-sm text-slate-600">
              RC, insurance, and driving license checks ensure only verified vehicle owners can publish active journeys.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-5">
            <Globe className="h-6 w-6 text-accent-500" />
            <h2 className="mt-3 font-bold text-navy-800">Scalable Across India</h2>
            <p className="mt-1 text-sm text-slate-600">
              Deterministic corridor matching with stop-level pricing scales cleanly from Madhya Pradesh to nationwide routes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
