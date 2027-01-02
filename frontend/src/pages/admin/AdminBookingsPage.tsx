import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { getAdminBookings } from "../../services/api";
import { AdminMemberModal, type SelectedMember } from "../../components/admin/AdminMemberModal";
import { CardSkeleton, EmptyState, StatusPill } from "../../components/shared/StatusUI";
import { formatDateTime, formatINR } from "../../lib/utils";

type StatusFilter = "all" | "pending" | "accepted" | "completed" | "cancelled" | "rejected";

function buildExportRows(bookings: any[]) {
  return bookings.map((b) => {
    const ride = b.rides;
    const passenger = b.passenger;
    const provider = ride?.provider;
    const vehicle = ride?.vehicles;
    const isFree = ride?.payment_mode === "no_payment" || Number(b.total_amount) === 0;

    return {
      Booking_ID: b.id,
      Route: `${ride?.origin_name ?? ""} -> ${ride?.destination_name ?? ""}`,
      Vehicle: vehicle
        ? `${String(vehicle.vehicle_type ?? "").toUpperCase()} (${vehicle.registration_number ?? "N/A"})`
        : "N/A",
      Ride_Type: ride?.ride_type === "women_friendly" ? "Women Friendly" : "Regular",
      Departure: ride?.departure_at ? formatDateTime(ride.departure_at) : "—",
      Booked_By_Passenger: passenger?.full_name ?? "Unknown",
      Passenger_Username: passenger?.username ? `@${passenger.username}` : "—",
      Passenger_Phone: passenger?.phone ?? "—",
      Passenger_Email: passenger?.email ?? "—",
      Driver_Provider: provider?.full_name ?? "Unknown",
      Driver_Phone: provider?.phone ?? "—",
      Accepted_By_Driver: b.accepted_at ? `${provider?.full_name ?? "Driver"} (${formatDateTime(b.accepted_at)})` : "Not accepted",
      Seats: b.seats_requested,
      Amount: isFree ? "Free (₹0)" : formatINR(Number(b.total_amount ?? 0)),
      Booking_Status: b.status,
      Ride_Status: ride?.status ?? "—",
      Booked_At: b.created_at ? formatDateTime(b.created_at) : "—",
      Completed_At: b.completed_at ? formatDateTime(b.completed_at) : "—",
      Cancelled_At: b.cancelled_at ? formatDateTime(b.cancelled_at) : "—",
      Cancel_Reason: b.cancellation_reason ?? "—",
    };
  });
}

const VALID_BOOKING_STATUSES: StatusFilter[] = [
  "all",
  "pending",
  "accepted",
  "completed",
  "cancelled",
  "rejected",
];

export function AdminBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get("status") as StatusFilter | null;
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    initialStatus && VALID_BOOKING_STATUSES.includes(initialStatus) ? initialStatus : "all",
  );
  const [selectedMember, setSelectedMember] = useState<SelectedMember | null>(null);

  const handleStatusChange = (st: StatusFilter) => {
    setStatusFilter(st);
    const next = new URLSearchParams(searchParams);
    if (st === "all") next.delete("status");
    else next.set("status", st);
    setSearchParams(next, { replace: true });
  };

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["admin-bookings"],
    queryFn: getAdminBookings,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b: any) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (!q) return true;
      const fields = [
        b.rides?.origin_name,
        b.rides?.destination_name,
        b.rides?.vehicles?.registration_number,
        b.passenger?.full_name,
        b.passenger?.username,
        b.passenger?.phone,
        b.passenger?.email,
        b.rides?.provider?.full_name,
        b.rides?.provider?.username,
        b.rides?.provider?.phone,
        b.rides?.provider?.email,
      ];
      return fields.some((f) => String(f ?? "").toLowerCase().includes(q));
    });
  }, [bookings, search, statusFilter]);

  const handleExportExcel = () => {
    const rows = buildExportRows(filtered);
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ride Bookings");
    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `safarsaathi-bookings-${stamp}.xlsx`);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    doc.setFontSize(14);
    doc.text("SafarSaathi — Ride & Booking Audit Report", 40, 36);
    doc.setFontSize(9);
    doc.text(
      `Generated: ${new Date().toLocaleString("en-IN")} | Records: ${filtered.length} | Filter: ${statusFilter.toUpperCase()}`,
      40,
      52,
    );

    const body = filtered.map((b: any) => {
      const ride = b.rides;
      const p = b.passenger;
      const d = ride?.provider;
      const isFree = ride?.payment_mode === "no_payment" || Number(b.total_amount) === 0;
      return [
        `${ride?.origin_name ?? ""} -> ${ride?.destination_name ?? ""}`,
        ride?.vehicles?.registration_number ?? "—",
        `${p?.full_name ?? "Unknown"}\n${p?.phone ?? p?.email ?? ""}`,
        `${d?.full_name ?? "Unknown"}\n${b.accepted_at ? "Accepted" : "Pending"}`,
        `${b.seats_requested} / ${isFree ? "Free" : `Rs.${b.total_amount}`}`,
        String(b.status).toUpperCase(),
        String(ride?.status ?? "—").toUpperCase(),
        b.completed_at
          ? `Completed:\n${formatDateTime(b.completed_at)}`
          : b.cancelled_at
          ? `Cancelled:\n${formatDateTime(b.cancelled_at)}`
          : `Booked:\n${formatDateTime(b.created_at)}`,
      ];
    });

    autoTable(doc, {
      startY: 64,
      head: [
        [
          "Route",
          "Vehicle No.",
          "Booked By (Passenger)",
          "Driver / Accepted",
          "Seats / Share",
          "Booking",
          "Ride",
          "Timestamp",
        ],
      ],
      body,
      styles: { fontSize: 7.5, cellPadding: 4 },
      headStyles: { fillColor: [15, 41, 66] },
    });

    const stamp = new Date().toISOString().slice(0, 10);
    doc.save(`safarsaathi-bookings-${stamp}.pdf`);
  };

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: bookings.length };
    for (const b of bookings as any[]) {
      map[b.status] = (map[b.status] ?? 0) + 1;
    }
    return map;
  }, [bookings]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">
            All Rides &amp; Booking Audit
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track who booked each ride, who accepted it, completion status, and export to Excel or PDF.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportExcel}
            className="btn-secondary py-2 text-xs disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" /> Export Excel
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportPdf}
            className="btn-primary py-2 text-xs disabled:opacity-50"
          >
            <FileText className="h-4 w-4" /> Export PDF
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "pending", "accepted", "completed", "cancelled", "rejected"] as StatusFilter[]).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => handleStatusChange(st)}
                className={
                  statusFilter === st
                    ? "rounded-full bg-navy-700 px-3 py-1.5 text-xs font-semibold capitalize text-white dark:bg-navy-500"
                    : "rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium capitalize text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                }
              >
                {st} ({counts[st] ?? 0})
              </button>
            ),
          )}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search route, plate, passenger, driver..."
          className="input-field max-w-xs"
        />
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Download className="h-6 w-6" />}
          title="No booking records match"
          description="Booking details appear here automatically when passengers request rides."
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Route &amp; Vehicle</th>
                <th className="px-4 py-3">Booked By (Passenger)</th>
                <th className="px-4 py-3">Driver / Accepted</th>
                <th className="px-4 py-3">Seats / Fare</th>
                <th className="px-4 py-3">Booking Status</th>
                <th className="px-4 py-3">Ride Status</th>
                <th className="px-4 py-3">Timeline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((b: any) => {
                const ride = b.rides;
                const passenger = b.passenger;
                const driver = ride?.provider;
                const vehicle = ride?.vehicles;
                const isFree = ride?.payment_mode === "no_payment" || Number(b.total_amount) === 0;
                return (
                  <tr key={b.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy-800 dark:text-slate-100">
                        {ride?.origin_name} → {ride?.destination_name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {vehicle?.registration_number ?? "No plate"} ·{" "}
                        {String(vehicle?.vehicle_type ?? "").toUpperCase()}
                      </p>
                      {ride?.departure_at && (
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Dep: {formatDateTime(ride.departure_at)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {passenger?.id ? (
                        <button
                          type="button"
                          onClick={() => setSelectedMember({ id: passenger.id, label: "Passenger" })}
                          className="text-left font-semibold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                        >
                          {passenger.full_name ?? "Unknown"}
                        </button>
                      ) : (
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {passenger?.full_name ?? "Unknown"}
                        </p>
                      )}
                      {passenger?.username && (
                        <p className="font-mono text-[11px] text-slate-500">@{passenger.username}</p>
                      )}
                      <p className="text-[11px] text-slate-500">{passenger?.phone ?? passenger?.email ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      {driver?.id ? (
                        <button
                          type="button"
                          onClick={() => setSelectedMember({ id: driver.id, label: "Driver" })}
                          className="text-left font-semibold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                        >
                          {driver.full_name ?? "Unknown"}
                        </button>
                      ) : (
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {driver?.full_name ?? "Unknown"}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-500">{driver?.phone ?? driver?.email ?? "—"}</p>
                      <p
                        className={
                          b.accepted_at
                            ? "mt-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400"
                            : "mt-0.5 text-[11px] text-amber-700 dark:text-amber-400"
                        }
                      >
                        {b.accepted_at ? `Accepted: ${formatDateTime(b.accepted_at)}` : "Not accepted yet"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      <p className="font-semibold">{b.seats_requested} seat(s)</p>
                      <p className={isFree ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""}>
                        {isFree ? "Free" : formatINR(Number(b.total_amount ?? 0))}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={b.status} />
                      {b.cancellation_reason && (
                        <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">
                          {b.cancellation_reason}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={ride?.status ?? "unknown"} />
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400">
                      <p>Booked: {formatDateTime(b.created_at)}</p>
                      {b.completed_at && (
                        <p className="font-medium text-emerald-700 dark:text-emerald-400">
                          Completed: {formatDateTime(b.completed_at)}
                        </p>
                      )}
                      {b.cancelled_at && (
                        <p className="font-medium text-red-600 dark:text-red-400">
                          Cancelled: {formatDateTime(b.cancelled_at)}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminMemberModal
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
        onSelectMember={setSelectedMember}
      />
    </div>
  );
}
