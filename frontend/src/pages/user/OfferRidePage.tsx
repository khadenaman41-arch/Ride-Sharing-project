import { Link, useNavigate } from "react-router-dom";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { AlertCircle, Plus, Send, Trash2 } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import { offerRideSchema } from "../../schemas";
import { getMyVehicles, publishRideWithStops } from "../../services/api";
import { LocationInput } from "../../components/maps/LocationInput";
import { getErrorMessage } from "../../lib/utils";

type OfferRideValues = z.infer<typeof offerRideSchema>;

export function OfferRidePage() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const { data: vehicles = [] } = useQuery({
    queryKey: ["my-vehicles", user?.id],
    queryFn: () => getMyVehicles(user!.id),
    enabled: Boolean(user?.id),
  });

  const verifiedVehicles = vehicles.filter((v) => v.verification_status === "verified" && v.is_active);
  const isProfileVerified = profile?.verification_status === "verified";

  const {
    register,
    control,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OfferRideValues>({
    resolver: zodResolver(offerRideSchema),
    defaultValues: {
      origin_name: "Vijay Nagar, Indore",
      origin_lat: 22.7533,
      origin_lng: 75.8937,
      destination_name: "Super Corridor, Indore",
      destination_lat: 22.7712,
      destination_lng: 75.8095,
      total_seats: 1,
      price_per_seat: 50,
      luggage_policy: "Small backpack allowed",
      helmet_provided: false,
      stops: [],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "stops" });
  const selectedVehicleId = watch("vehicle_id");
  const selectedVehicle = verifiedVehicles.find((v) => v.id === selectedVehicleId);

  const submitRide = async (values: OfferRideValues, status: "draft" | "active") => {
    try {
      const departureIso = new Date(`${values.departure_date}T${values.departure_time}:00`).toISOString();
      await publishRideWithStops({
        vehicle_id: values.vehicle_id,
        origin_name: values.origin_name,
        origin_lat: values.origin_lat,
        origin_lng: values.origin_lng,
        destination_name: values.destination_name,
        destination_lat: values.destination_lat,
        destination_lng: values.destination_lng,
        pickup_location: values.pickup_location,
        departure_at: departureIso,
        total_seats: selectedVehicle?.vehicle_type === "bike" ? 1 : values.total_seats,
        price_per_seat: values.price_per_seat,
        luggage_policy: values.luggage_policy,
        instructions: values.instructions,
        helmet_provided: values.helmet_provided,
        estimated_duration_mins: values.estimated_duration_mins,
        status,
        stops: values.stops.map((s, idx) => ({ ...s, stop_order: idx + 1 })),
      });

      toast({
        variant: "success",
        title: status === "active" ? "Ride Published!" : "Draft Saved",
        description: "Passengers can now discover your journey in Find Ride.",
      });
      navigate("/dashboard/my-rides");
    } catch (err) {
      toast({ variant: "error", title: "Could not save ride", description: getErrorMessage(err) });
    }
  };

  if (!isProfileVerified || verifiedVehicles.length === 0) {
    return (
      <div className="card p-8 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-3 text-xl font-bold text-navy-800">Verification Required to Publish Rides</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          Only verified users with an admin-verified bike or car can publish journeys on SafarSaathi.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {!isProfileVerified && (
            <Link to="/dashboard/profile" className="btn-outline">
              Complete Profile
            </Link>
          )}
          <Link to="/dashboard/vehicles" className="btn-primary">
            Manage Vehicles & Documents
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-6 sm:p-8">
      <h1 className="text-2xl font-bold text-navy-800">Offer a Ride</h1>
      <p className="mt-1 text-sm text-slate-600">
        Publish your upcoming intercity trip and share travel expenses fairly.
      </p>

      <form
        onSubmit={handleSubmit((vals) => submitRide(vals, "active"))}
        className="mt-6 space-y-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <LocationInput
            label="Starting City / Origin"
            value={watch("origin_name")}
            placeholder="Indore"
            onTextChange={(t) => setValue("origin_name", t)}
            onSelect={(loc) => {
              setValue("origin_name", loc.name);
              setValue("origin_lat", loc.lat);
              setValue("origin_lng", loc.lng);
            }}
          />
          <LocationInput
            label="Destination City"
            value={watch("destination_name")}
            placeholder="Bhopal"
            onTextChange={(t) => setValue("destination_name", t)}
            onSelect={(loc) => {
              setValue("destination_name", loc.name);
              setValue("destination_lat", loc.lat);
              setValue("destination_lng", loc.lng);
            }}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="block text-sm font-medium text-slate-700">Exact Pickup Landmark</label>
            <input {...register("pickup_location")} className="input-field mt-1" placeholder="Vijay Nagar Square" />
            {errors.pickup_location && (
              <p className="mt-1 text-xs text-red-600">{errors.pickup_location.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Departure Date</label>
            <input type="date" {...register("departure_date")} className="input-field mt-1" />
            {errors.departure_date && (
              <p className="mt-1 text-xs text-red-600">{errors.departure_date.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Departure Time</label>
            <input type="time" {...register("departure_time")} className="input-field mt-1" />
            {errors.departure_time && (
              <p className="mt-1 text-xs text-red-600">{errors.departure_time.message}</p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-slate-700">Verified Vehicle</label>
            <select
              {...register("vehicle_id")}
              onChange={(e) => {
                setValue("vehicle_id", e.target.value);
                const v = verifiedVehicles.find((item) => item.id === e.target.value);
                if (v) {
                  setValue("total_seats", v.vehicle_type === "bike" ? 1 : Math.min(3, v.max_passenger_capacity));
                }
              }}
              className="input-field mt-1"
            >
              <option value="">Select vehicle</option>
              {verifiedVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.vehicle_type.toUpperCase()} · {v.manufacturer} {v.model} ({v.registration_number})
                </option>
              ))}
            </select>
            {errors.vehicle_id && <p className="mt-1 text-xs text-red-600">{errors.vehicle_id.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Available Seats</label>
            <input
              type="number"
              min={1}
              max={selectedVehicle?.max_passenger_capacity ?? 6}
              disabled={selectedVehicle?.vehicle_type === "bike"}
              {...register("total_seats")}
              className="input-field mt-1"
            />
            {selectedVehicle?.vehicle_type === "bike" && (
              <p className="mt-1 text-xs text-emerald-700">Bike rides allow 1 pillion passenger.</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Price Per Passenger (₹)</label>
            <input type="number" min={10} {...register("price_per_seat")} className="input-field mt-1" />
            {errors.price_per_seat && (
              <p className="mt-1 text-xs text-red-600">{errors.price_per_seat.message}</p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Luggage Restrictions</label>
            <input {...register("luggage_policy")} className="input-field mt-1" />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input type="checkbox" {...register("helmet_provided")} className="h-4 w-4 rounded border-slate-300" />
              Extra ISI helmet provided (for bike rides)
            </label>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Additional Travel Instructions</label>
          <textarea
            rows={2}
            {...register("instructions")}
            className="input-field mt-1"
            placeholder="No smoking, punctual departure, preferred UPI/cash split..."
          />
        </div>

        {/* Intermediate Stops */}
        <div className="rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-navy-800">Intermediate Stops in Indore / Route (Optional)</h3>
              <p className="text-xs text-slate-500">Helps passengers along your Indore or highway route match with your ride.</p>
            </div>
            <button
              type="button"
              onClick={() =>
                append({ location_name: "MR-10 / Radisson, Indore", lat: 22.751, lng: 75.9012, price_from_origin: 30 })
              }
              className="btn-outline py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add Stop
            </button>
          </div>

          {fields.length > 0 && (
            <div className="mt-4 space-y-3">
              {fields.map((field, index) => (
                <div key={field.id} className="grid items-end gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-4">
                  <LocationInput
                    label={`Stop ${index + 1}`}
                    value={watch(`stops.${index}.location_name`)}
                    placeholder="Palasia, Indore"
                    onTextChange={(t) => setValue(`stops.${index}.location_name`, t)}
                    onSelect={(loc) => {
                      setValue(`stops.${index}.location_name`, loc.name);
                      setValue(`stops.${index}.lat`, loc.lat);
                      setValue(`stops.${index}.lng`, loc.lng);
                    }}
                  />
                  <div>
                    <label className="block text-xs font-semibold text-slate-600">Offset (mins)</label>
                    <input
                      type="number"
                      {...register(`stops.${index}.estimated_arrival_offset_mins`)}
                      className="input-field mt-1"
                      placeholder="45"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600">Fare from Origin (₹)</label>
                    <input
                      type="number"
                      {...register(`stops.${index}.price_from_origin`)}
                      className="input-field mt-1"
                      placeholder="120"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="btn-outline text-red-600"
                  >
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={isSubmitting} className="btn-secondary px-6">
            <Send className="h-4 w-4" />
            {isSubmitting ? "Publishing..." : "Publish Ride"}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit((vals) => submitRide(vals, "draft"))}
            className="btn-outline"
          >
            Save as Draft
          </button>
        </div>
      </form>
    </div>
  );
}
