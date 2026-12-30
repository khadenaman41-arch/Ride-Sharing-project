import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "../../services/api";
import { supabase } from "../../lib/supabase";
import { CardSkeleton, EmptyState } from "../../components/shared/StatusUI";
import { cn, formatDateTime } from "../../lib/utils";

export function NotificationsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: () => getNotifications(user!.id),
    enabled: Boolean(user?.id),
  });

  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["notifications", user.id] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, qc]);

  const handleMarkAll = async () => {
    if (!user) return;
    await markAllNotificationsRead(user.id);
    qc.invalidateQueries({ queryKey: ["notifications", user.id] });
  };

  const handleMarkOne = async (id: string) => {
    await markNotificationRead(id);
    qc.invalidateQueries({ queryKey: ["notifications", user?.id] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Notifications</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Real-time booking, message, verification, and safety updates.</p>
        </div>
        {notifications.some((n) => !n.is_read) && (
          <button type="button" onClick={handleMarkAll} className="btn-outline text-xs">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        )}
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications yet"
          description="You will see updates here when someone books, accepts, messages, or verifies your account."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.is_read && handleMarkOne(n.id)}
              className={cn(
                "card cursor-pointer p-4 transition",
                !n.is_read ? "border-l-4 border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/30" : "opacity-85",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{n.body}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">{formatDateTime(n.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
