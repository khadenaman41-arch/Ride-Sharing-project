import { KeyRound, PhoneCall, ShieldAlert, ShieldCheck, UserCheck } from "lucide-react";

export function SafetyPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Trust and safety</p>
        <h1 className="mt-1.5 text-[28px] font-medium text-slate-900 dark:text-slate-100 sm:text-[34px]">
          Safety on SafarSaathi
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Multiple layers of verification, ride-time safeguards, and transparent accountability.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="card p-6">
          <UserCheck className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-300" />
          <h2 className="mt-3 text-base font-medium text-slate-900 dark:text-slate-100">Driver and vehicle verification</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Providers submit RC, insurance, and license documents stored in private buckets and reviewed before rides go live.
          </p>
        </div>

        <div className="card p-6">
          <KeyRound className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-300" />
          <h2 className="mt-3 text-base font-medium text-slate-900 dark:text-slate-100">4-digit pickup OTP</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Every confirmed booking generates a private 4-digit OTP visible only to the passenger, preventing wrong-rider boardings.
          </p>
        </div>

        <div className="card p-6">
          <ShieldCheck className="h-5 w-5 stroke-[1.5] text-slate-600 dark:text-slate-300" />
          <h2 className="mt-3 text-base font-medium text-slate-900 dark:text-slate-100">Emergency contacts and trip sharing</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Save trusted emergency contacts in your profile and share live trip details with family before departure.
          </p>
        </div>

        <div className="card p-6">
          <ShieldAlert className="h-5 w-5 stroke-[1.5] text-red-600 dark:text-red-400" />
          <h2 className="mt-3 text-base font-medium text-slate-900 dark:text-slate-100">SOS workflow and moderation</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Report or block users at any time. Triggering SOS logs your coordinates for moderators and reminds you to contact official emergency services.
          </p>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50/70 p-6 dark:border-red-900/60 dark:bg-red-950/40">
        <div>
          <h3 className="text-base font-medium text-red-900 dark:text-red-200">Emergency helpline notice</h3>
          <p className="mt-1 text-sm text-red-800 dark:text-red-300">
            SafarSaathi SOS alerts notify platform moderators and log incident details, and do not replace official emergency dispatch. Always call 112 in immediate danger.
          </p>
        </div>
        <a
          href="tel:112"
          className="inline-flex items-center gap-2 rounded-[10px] bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
        >
          <PhoneCall className="h-4 w-4 stroke-[1.5]" /> Dial 112
        </a>
      </div>
    </div>
  );
}
