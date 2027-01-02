import { useSearchParams } from "react-router-dom";
import { BookingsPage } from "./BookingsPage";
import { PublishedRidesPage } from "./PublishedRidesPage";

export function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "offered" ? "offered" : "bookings";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setSearchParams({ tab: "bookings" })}
          className={
            activeTab === "bookings"
              ? "rounded-xl bg-navy-700 py-2 text-xs font-semibold text-white shadow-sm dark:bg-navy-500"
              : "rounded-xl py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }
        >
          My Bookings
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: "offered" })}
          className={
            activeTab === "offered"
              ? "rounded-xl bg-navy-700 py-2 text-xs font-semibold text-white shadow-sm dark:bg-navy-500"
              : "rounded-xl py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }
        >
          Offered Rides
        </button>
      </div>

      {activeTab === "bookings" ? <BookingsPage /> : <PublishedRidesPage />}
    </div>
  );
}
