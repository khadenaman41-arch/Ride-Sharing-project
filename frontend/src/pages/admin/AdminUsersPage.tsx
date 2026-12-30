import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldBan, ShieldCheck } from "lucide-react";
import { getAdminUsers, invokeEdgeFunction } from "../../services/api";
import { useToast } from "../../app/providers/ToastProvider";
import { CardSkeleton, StatusPill } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";

export function AdminUsersPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: getAdminUsers,
  });

  const actionMut = useMutation({
    mutationFn: (payload: { action: "suspend_user" | "unsuspend_user"; target_id: string; notes?: string }) =>
      invokeEdgeFunction("admin-moderation", payload),
    onSuccess: () => {
      toast({ variant: "success", title: "User moderation status updated" });
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => toast({ variant: "error", title: "Action failed", description: getErrorMessage(err) }),
  });

  const filtered = users.filter(
    (u) =>
      u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Manage Users</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Inspect user verification status, cancellations, and account standing.</p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email..."
          className="input-field max-w-xs"
        />
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3">Rides / Cancels</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{u.full_name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{u.city ?? "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <StatusPill status={u.verification_status} />
                      {u.is_suspended && <StatusPill status="cancelled" />}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {u.completed_rides_count} completed · {u.cancellation_count} cancelled
                  </td>
                  <td className="px-4 py-3">
                    {u.is_suspended ? (
                      <button
                        type="button"
                        onClick={() => actionMut.mutate({ action: "unsuspend_user", target_id: u.id })}
                        className="btn-outline py-1 text-xs text-emerald-700 dark:text-emerald-400"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Restore
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          actionMut.mutate({
                            action: "suspend_user",
                            target_id: u.id,
                            notes: "Suspended via Admin Users console",
                          })
                        }
                        className="btn-outline py-1 text-xs text-red-600 dark:text-red-400"
                      >
                        <ShieldBan className="h-3.5 w-3.5" /> Suspend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
