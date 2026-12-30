import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAdminReportsAndSos, invokeEdgeFunction } from "../../services/api";
import { useToast } from "../../app/providers/ToastProvider";
import { CardSkeleton, EmptyState, StatusPill } from "../../components/shared/StatusUI";
import { formatDateTime, getErrorMessage } from "../../lib/utils";

export function AdminReportsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-reports-sos"],
    queryFn: getAdminReportsAndSos,
  });

  const moderateMut = useMutation({
    mutationFn: (payload: Record<string, unknown>) => invokeEdgeFunction("admin-moderation", payload),
    onSuccess: () => {
      toast({ variant: "success", title: "Safety item updated" });
      qc.invalidateQueries({ queryKey: ["admin-reports-sos"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err) => toast({ variant: "error", title: "Failed", description: getErrorMessage(err) }),
  });

  if (isLoading || !data) return <CardSkeleton count={4} />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Reports & SOS Safety Queue</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Investigate user complaints, ride flags, and SOS safety alerts.</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-red-700 dark:text-red-400">SOS Alerts ({data.sosAlerts.length})</h2>
        {data.sosAlerts.length === 0 ? (
          <EmptyState title="No SOS alerts" description="No emergency SOS events have been logged." />
        ) : (
          data.sosAlerts.map((s) => (
            <div key={s.id} className="card flex flex-wrap items-center justify-between gap-4 border-l-4 border-red-500 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <StatusPill status={s.status} />
                  <span className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(s.created_at)}</span>
                </div>
                <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">{s.note || "SOS triggered"}</p>
                {s.latitude != null && s.longitude != null && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Coords: {s.latitude}, {s.longitude}
                  </p>
                )}
              </div>
              {s.status === "active" && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      moderateMut.mutate({ action: "resolve_sos", target_id: s.id, status: "resolved" })
                    }
                    className="btn-secondary py-1.5 text-xs"
                  >
                    Mark Resolved
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      moderateMut.mutate({ action: "resolve_sos", target_id: s.id, status: "false_alarm" })
                    }
                    className="btn-outline py-1.5 text-xs"
                  >
                    False Alarm
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">User & Ride Reports ({data.reports.length})</h2>
        {data.reports.length === 0 ? (
          <EmptyState title="No reports submitted" description="All clear — zero pending complaints." />
        ) : (
          data.reports.map((r) => (
            <div key={r.id} className="card flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <StatusPill status={r.status} />
                  <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{r.target_type}</span>
                  <span className="text-xs text-slate-400 dark:text-slate-500">{formatDateTime(r.created_at)}</span>
                </div>
                <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100">{r.reason}</p>
                {r.details && <p className="text-xs text-slate-600 dark:text-slate-400">{r.details}</p>}
              </div>
              {["open", "under_review"].includes(r.status) && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      moderateMut.mutate({ action: "resolve_report", target_id: r.id, status: "resolved" })
                    }
                    className="btn-secondary py-1.5 text-xs"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      moderateMut.mutate({ action: "resolve_report", target_id: r.id, status: "dismissed" })
                    }
                    className="btn-outline py-1.5 text-xs"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
