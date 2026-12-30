import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { supabase } from "../../lib/supabase";
import { CardSkeleton, EmptyState } from "../../components/shared/StatusUI";
import { formatDateOnly } from "../../lib/utils";
import type { Review } from "../../types/domain";

export function ReviewsPage() {
  const { user, profile } = useAuth();

  const { data: received = [], isLoading } = useQuery({
    queryKey: ["my-reviews-received", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .eq("reviewee_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Review[];
    },
    enabled: Boolean(user?.id),
  });

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">My Reviews & Ratings</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Feedback from completed journeys on SafarSaathi.</p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2.5 dark:bg-amber-950/50">
          <Star className="h-6 w-6 fill-amber-400 text-amber-400" />
          <div>
            <p className="text-xl font-extrabold text-navy-800 dark:text-slate-100">
              {Number(profile?.average_rating ?? 0).toFixed(1)} / 5.0
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">{profile?.total_reviews ?? 0} total review(s)</p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <CardSkeleton count={3} />
      ) : received.length === 0 ? (
        <EmptyState
          icon={<Star className="h-6 w-6" />}
          title="No reviews received yet"
          description="Complete rides to build your SafarSaathi trust rating."
        />
      ) : (
        <div className="space-y-3">
          {received.map((rev) => (
            <div key={rev.id} className="card p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {rev.rating} / 5
                </div>
                <span className="text-xs text-slate-400 dark:text-slate-500">{formatDateOnly(rev.created_at)}</span>
              </div>
              <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{rev.comment || "No written comment."}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
