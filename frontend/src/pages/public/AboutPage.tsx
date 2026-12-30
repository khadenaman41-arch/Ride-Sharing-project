import { Globe, Leaf, ShieldCheck, Users } from "lucide-react";

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="card p-8 sm:p-10">
        <p className="text-xs font-medium text-emerald-700">About SafarSaathi</p>
        <h1 className="mt-2 text-[28px] font-medium text-slate-900 sm:text-[34px]">
          Shared journeys across Indore
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600">
          SafarSaathi is a peer-to-peer bike and car ride-sharing platform built around Indore's
          daily commutes—connecting Vijay Nagar, Super Corridor, Bhawarkua, Rajwada, Rau, and
          Radha Soami Satsang Ghar at Khandwa Naka, as well as Ujjain, Dewas, Pithampur, and Bhopal.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-900/[0.06] bg-slate-50/70 p-5">
            <Users className="h-5 w-5 stroke-[1.5] text-slate-600" />
            <h2 className="mt-3 text-base font-medium text-slate-900">Built for everyday commuters</h2>
            <p className="mt-1 text-sm text-slate-600">
              Vehicle owners offset fuel costs or offer free community seva rides while travellers get reliable point-to-point transport.
            </p>
          </div>
          <div className="rounded-xl border border-slate-900/[0.06] bg-slate-50/70 p-5">
            <Leaf className="h-5 w-5 stroke-[1.5] text-slate-600" />
            <h2 className="mt-3 text-base font-medium text-slate-900">Fewer empty seats</h2>
            <p className="mt-1 text-sm text-slate-600">
              Higher vehicle occupancy eases congestion on AB Road, Ring Road, and Khandwa Road.
            </p>
          </div>
          <div className="rounded-xl border border-slate-900/[0.06] bg-slate-50/70 p-5">
            <ShieldCheck className="h-5 w-5 stroke-[1.5] text-slate-600" />
            <h2 className="mt-3 text-base font-medium text-slate-900">Document-first verification</h2>
            <p className="mt-1 text-sm text-slate-600">
              RC, insurance, and driving license checks ensure only verified vehicle owners can publish active journeys.
            </p>
          </div>
          <div className="rounded-xl border border-slate-900/[0.06] bg-slate-50/70 p-5">
            <Globe className="h-5 w-5 stroke-[1.5] text-slate-600" />
            <h2 className="mt-3 text-base font-medium text-slate-900">Corridor-level matching</h2>
            <p className="mt-1 text-sm text-slate-600">
              Deterministic stop matching lets riders pick up co-travellers cleanly along the exact direction of travel.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
