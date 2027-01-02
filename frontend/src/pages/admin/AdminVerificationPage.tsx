import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, X } from "lucide-react";
import {
  getPendingVerifications,
  getSignedDocumentUrl,
  invokeEdgeFunction,
} from "../../services/api";
import { useToast } from "../../app/providers/ToastProvider";
import { AdminMemberModal, type SelectedMember } from "../../components/admin/AdminMemberModal";
import { CardSkeleton, EmptyState, StatusPill } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";

const DOC_TYPE_LABELS: Record<string, string> = {
  rc_front: "RC — Front Side",
  rc_back: "RC — Back Side",
  dl_front: "Driving License — Front Side",
  dl_back: "Driving License — Back Side",
  rc: "RC (Legacy)",
  driving_license: "Driving License (Legacy)",
  insurance: "Insurance (Legacy)",
  id_proof: "ID Proof",
};

export function AdminVerificationPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [selectedMember, setSelectedMember] = useState<SelectedMember | null>(null);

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
                  Reg: {v.registration_number} · Owner:{" "}
                  {v.profiles?.id ? (
                    <button
                      type="button"
                      onClick={() => setSelectedMember({ id: v.profiles.id, label: "Driver" })}
                      className="font-semibold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                    >
                      {v.profiles.full_name}
                    </button>
                  ) : (
                    v.profiles?.full_name
                  )}{" "}
                  ({v.profiles?.email})
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="https://vehicleinfo.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (navigator.clipboard) {
                      navigator.clipboard.writeText(v.registration_number).catch(() => {});
                    }
                    toast({
                      variant: "info",
                      title: `Copied ${v.registration_number}`,
                      description: "Check RC details on VehicleInfo.app, then Approve or Reject.",
                    });
                  }}
                  className="btn-outline py-1.5 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> VehicleInfo
                </a>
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
        {data.documents.length === 0 ? (
          <EmptyState title="No pending documents" description="All uploaded documents have been reviewed." />
        ) : (
          data.documents.map((doc: any) => (
            <div key={doc.id} className="card flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
              <div>
                <span className="font-bold text-navy-800 dark:text-slate-100">
                  {DOC_TYPE_LABELS[doc.doc_type] ?? doc.doc_type}
                </span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {doc.vehicles?.registration_number ? (
                    <>
                      Vehicle: {doc.vehicles.registration_number} ({String(doc.vehicles.vehicle_type ?? "").toUpperCase()}) · Owner:{" "}
                      {doc.vehicles.profiles?.id ? (
                        <button
                          type="button"
                          onClick={() => setSelectedMember({ id: doc.vehicles.profiles.id, label: "Driver" })}
                          className="font-semibold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                        >
                          {doc.vehicles.profiles.full_name ?? "Member"}
                        </button>
                      ) : (
                        doc.vehicles.profiles?.full_name ?? "Member"
                      )}
                    </>
                  ) : (
                    `Vehicle ID: ${doc.vehicle_id}`
                  )}
                </p>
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
                      notes: "Document unreadable or side missing — please re-upload clear photo",
                    })
                  }
                  className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
                >
                  Reject
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Profiles */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Unverified / Pending Profiles ({data.profiles.length})</h2>
        {data.profiles.map((p) => (
          <div key={p.id} className="card flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
            <div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMember({ id: p.id })}
                  className="text-left font-bold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                >
                  {p.full_name}
                </button>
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

      <AdminMemberModal
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
        onSelectMember={setSelectedMember}
      />
    </div>
  );
}
