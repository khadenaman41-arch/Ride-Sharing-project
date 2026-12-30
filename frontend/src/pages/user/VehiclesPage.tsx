import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Bike, Car, ExternalLink, FileText, Plus, Upload } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import { vehicleSchema } from "../../schemas";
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

function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [uploadingDoc, setUploadingDoc] = useState<VehicleDocType | null>(null);

  const { data: docs = [] } = useQuery({
    queryKey: ["vehicle-docs", vehicle.id],
    queryFn: () => getVehicleDocuments(vehicle.id),
  });

  const handleUploadDoc = async (docType: VehicleDocType, file: File) => {
    if (!user) return;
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
      toast({ variant: "success", title: `${docType.toUpperCase()} uploaded for verification` });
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

  const requiredDocs: Array<{ type: VehicleDocType; label: string }> = [
    { type: "rc", label: "Registration Certificate (RC)" },
    { type: "insurance", label: "Valid Insurance" },
    { type: "driving_license", label: "Driving License" },
  ];

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-navy-50 p-3 text-navy-700 dark:bg-navy-900/60 dark:text-navy-300">
            {vehicle.vehicle_type === "bike" ? <Bike className="h-6 w-6" /> : <Car className="h-6 w-6" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-navy-800 dark:text-slate-100">
                {vehicle.manufacturer} {vehicle.model}
              </h3>
              <StatusPill status={vehicle.verification_status} />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Reg: <strong className="text-slate-800 dark:text-slate-200">{vehicle.registration_number}</strong> · Max seats:{" "}
              {vehicle.max_passenger_capacity}
            </p>
            {vehicle.rejection_reason && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">Note: {vehicle.rejection_reason}</p>
            )}
          </div>
        </div>
      </div>

      {/* Private Documents Upload */}
      <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Verification Documents (Private & Encrypted)
        </h4>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {requiredDocs.map((d) => {
            const existing = docs.find((doc) => doc.doc_type === d.type);
            return (
              <div key={d.type} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{d.label}</span>
                  {existing && <StatusPill status={existing.verification_status} />}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <label className="btn-outline flex-1 cursor-pointer py-1.5 text-xs">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingDoc === d.type ? "Uploading..." : existing ? "Replace" : "Upload"}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadDoc(d.type, f);
                      }}
                    />
                  </label>
                  {existing && (
                    <button
                      type="button"
                      onClick={() => handleViewDoc(existing.storage_path)}
                      className="rounded-lg border border-slate-200 p-1.5 text-navy-700 hover:bg-slate-50 dark:border-slate-700 dark:text-navy-300 dark:hover:bg-slate-800"
                      title="View document"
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

  const { data: vehicles = [], isLoading } = useQuery({
    queryKey: ["my-vehicles", user?.id],
    queryFn: () => getMyVehicles(user!.id),
    enabled: Boolean(user?.id),
  });

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: {
      vehicle_type: "car",
      max_passenger_capacity: 3,
    },
  });

  const vehicleType = watch("vehicle_type");

  const onAddVehicle = async (values: VehicleFormValues) => {
    if (!user) return;
    const { error } = await supabase.from("vehicles").insert({
      owner_id: user.id,
      vehicle_type: values.vehicle_type,
      registration_number: values.registration_number,
      manufacturer: values.manufacturer,
      model: values.model,
      color: values.color || null,
      year: values.year || null,
      max_passenger_capacity: values.vehicle_type === "bike" ? 1 : values.max_passenger_capacity,
      insurance_policy_number: values.insurance_policy_number || null,
      insurance_expiry: values.insurance_expiry || null,
    });

    if (error) {
      toast({ variant: "error", title: "Could not add vehicle", description: error.message });
      return;
    }

    toast({
      variant: "success",
      title: "Vehicle added!",
      description: "Upload RC, Insurance, and Driving License for admin verification.",
    });
    reset();
    setShowAdd(false);
    qc.invalidateQueries({ queryKey: ["my-vehicles", user.id] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">My Vehicles</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Add your bike or car and upload required documents to publish rides.
          </p>
        </div>
        <button type="button" onClick={() => setShowAdd(!showAdd)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Vehicle
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleSubmit(onAddVehicle)} className="card space-y-4 p-6">
          <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Register a Vehicle</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Vehicle Type</label>
              <select
                {...register("vehicle_type")}
                onChange={(e) => {
                  const val = e.target.value as "bike" | "car";
                  setValue("vehicle_type", val);
                  setValue("max_passenger_capacity", val === "bike" ? 1 : 3);
                }}
                className="input-field mt-1"
              >
                <option value="car">Car (1–6 seats)</option>
                <option value="bike">Bike (1 pillion seat)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Registration Number</label>
              <input {...register("registration_number")} className="input-field mt-1" placeholder="MP09AB1234" />
              {errors.registration_number && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.registration_number.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Passenger Seats</label>
              <input
                type="number"
                disabled={vehicleType === "bike"}
                min={1}
                max={vehicleType === "bike" ? 1 : 6}
                {...register("max_passenger_capacity")}
                className="input-field mt-1"
              />
              {errors.max_passenger_capacity && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.max_passenger_capacity.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Manufacturer</label>
              <input {...register("manufacturer")} className="input-field mt-1" placeholder="Maruti Suzuki" />
              {errors.manufacturer && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.manufacturer.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Model</label>
              <input {...register("model")} className="input-field mt-1" placeholder="Baleno" />
              {errors.model && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.model.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Color</label>
              <input {...register("color")} className="input-field mt-1" placeholder="Silver" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Insurance Policy #</label>
              <input {...register("insurance_policy_number")} className="input-field mt-1" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Insurance Expiry</label>
              <input type="date" {...register("insurance_expiry")} className="input-field mt-1" />
            </div>
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={isSubmitting} className="btn-secondary">
              {isSubmitting ? "Saving..." : "Save Vehicle"}
            </button>
            <button type="button" onClick={() => setShowAdd(false)} className="btn-outline">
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
          description="Add your bike or car and upload verification documents to start offering rides."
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
