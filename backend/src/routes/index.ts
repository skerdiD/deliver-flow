import { Router } from "express";
import { health } from "../controllers/health.js";
export function createRoutes() {
  const router = Router();
  router.get("/health", health);
  return router;
}
