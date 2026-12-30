import { KeyRound, PhoneCall, ShieldAlert, ShieldCheck, UserCheck } from "lucide-react";

export function SafetyPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Trust & Safety
        </span>
        <h1 className="mt-2 text-3xl font-extrabold text-navy-800">Safety on SafarSaathi</h1>
        <p className="mt-2 text-slate-600">
          Multiple layers of verification, ride-time safeguards, and transparent accountability.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-6">
          <UserCheck className="h-6 w-6 text-emerald-600" />
          <h2 className="mt-3 text-lg font-bold text-navy-800">Driver & Vehicle Document Verification</h2>
          <p className="mt-2 text-sm text-slate-600">
            Providers submit RC, insurance, and license documents stored in private encrypted buckets, reviewed by admins before rides can go live.
          </p>
        </div>

        <div className="card p-6">
          <KeyRound className="h-6 w-6 text-navy-700" />
          <h2 className="mt-3 text-lg font-bold text-navy-800">4-Digit Ride Pickup OTP</h2>
          <p className="mt-2 text-sm text-slate-600">
            Every confirmed booking generates a private 4-digit OTP visible only to the passenger, preventing wrong-rider boardings.
          </p>
        </div>

        <div className="card p-6">
          <ShieldCheck className="h-6 w-6 text-emerald-600" />
          <h2 className="mt-3 text-lg font-bold text-navy-800">Emergency Contacts & Trip Sharing</h2>
          <p className="mt-2 text-sm text-slate-600">
            Save trusted emergency contacts in your profile and share live trip details with family before departure.
          </p>
        </div>

        <div className="card p-6">
          <ShieldAlert className="h-6 w-6 text-red-600" />
          <h2 className="mt-3 text-lg font-bold text-navy-800">SOS Workflow & Moderation</h2>
          <p className="mt-2 text-sm text-slate-600">
            Report or block users at any time. Triggering SOS logs your coordinates for moderators and reminds you to contact official emergency services.
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-6">
        <div>
          <h3 className="font-bold text-red-900">Emergency Helpline Notice</h3>
          <p className="mt-1 text-sm text-red-800">
            SafarSaathi SOS alerts notify platform moderators and log incident details, and do not replace official emergency dispatch. Always call 112 in immediate danger.
          </p>
        </div>
        <a href="tel:112" className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
          <PhoneCall className="h-4 w-4" /> Dial 112
        </a>
      </div>
    </div>
  );
}
