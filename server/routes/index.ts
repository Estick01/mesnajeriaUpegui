import type { Express } from "express";
import authRoutes from "./auth.js";
import clientCompaniesRoutes from "./client-companies.js";
import clientProfileRoutes from "./client-profile.js";
import dashboardRoutes from "./dashboard.js";
import deliveryRoutes from "./delivery.js";
import dispatchRoutes from "./dispatch.js";
import destinationEntitiesRoutes from "./destination-entities.js";
import employeesRoutes from "./employees.js";
import healthRoutes from "./health.js";
import locationsRoutes from "./locations.js";
import onboardingRoutes from "./onboarding.js";
import packagesRoutes from "./packages.js";
import pricingSettingsRoutes from "./pricing-settings.js";
import serviceTypesRoutes from "./service-types.js";
import servicesRoutes from "./services.js";
import vehiclesRoutes from "./vehicles.js";

export function registerAppRoutes(app: Express): void {
  app.use("/", healthRoutes);
  app.use("/api", authRoutes);
  app.use("/api", clientProfileRoutes);
  app.use("/api", onboardingRoutes);
  app.use("/api", employeesRoutes);
  app.use("/api", clientCompaniesRoutes);
  app.use("/api", destinationEntitiesRoutes);
  app.use("/api", pricingSettingsRoutes);
  app.use("/api", serviceTypesRoutes);
  app.use("/api", servicesRoutes);
  app.use("/api", vehiclesRoutes);
  app.use("/api", dashboardRoutes);
  app.use("/api", dispatchRoutes);
  app.use("/api", packagesRoutes);
  app.use("/api", deliveryRoutes);
  app.use("/api", locationsRoutes);
}

