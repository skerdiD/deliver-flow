import { Router } from "express";
import { health } from "../controllers/health.js";
import { authRoutes } from "./auth.js";
import { adminReadRoutes } from "./admin-reads.js";
import { adminMutationRoutes } from "./admin-mutations.js";
import { portalRoutes } from "./portal.js";
import { fileRoutes } from "./files.js";
import { paymentNotifications } from "../controllers/cron.js";
export function createRoutes() {
  const router = Router();
  router.get("/health", health);
  router.get("/internal/notifications/payments", paymentNotifications);
  router.post("/internal/notifications/payments", paymentNotifications);
  router.use(authRoutes());
  router.use(fileRoutes());
  router.use("/admin", adminReadRoutes());
  router.use("/admin", adminMutationRoutes());
  router.use(portalRoutes());
  return router;
}
