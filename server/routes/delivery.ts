import { Router } from "express";
import { authenticate, requirePermission } from "../auth.js";
import { courierDeliveryController } from "../controllers/courier-delivery.controller.js";
import { deliveryController } from "../controllers/delivery.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import { employeeLocationSchema } from "../validators/dispatch.validators.js";
import { closeBatchSchema, closingReceivedSchema, finishRouteSchema, closeStopSchema, idParamsSchema, manualRouteSchema, moveStopSchema, planRoutesSchema, reorderStopsSchema, warehouseSchema } from "../validators/delivery.validators.js";

const router = Router();
const canPlan = [authenticate, requirePermission("delivery_routes.plan")];
const canPublish = [authenticate, requirePermission("delivery_routes.publish")];
const withId = validate(idParamsSchema, "params");

router.get("/warehouse", ...canPlan, asyncHandler(deliveryController.getWarehouse));
router.put("/warehouse", authenticate, requirePermission("warehouses.manage"), validate(warehouseSchema), asyncHandler(deliveryController.saveWarehouse));
router.get("/delivery/collaborators", ...canPlan, asyncHandler(deliveryController.listCollaborators));
router.get("/package-batches/:id/closing", ...canPublish, withId, asyncHandler(deliveryController.closingPreview));
router.post("/package-batches/:id/closing/received", ...canPublish, withId, validate(closingReceivedSchema), asyncHandler(deliveryController.closingReceived));
router.post("/package-batches/:id/closing/close", ...canPublish, withId, validate(closeBatchSchema), asyncHandler(deliveryController.closingClose));
router.get("/package-batches/:id/board", ...canPlan, withId, asyncHandler(deliveryController.board));
router.get("/package-batches/:id/xcargo-report", ...canPlan, withId, asyncHandler(deliveryController.xcargoReport));
router.get("/package-batches/:id/delivery-routes", ...canPlan, withId, asyncHandler(deliveryController.listRoutes));
router.post("/package-batches/:id/delivery-routes/plan", ...canPlan, withId, validate(planRoutesSchema), asyncHandler(deliveryController.plan));
router.post("/package-batches/:id/delivery-routes/manual", ...canPlan, withId, validate(manualRouteSchema), asyncHandler(deliveryController.createManual));
router.post("/package-batches/:id/delivery-routes/publish", ...canPublish, withId, asyncHandler(deliveryController.publishAll));
router.post("/delivery-route-stops/:id/move", ...canPlan, withId, validate(moveStopSchema), asyncHandler(deliveryController.moveStop));
router.put("/delivery-routes/:id/order", ...canPlan, withId, validate(reorderStopsSchema), asyncHandler(deliveryController.reorder));
router.post("/delivery-routes/:id/publish", ...canPublish, withId, asyncHandler(deliveryController.publish));
router.post("/delivery-routes/:id/finish", ...canPublish, withId, validate(finishRouteSchema), asyncHandler(deliveryController.finish));
router.post("/delivery-routes/:id/unpublish", ...canPublish, withId, asyncHandler(deliveryController.unpublish));

// Courier side: their own trips only (the controller takes the employee from the session).
const ownTrips = [authenticate, requirePermission("delivery_routes.view_own")];
router.get("/delivery/my-routes", ...ownTrips, asyncHandler(courierDeliveryController.myRoutes));
router.get("/delivery/my-routes/:id/path", ...ownTrips, withId, asyncHandler(courierDeliveryController.path));
router.post("/delivery/my-routes/:id/start", ...ownTrips, withId, asyncHandler(courierDeliveryController.start));
// No photo upload: Xcargo Driver takes the delivery photo and signature (§5.10), so this app keeps no ID images.
router.post("/delivery/my-location", ...ownTrips, validate(employeeLocationSchema), asyncHandler(courierDeliveryController.myLocation));
router.post("/delivery/my-stops/:id/close", ...ownTrips, withId, validate(closeStopSchema), asyncHandler(courierDeliveryController.closeStop));

export default router;

