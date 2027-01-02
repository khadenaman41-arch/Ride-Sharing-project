import { useEffect, useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Bike,
  Camera,
  Car,
  CheckCircle2,
  ExternalLink,
  FileText,
  ImagePlus,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import { INDIAN_RTO_REGEX, normalizeRegistrationNumber, vehicleSchema } from "../../schemas";
import {
  getMyVehicles,
  getSignedDocumentUrl,
  getVehicleDocuments,
  uploadStorageFile,
  upsertVehicleDocument,
} from "../../services/api";
import { supabase } from "../../lib/supabase";
import { CardSkeleton, EmptyState, StatusPill } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";
import type { Vehicle, VehicleDocType } from "../../types/domain";

type VehicleFormValues = z.infer<typeof vehicleSchema>;

const VEHICLE_INFO_URL = "https://vehicleinfo.app/";

const REQUIRED_DOCS: Array<{
  group: "RC" | "Driving License";
  type: VehicleDocType;
  label: string;
  side: "Front Side" | "Back Side";
}> = [
  { group: "RC", type: "rc_front", label: "RC — Front Side", side: "Front Side" },
  { group: "RC", type: "rc_back", label: "RC — Back Side", side: "Back Side" },
  { group: "Driving License", type: "dl_front", label: "Driving License — Front Side", side: "Front Side" },
  { group: "Driving License", type: "dl_back", label: "Driving License — Back Side", side: "Back Side" },
];

const DOC_LABELS: Record<string, string> = {
  rc_front: "RC (Front)",
  rc_back: "RC (Back)",
  dl_front: "DL (Front)",
  dl_back: "DL (Back)",
};

function copyText(text: string) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text: string) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } catch {
    // ignore clipboard fallback failures
  }
  document.body.removeChild(ta);
}

function FilePreview({ file }: { file: File }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!previewUrl) {
    return (
      <div className="mt-2 flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-[11px] dark:border-emerald-800/60 dark:bg-slate-900">
        <FileText className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span className="truncate font-medium text-emerald-700 dark:text-emerald-300" title={file.name}>
          {file.name}
        </span>
      </div>
    );
  }

  return (
    <div className="mt-2 overflow-hidden rounded-lg border border-emerald-200 bg-white dark:border-emerald-800/60 dark:bg-slate-900">
      <img src={previewUrl} alt={file.name} className="h-24 w-full object-cover" />
      <p className="truncate px-2 py-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
        {file.name}
      </p>
    </div>
  );
}

function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [uploadingDoc, setUploadingDoc] = useState<VehicleDocType | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { data: docs = [] } = useQuery({
    queryKey: ["vehicle-docs", vehicle.id],
    queryFn: () => getVehicleDocuments(vehicle.id),
  });

  const handleUploadDoc = async (docType: VehicleDocType, file: File) => {
    if (!user) return;
    if (file.size > 10 * 1024 * 1024) {
      toast({ variant: "error", title: "File too large", description: "Max file size is 10 MB." });
      return;
    }
    setUploadingDoc(docType);
    try {
      const storagePath = await uploadStorageFile("vehicle-documents", user.id, file);
      await upsertVehicleDocument({
        vehicleId: vehicle.id,
        ownerId: user.id,
        docType,
        storagePath,
      });
      qc.invalidateQueries({ queryKey: ["vehicle-docs", vehicle.id] });
      toast({
        variant: "success",
        title: `${DOC_LABELS[docType] ?? docType.toUpperCase()} uploaded`,
        description: "Sent to Main Admin for verification.",
      });
    } catch (err) {
      toast({ variant: "error", title: "Upload failed", description: getErrorMessage(err) });
    } finally {
      setUploadingDoc(null);
    }
  };

  const handleViewDoc = async (path: string) => {
    try {
      const url = await getSignedDocumentUrl(path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast({ variant: "error", title: "Unable to open document", description: getErrorMessage(err) });
    }
  };

  const handleDeleteVehicle = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      const docPaths = docs.map((d) => d.storage_path).filter(Boolean);
      const { error } = await supabase.from("vehicles").delete().eq("id", vehicle.id);
      if (error) throw error;
      if (docPaths.length > 0) {
        await supabase.storage.from("vehicle-documents").remove(docPaths).catch(() => {});
      }
      qc.invalidateQueries({ queryKey: ["my-vehicles", user.id] });
      toast({ variant: "info", title: `Vehicle ${vehicle.registration_number} removed` });
    } catch (err) {
      toast({ variant: "error", title: "Could not delete vehicle", description: getErrorMessage(err) });
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-navy-50 p-3 text-navy-700 dark:bg-navy-900/60 dark:text-navy-300">
            {vehicle.vehicle_type === "bike" ? <Bike className="h-6 w-6" /> : <Car className="h-6 w-6" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-mono text-lg font-bold text-navy-800 dark:text-slate-100">
                {vehicle.registration_number}
              </h3>
              <span className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-600 dark:border-slate-700 dark:text-slate-300">
                {vehicle.vehicle_type}
              </span>
              <StatusPill status={vehicle.verification_status} />
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {vehicle.verification_status === "verified"
                ? "Verified by Main Admin"
                : vehicle.verification_status === "rejected"
                ? "Rejected — please replace the requested photo(s)"
                : "Pending Main Admin verification"}{" "}
              · Max seats: {vehicle.max_passenger_capacity}
            </p>
            {vehicle.rejection_reason && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">Note: {vehicle.rejection_reason}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={VEHICLE_INFO_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              copyText(vehicle.registration_number);
              toast({
                variant: "info",
                title: `Copied ${vehicle.registration_number}`,
                description: "Paste it on VehicleInfo.app to check vehicle details.",
              });
            }}
            className="btn-outline py-1.5 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" /> VehicleInfo
          </a>

          {vehicle.verification_status !== "verified" &&
            (confirmDelete ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs dark:border-red-900 dark:bg-red-950/60">
                <span className="font-medium text-red-700 dark:text-red-300">Remove?</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteVehicle}
                  className="font-semibold text-red-700 underline dark:text-red-300"
                >
                  {deleting ? "..." : "Yes"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-slate-600 underline dark:text-slate-300"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                title="Remove vehicle"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ))}
        </div>
      </div>

      {/* Private Documents (RC Front/Back + DL Front/Back) */}
      <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Verification Documents — RC &amp; Driving License (Front &amp; Back)
        </h4>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {REQUIRED_DOCS.map((d) => {
            const existing = docs.find((doc) => doc.doc_type === d.type);
            return (
              <div key={d.type} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
                <div className="flex items-start justify-between gap-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {DOC_LABELS[d.type]}
                  </span>
                  {existing ? (
                    <StatusPill status={existing.verification_status} />
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      Missing
                    </span>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <label className="btn-outline flex-1 cursor-pointer justify-center px-2 py-1.5 text-xs">
                    <Camera className="h-3.5 w-3.5" />
                    {uploadingDoc === d.type ? "..." : "Camera"}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadDoc(d.type, f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <label className="btn-outline flex-1 cursor-pointer justify-center px-2 py-1.5 text-xs">
                    <ImagePlus className="h-3.5 w-3.5" />
                    {uploadingDoc === d.type ? "..." : "Image"}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadDoc(d.type, f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {existing && (
                    <button
                      type="button"
                      onClick={() => handleViewDoc(existing.storage_path)}
                      className="rounded-lg border border-slate-200 p-1.5 text-navy-700 hover:bg-slate-50 dark:border-slate-700 dark:text-navy-300 dark:hover:bg-slate-800"
                      title="View uploaded photo"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function VehiclesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [docFiles, setDocFiles] = useState<Partial<Record<VehicleDocType, File>>>({});
  const lastAutoOpenedRef = useRef<string>("");

  const { data: vehicles = [], isLoading } = useQuery({
    queryKey: ["my-vehicles", user?.id],
    queryFn: () => getMyVehicles(user!.id),
    enabled: Boolean(user?.id),
  });

  const {
    register,
    watch,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: {
      vehicle_type: "car",
      registration_number: "",
    },
  });

  const rawRegNo = watch("registration_number") ?? "";
  const normalizedReg = normalizeRegistrationNumber(rawRegNo);
  const isRegValid = INDIAN_RTO_REGEX.test(normalizedReg);
  const selectedDocCount = REQUIRED_DOCS.filter((d) => Boolean(docFiles[d.type])).length;
  const allDocsSelected = selectedDocCount === REQUIRED_DOCS.length;

  const regField = register("registration_number");

  const openVehicleInfo = (reg: string) => {
    if (!reg) return;
    copyText(reg);
    window.open(VEHICLE_INFO_URL, "_blank", "noopener,noreferrer");
    toast({
      variant: "info",
      title: `Copied ${reg} & opened VehicleInfo.app`,
      description: "Paste the number on VehicleInfo.app to check vehicle details.",
    });
  };

  const handleSelectDoc = (docType: VehicleDocType, file: File | undefined) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast({ variant: "error", title: "File too large", description: "Please upload an image or PDF under 10 MB." });
      return;
    }
    setDocFiles((prev) => ({ ...prev, [docType]: file }));
  };

  const handleRemoveDoc = (docType: VehicleDocType) => {
    setDocFiles((prev) => {
      const next = { ...prev };
      delete next[docType];
      return next;
    });
  };

  const onAddVehicle = async (values: VehicleFormValues) => {
    if (!user) return;
    if (!allDocsSelected) {
      toast({
        variant: "error",
        title: "Upload all 4 document photos first",
        description: "Both Front & Back photos of RC and Driving License are mandatory.",
      });
      return;
    }

    setSavingAll(true);
    const uploadedPaths: Array<{ docType: VehicleDocType; path: string }> = [];

    try {
      // 1. Upload all 4 mandatory photos FIRST (RC Front, RC Back, DL Front, DL Back)
      for (const doc of REQUIRED_DOCS) {
        const file = docFiles[doc.type]!;
        const path = await uploadStorageFile("vehicle-documents", user.id, file);
        uploadedPaths.push({ docType: doc.type, path });
      }

      // 2. Insert vehicle record (manufacturer/model auto-filled for Main Admin check)
      const isBike = values.vehicle_type === "bike";
      const { data: createdVehicle, error: vehicleErr } = await supabase
        .from("vehicles")
        .insert({
          owner_id: user.id,
          vehicle_type: values.vehicle_type,
          registration_number: values.registration_number,
          manufacturer: "Pending Verification",
          model: isBike ? "Bike" : "Car",
          max_passenger_capacity: isBike ? 1 : 3,
        })
        .select()
        .single();

      if (vehicleErr || !createdVehicle) {
        throw vehicleErr ?? new Error("Could not save vehicle.");
      }

      // 3. Save all 4 document rows linked to the new vehicle
      for (const item of uploadedPaths) {
        await upsertVehicleDocument({
          vehicleId: createdVehicle.id,
          ownerId: user.id,
          docType: item.docType,
          storagePath: item.path,
        });
      }

      toast({
        variant: "success",
        title: "Vehicle & Documents Submitted!",
        description: "Main Admin will verify your RC & DL (front + back) and approve your vehicle.",
      });
      reset({ vehicle_type: "car", registration_number: "" });
      setDocFiles({});
      lastAutoOpenedRef.current = "";
      setShowAdd(false);
      qc.invalidateQueries({ queryKey: ["my-vehicles", user.id] });
    } catch (err) {
      if (uploadedPaths.length > 0) {
        await supabase.storage
          .from("vehicle-documents")
          .remove(uploadedPaths.map((u) => u.path))
          .catch(() => {});
      }
      toast({ variant: "error", title: "Could not save vehicle", description: getErrorMessage(err) });
    } finally {
      setSavingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">My Vehicles</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Select vehicle type, enter registration number, and upload RC &amp; Driving License (front &amp; back) for Main Admin verification.
          </p>
        </div>
        <button type="button" onClick={() => setShowAdd(!showAdd)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Vehicle
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleSubmit(onAddVehicle)} className="card space-y-5 p-6">
          <div>
            <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Register a Vehicle</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Both sides (Front &amp; Back) of RC and Driving License must be uploaded before saving.
            </p>
          </div>

          {/* ONLY 2 Vehicle Options */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Vehicle Type
              </label>
              <select {...register("vehicle_type")} className="input-field mt-1">
                <option value="car">Car (max 3 seats default)</option>
                <option value="bike">Bike (1 pillion seat)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Registration Vehicle Number
              </label>
              <input
                {...regField}
                onChange={(e) => {
                  regField.onChange(e);
                  const clean = normalizeRegistrationNumber(e.target.value);
                  if (INDIAN_RTO_REGEX.test(clean) && lastAutoOpenedRef.current !== clean) {
                    lastAutoOpenedRef.current = clean;
                    copyText(clean);
                    window.open(VEHICLE_INFO_URL, "_blank", "noopener,noreferrer");
                  }
                }}
                className="input-field mt-1 font-mono uppercase"
                placeholder="MP09AB1234"
                autoCapitalize="characters"
              />
              {errors.registration_number && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.registration_number.message}
                </p>
              )}
              {isRegValid && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs dark:border-emerald-800/60 dark:bg-emerald-950/50">
                  <span className="font-medium text-emerald-800 dark:text-emerald-200">
                    Valid: <strong className="font-mono">{normalizedReg}</strong>
                  </span>
                  <a
                    href={VEHICLE_INFO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => openVehicleInfo(normalizedReg)}
                    className="inline-flex items-center gap-1 font-semibold text-navy-700 underline dark:text-navy-300"
                  >
                    Verify on VehicleInfo.app <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* 2 Documents x Both Sides (Front + Back) = 4 Mandatory Uploads */}
          <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-navy-800 dark:text-slate-100">
                  Mandatory Documents — RC &amp; Driving License (Both Sides)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Use Camera or upload Image/PDF (max 10 MB each). Ensure text is clear and readable.
                </p>
              </div>
              <span
                className={
                  allDocsSelected
                    ? "inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                }
              >
                {allDocsSelected && <CheckCircle2 className="h-3.5 w-3.5" />}
                {selectedDocCount}/4 Photos Ready
              </span>
            </div>

            {(["RC", "Driving License"] as const).map((groupName) => {
              const items = REQUIRED_DOCS.filter((d) => d.group === groupName);
              return (
                <div key={groupName} className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    {groupName === "RC" ? "1. Registration Certificate (RC)" : "2. Driving License (DL)"}
                  </h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {items.map((doc) => {
                      const file = docFiles[doc.type];
                      return (
                        <div
                          key={doc.type}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {doc.side} <span className="text-red-500">*</span>
                            </span>
                            {file && (
                              <button
                                type="button"
                                onClick={() => handleRemoveDoc(doc.type)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:underline dark:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" /> Remove
                              </button>
                            )}
                          </div>

                          {file ? (
                            <FilePreview file={file} />
                          ) : (
                            <p className="mt-2 rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-[11px] text-slate-500 dark:border-slate-600 dark:text-slate-400">
                              Upload {groupName} {doc.side}
                            </p>
                          )}

                          <div className="mt-3 flex gap-2">
                            <label className="btn-outline flex-1 cursor-pointer justify-center py-1.5 text-xs">
                              <Camera className="h-3.5 w-3.5" /> Camera
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                onChange={(e) => {
                                  handleSelectDoc(doc.type, e.target.files?.[0]);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                            <label className="btn-outline flex-1 cursor-pointer justify-center py-1.5 text-xs">
                              <ImagePlus className="h-3.5 w-3.5" /> Image
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                className="hidden"
                                onChange={(e) => {
                                  handleSelectDoc(doc.type, e.target.files?.[0]);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingAll || !allDocsSelected}
              className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {savingAll
                ? "Uploading & Saving..."
                : allDocsSelected
                ? "Save Vehicle & Submit for Approval"
                : `Upload All 4 Photos to Save (${selectedDocCount}/4)`}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAdd(false);
                setDocFiles({});
              }}
              className="btn-outline"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <CardSkeleton count={2} />
      ) : vehicles.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No vehicles registered yet"
          description="Add your bike or car with front & back photos of your RC and Driving License."
        />
      ) : (
        <div className="space-y-4">
          {vehicles.map((v) => (
            <VehicleCard key={v.id} vehicle={v} />
          ))}
        </div>
      )}
    </div>
  );
}
