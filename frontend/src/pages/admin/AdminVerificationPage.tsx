import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, X } from "lucide-react";
import {
  getPendingVerifications,
  getSignedDocumentUrl,
  invokeEdgeFunction,
} from "../../services/api";
import { useToast } from "../../app/providers/ToastProvider";
import { CardSkeleton, EmptyState, StatusPill } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";

export function AdminVerificationPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-verifications"],
    queryFn: getPendingVerifications,
  });

  const moderateMut = useMutation({
    mutationFn: (payload: {
      action: "verify_profile" | "verify_vehicle" | "verify_document";
      target_id: string;
      status: "verified" | "rejected";
      notes?: string;
    }) => invokeEdgeFunction("admin-moderation", payload),
    onSuccess: () => {
      toast({ variant: "success", title: "Verification updated" });
      qc.invalidateQueries({ queryKey: ["admin-verifications"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err) => toast({ variant: "error", title: "Action failed", description: getErrorMessage(err) }),
  });

  const viewPrivateDoc = async (path: string) => {
    try {
      const url = await getSignedDocumentUrl(path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast({ variant: "error", title: "Could not open document", description: getErrorMessage(err) });
    }
  };

  if (isLoading || !data) return <CardSkeleton count={4} />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Verification Queue</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Review member identity readiness, vehicles, and private RC/Insurance/DL documents.
        </p>
      </div>

      {/* Vehicles */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Pending Vehicles ({data.vehicles.length})</h2>
        {data.vehicles.length === 0 ? (
          <EmptyState title="No pending vehicles" description="All submitted vehicles have been reviewed." />
        ) : (
          data.vehicles.map((v: any) => (
            <div key={v.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-navy-800 dark:text-slate-100">
                    {v.manufacturer} {v.model} ({v.vehicle_type.toUpperCase()})
                  </span>
                  <StatusPill status={v.verification_status} />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Reg: {v.registration_number} · Owner: {v.profiles?.full_name} ({v.profiles?.email})
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    moderateMut.mutate({ action: "verify_vehicle", target_id: v.id, status: "verified" })
                  }
                  className="btn-secondary py-1.5 text-xs"
                >
                  <Check className="h-3.5 w-3.5" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() =>
                    moderateMut.mutate({
                      action: "verify_vehicle",
                      target_id: v.id,
                      status: "rejected",
                      notes: "Please re-upload clear RC and Insurance documents",
                    })
                  }
                  className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
                >
                  <X className="h-3.5 w-3.5" /> Reject
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Vehicle Documents */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">
          Pending Vehicle Documents ({data.documents.length})
        </h2>
        {data.documents.map((doc) => (
          <div key={doc.id} className="card flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
            <div>
              <span className="font-bold uppercase text-navy-800 dark:text-slate-100">{doc.doc_type}</span>
              <p className="text-xs text-slate-500 dark:text-slate-400">Vehicle ID: {doc.vehicle_id}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => viewPrivateDoc(doc.storage_path)}
                className="btn-outline py-1.5 text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Inspect File
              </button>
              <button
                type="button"
                onClick={() =>
                  moderateMut.mutate({ action: "verify_document", target_id: doc.id, status: "verified" })
                }
                className="btn-secondary py-1.5 text-xs"
              >
                Verify Doc
              </button>
              <button
                type="button"
                onClick={() =>
                  moderateMut.mutate({
                    action: "verify_document",
                    target_id: doc.id,
                    status: "rejected",
                    notes: "Document unreadable or expired",
                  })
                }
                className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Profiles */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Unverified / Pending Profiles ({data.profiles.length})</h2>
        {data.profiles.map((p) => (
          <div key={p.id} className="card flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 dark:text-slate-100">{p.full_name}</span>
                <StatusPill status={p.verification_status} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {p.email} · Phone: {p.phone ?? "—"} ({p.phone_verified ? "OTP Verified" : "Unverified"})
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  moderateMut.mutate({ action: "verify_profile", target_id: p.id, status: "verified" })
                }
                className="btn-secondary py-1.5 text-xs"
              >
                Verify Profile
              </button>
              <button
                type="button"
                onClick={() =>
                  moderateMut.mutate({
                    action: "verify_profile",
                    target_id: p.id,
                    status: "rejected",
                    notes: "Complete mobile verification and profile details",
                  })
                }
                className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
