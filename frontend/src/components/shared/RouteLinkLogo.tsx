export function RouteLinkLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={compact ? "h-9 w-9 shrink-0" : "h-10 w-10 shrink-0"}
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="18" fill="#0F2942" />
        <path
          d="M17 50C19 37 28 31 39 26C44 23.5 47 20 47 15.5C47 11 43 8 36 8C26 8 18 15 16 25"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M29 52C31.5 41.5 38 36 47.5 31.5"
          stroke="#10B981"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </svg>
      <div className="leading-tight">
        <span className="block text-xl font-extrabold tracking-tight text-navy-700 dark:text-slate-100">
          Safar<span className="text-emerald-600 dark:text-emerald-400">Saathi</span>
        </span>
        <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
          Your Journey. Shared.
        </span>
      </div>
    </div>
  );
}
