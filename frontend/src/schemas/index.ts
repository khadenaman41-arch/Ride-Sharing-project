import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signupSchema = z
  .object({
    full_name: z.string().trim().min(2, "Full name must be at least 2 characters"),
    email: z.string().email("Enter a valid email address"),
    city: z.string().trim().min(2, "Enter your city"),
    phone: z
      .string()
      .trim()
      .regex(/^(\+91)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required"),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number")
    .or(z.literal("")),
  city: z.string().trim().min(2, "City is required"),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional().nullable(),
  date_of_birth: z.string().optional().nullable(),
  bio: z.string().max(500, "Bio cannot exceed 500 characters").optional().nullable(),
});

export const vehicleSchema = z
  .object({
    vehicle_type: z.enum(["bike", "car"]),
    registration_number: z
      .string()
      .trim()
      .min(6, "Enter valid registration number (e.g., MP09AB1234)")
      .max(15),
    manufacturer: z.string().trim().min(2, "Manufacturer is required"),
    model: z.string().trim().min(1, "Model is required"),
    color: z.string().trim().optional(),
    year: z.coerce.number().int().min(1995).max(new Date().getFullYear() + 1).optional(),
    max_passenger_capacity: z.coerce.number().int().min(1).max(6),
    insurance_policy_number: z.string().trim().optional(),
    insurance_expiry: z.string().optional(),
  })
  .refine(
    (data) => (data.vehicle_type === "bike" ? data.max_passenger_capacity === 1 : true),
    {
      message: "Bikes can carry at most 1 passenger seat",
      path: ["max_passenger_capacity"],
    },
  );

export const rideStopSchema = z.object({
  location_name: z.string().trim().min(2, "Stop name is required"),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  estimated_arrival_offset_mins: z.coerce.number().int().min(1).optional(),
  price_from_origin: z.coerce.number().min(0).optional(),
});

export const offerRideSchema = z
  .object({
    vehicle_id: z.string().uuid("Select a verified vehicle"),
    origin_name: z.string().trim().min(2, "Origin is required"),
    origin_lat: z.coerce.number().min(-90).max(90),
    origin_lng: z.coerce.number().min(-180).max(180),
    destination_name: z.string().trim().min(2, "Destination is required"),
    destination_lat: z.coerce.number().min(-90).max(90),
    destination_lng: z.coerce.number().min(-180).max(180),
    pickup_location: z.string().trim().min(3, "Pickup landmark is required"),
    departure_date: z.string().min(1, "Departure date is required"),
    departure_time: z.string().min(1, "Departure time is required"),
    total_seats: z.coerce.number().int().min(1).max(6),
    payment_mode: z.enum(["expense_share", "no_payment"]).default("expense_share"),
    price_per_seat: z.coerce.number().min(0).max(50000),
    estimated_duration_mins: z.coerce.number().int().min(10).optional(),
    luggage_policy: z.string().trim().min(2),
    helmet_provided: z.boolean().default(false),
    instructions: z.string().max(1000).optional(),
    stops: z.array(rideStopSchema).default([]),
  })
  .refine(
    (data) => data.payment_mode === "no_payment" || data.price_per_seat >= 10,
    {
      message: "Minimum ₹10 per seat for expense sharing (or choose No Payment mode)",
      path: ["price_per_seat"],
    },
  );

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  phone: z.string().trim().min(8, "Valid phone number is required"),
  relationship: z.string().trim().min(2, "Relationship is required"),
  is_primary: z.boolean().default(false),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

export const reportSchema = z.object({
  reason: z.string().trim().min(3, "Select or enter a reason"),
  details: z.string().max(2000).optional(),
});
