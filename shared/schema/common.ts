import { timestamp } from "drizzle-orm/mysql-core";

export const UUID_LENGTH = 36;

export const SERVICE_PRIORITY_VALUES = ["low", "medium", "high", "urgent"] as const;
export const SERVICE_TASK_TYPE_VALUES = ["procedure", "delivery", "pickup", "documentation", "other"] as const;
export const SERVICE_TASK_STATUS_VALUES = ["pending", "assigned", "in_progress", "completed", "incident", "cancelled"] as const;
export const DESTINATION_ENTITY_TYPE_VALUES = [
  "court",
  "tribunal",
  "notary",
  "chamber_of_commerce",
  "public_entity",
  "private_office",
] as const;
export const EMPLOYMENT_STATUS_VALUES = ["active", "inactive", "suspended"] as const;
export const DISPATCH_AVAILABILITY_VALUES = ["available", "paused", "offline"] as const;
export const VEHICLE_TYPE_VALUES = ["motorcycle", "car", "van", "truck", "bicycle", "other"] as const;
export const VEHICLE_STATUS_VALUES = ["available", "assigned", "maintenance", "inactive"] as const;
export const VEHICLE_ASSIGNMENT_STATUS_VALUES = ["active", "released"] as const;
export const CLIENT_ACCOUNT_STATUS_VALUES = [
  "pending_verification",
  "active",
  "suspended",
  "rejected",
] as const;
export const CLIENT_ONBOARDING_SOURCE_VALUES = ["self_service", "invited", "internal"] as const;
export const CLIENT_ONBOARDING_REQUEST_STATUS_VALUES = [
  "pending_email_verification",
  "email_verified",
  "under_review",
  "approved",
  "rejected",
  "duplicate",
] as const;
export const EMAIL_VERIFICATION_PURPOSE_VALUES = ["company_onboarding_email"] as const;
export const ASSIGNMENT_STATUS_VALUES = [
  "assigned",
  "accepted",
  "in_progress",
  "completed",
  "cancelled",
  "rejected",
] as const;
export const EVIDENCE_TYPE_VALUES = [
  "photo",
  "signature",
  "attachment",
  "receipt",
  "location_checkin",
  "observation",
] as const;
export const INCIDENT_SEVERITY_VALUES = ["low", "medium", "high", "critical"] as const;
export const LOCATION_SOURCE_VALUES = ["gps", "manual", "network"] as const;
export const ASSIGNMENT_HOLD_STATUS_VALUES = ["active", "expired", "confirmed", "cancelled"] as const;
export const ROUTE_STOP_TYPE_VALUES = ["pickup", "delivery"] as const;
export const ROUTE_STOP_STATUS_VALUES = ["pending", "in_progress", "arrived", "completed", "skipped", "failed"] as const;
export const DISPATCH_LOG_OUTCOME_VALUES = ["candidate", "rejected", "recommended", "held", "confirmed", "failed"] as const;
export const CLIENT_PAYMENT_METHOD_TYPE_VALUES = ["cash", "bank_transfer", "monthly_contract", "other"] as const;

export const PACKAGE_STATUS_VALUES = [
  "received",
  "needs_review",
  "ready",
  "assigned",
  "out_for_delivery",
  "delivered",
  "failed",
  "returned_to_warehouse",
  "rescheduled",
  "returned_to_xcargo",
] as const;
export const PACKAGE_BATCH_STATUS_VALUES = ["open", "planning", "dispatched", "closed"] as const;
export const GEOCODE_QUALITY_VALUES = ["exact", "interpolated", "low", "outside_area", "failed", "manual"] as const;
export const PACKAGE_BATCH_SOURCE_VALUES = ["file", "manual", "xcargo_api"] as const;

export const DELIVERY_ROUTE_STATUS_VALUES = ["draft", "published", "in_progress", "completed"] as const;
export const DELIVERY_STOP_STATUS_VALUES = ["pending", "arrived", "completed", "failed", "skipped"] as const;

export type PackageStatus = (typeof PACKAGE_STATUS_VALUES)[number];
export type DeliveryRouteStatus = (typeof DELIVERY_ROUTE_STATUS_VALUES)[number];
export type DeliveryStopStatus = (typeof DELIVERY_STOP_STATUS_VALUES)[number];
export type VehicleType = (typeof VEHICLE_TYPE_VALUES)[number];
export type GeocodeQuality = (typeof GEOCODE_QUALITY_VALUES)[number];

export const lifecycleDates = {
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
};
