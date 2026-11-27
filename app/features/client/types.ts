import type { ReactNode } from "react";
import { Ionicons } from "@expo/vector-icons";

export type ShipmentStatusTone = "neutral" | "active" | "success" | "warning" | "danger";

export type ShipmentRecord = {
  id: string;
  serviceNumber: string;
  title: string;
  description?: string | null;
  referenceNumber?: string | null;
  statusCode: string;
  priorityCode: string;
  createdAt?: string | null;
  dueAt?: string | null;
  scheduledFor?: string | null;
  pickupAddress?: string | null;
  destinationAddress?: string | null;
  pickupLatitude?: string | number | null;
  pickupLongitude?: string | number | null;
  destinationLatitude?: string | number | null;
  destinationLongitude?: string | number | null;
  totalWeightKg?: string | number | null;
  packageCount?: number | null;
  clientCompany?: {
    id?: string;
    legalName?: string | null;
    tradeName?: string | null;
    contactPhone?: string | null;
    address?: string | null;
  } | null;
  destinationEntity?: {
    name?: string | null;
    entityType?: string | null;
    address?: string | null;
  } | null;
  serviceType?: {
    id?: number | null;
    code?: string | null;
    name?: string | null;
    requiresEvidence?: boolean | null;
    requiresSignature?: boolean | null;
    requiresLocation?: boolean | null;
  } | null;
  currentAssignment?: {
    id: string;
    assignmentStatus?: string | null;
    employee?: {
      employeeCode?: string | null;
      assignedVehicle?: {
        plate?: string | null;
        type?: string | null;
        brand?: string | null;
        model?: string | null;
        vehicleType?: string | null;
      } | null;
      user?: {
        name?: string | null;
        email?: string | null;
      } | null;
      person?: {
        phone?: string | null;
        documentNumber?: string | null;
      } | null;
    } | null;
  } | null;
  vehicle?: {
    plate?: string | null;
    type?: string | null;
    brand?: string | null;
    model?: string | null;
    vehicleType?: string | null;
  } | null;
};

export type TimelineEvent = {
  id: string;
  eventType?: string | null;
  title?: string | null;
  description?: string | null;
  notes?: string | null;
  createdAt?: string | null;
};

export type EvidenceRecord = {
  id: string;
  evidenceType?: string | null;
  notes?: string | null;
  fileUrl?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  createdAt?: string | null;
};

export type AttachmentRecord = {
  id: string;
  originalName?: string | null;
  documentCategoryCode?: string | null;
  notes?: string | null;
  createdAt?: string | null;
};

export type ClientMenuItem = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  href?: string;
  disabled?: boolean;
};

export type ActionCardItem = {
  title: string;
  copy: string;
  icon: keyof typeof Ionicons.glyphMap;
  action?: ReactNode;
  onPress?: () => void;
};

export type ShipmentFilter = "all" | "active" | "finished";
