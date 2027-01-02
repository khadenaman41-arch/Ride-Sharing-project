import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldBan, ShieldCheck } from "lucide-react";
import { getAdminUsers, invokeEdgeFunction } from "../../services/api";
import { useToast } from "../../app/providers/ToastProvider";
import { AdminMemberModal, type SelectedMember } from "../../components/admin/AdminMemberModal";
import { CardSkeleton, StatusPill } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";

type UserFilter = "all" | "verified" | "pending" | "unverified" | "rejected" | "suspended";
const USER_FILTERS: UserFilter[] = ["all", "verified", "pending", "unverified", "rejected", "suspended"];

export function AdminUsersPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFilter = searchParams.get("status") as UserFilter | null;
  const [statusFilter, setStatusFilter] = useState<UserFilter>(
    initialFilter && USER_FILTERS.includes(initialFilter) ? initialFilter : "all",
  );
  const [search, setSearch] = useState("");
  const [confirmSuspendId, setConfirmSuspendId] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<SelectedMember | null>(null);

  const handleStatusChange = (st: UserFilter) => {
    setStatusFilter(st);
    const next = new URLSearchParams(searchParams);
    if (st === "all") next.delete("status");
    else next.set("status", st);
    setSearchParams(next, { replace: true });
  };

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: getAdminUsers,
  });

  const actionMut = useMutation({
    mutationFn: (payload: { action: "suspend_user" | "unsuspend_user"; target_id: string; notes?: string }) =>
      invokeEdgeFunction("admin-moderation", payload),
    onSuccess: () => {
      setConfirmSuspendId(null);
      toast({ variant: "success", title: "User moderation status updated" });
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => toast({ variant: "error", title: "Action failed", description: getErrorMessage(err) }),
  });

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: users.length, suspended: 0 };
    for (const u of users) {
      map[u.verification_status] = (map[u.verification_status] ?? 0) + 1;
      if (u.is_suspended) map.suspended += 1;
    }
    return map;
  }, [users]);

  const q = search.trim().toLowerCase();
  const filtered = users.filter((u) => {
    if (statusFilter === "suspended" && !u.is_suspended) return false;
    if (statusFilter !== "all" && statusFilter !== "suspended" && u.verification_status !== statusFilter) {
      return false;
    }
    return (
      !q ||
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.username ?? "").toLowerCase().includes(q) ||
      (u.phone ?? "").toLowerCase().includes(q) ||
      (u.city ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Manage Users</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Click any user name to inspect profile, vehicles, and ride history.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, @ID, email, phone, or city..."
          className="input-field max-w-xs"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {USER_FILTERS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => handleStatusChange(st)}
            className={
              statusFilter === st
                ? "rounded-full bg-navy-700 px-3 py-1.5 text-xs font-semibold capitalize text-white dark:bg-navy-500"
                : "rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium capitalize text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }
          >
            {st} ({counts[st] ?? 0})
          </button>
        ))}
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
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedMember({ id: u.id })}
                        className="text-left font-semibold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                      >
                        {u.full_name}
                      </button>
                      {u.username && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          @{u.username}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {u.email}
                      {u.phone ? ` · ${u.phone}` : ""}
                    </p>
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
                    ) : confirmSuspendId === u.id ? (
                      <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs dark:border-red-900 dark:bg-red-950/60">
                        <span className="font-medium text-red-700 dark:text-red-300">Suspend?</span>
                        <button
                          type="button"
                          disabled={actionMut.isPending}
                          onClick={() =>
                            actionMut.mutate({
                              action: "suspend_user",
                              target_id: u.id,
                              notes: "Suspended via Admin Users console",
                            })
                          }
                          className="font-semibold text-red-700 underline dark:text-red-300"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSuspendId(null)}
                          className="text-slate-600 underline dark:text-slate-300"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmSuspendId(u.id)}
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

      <AdminMemberModal
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
        onSelectMember={setSelectedMember}
      />
    </div>
  );
}
