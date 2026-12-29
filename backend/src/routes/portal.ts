import { Router } from "express";
import * as c from "../controllers/portal.js";
import * as s from "../validation/portal.js";
import { notificationIdSchema } from "../../../shared/src/schemas/notifications.js";
import { validateInput } from "../validation/input.js";
import { requireMember } from "../middleware/membership.js";

export function portalRoutes() {
  const router = Router();
  router.get("/client/overview", requireMember("client"), c.overview);
  router.get(
    "/client/projects",
    requireMember("client"),
    validateInput(s.projectSelection, "query"),
    c.projects,
  );
  router.get(
    "/client/projects/:projectId",
    requireMember("client"),
    validateInput(s.projectParams, "query"),
    c.project,
  );
  router.get(
    "/client/projects/:projectId/files",
    requireMember("client"),
    validateInput(s.projectParams, "query"),
    c.files,
  );
  router.get(
    "/client/projects/:projectId/feedback",
    requireMember("client"),
    validateInput(s.projectParams, "query"),
    c.feedback,
  );
  router.get(
    "/client/projects/:projectId/payments",
    requireMember("client"),
    validateInput(s.projectParams, "query"),
    c.payments,
  );
  router.get(
    "/client/projects/:projectId/approvals",
    requireMember("client"),
    validateInput(s.projectParams, "query"),
    c.approvals,
  );
  router.post(
    "/client/projects/:projectId/feedback",
    requireMember("client"),
    validateInput(s.feedbackInput, "body", s.feedbackValidationMessage),
    c.sendFeedback,
  );
  router.post(
    "/client/projects/:projectId/approvals/:approvalId/response",
    requireMember("client"),
    validateInput(s.approvalInput, "body", s.approvalValidationMessage),
    c.respondApproval,
  );
  router.get(
    "/notifications",
    requireMember(),
    validateInput(s.notificationLimit, "query"),
    c.listNotifications,
  );
  router.get("/notifications/count", requireMember(), c.unreadCount);
  router.get(
    "/notifications/center",
    requireMember(),
    validateInput(s.notificationLimit, "query"),
    c.notificationCenter,
  );
  router.post(
    "/notifications/:notificationId/read",
    requireMember(),
    validateInput(
      notificationIdSchema.describe("Notification request is invalid."),
    ),
    c.readNotification,
  );
  router.post("/notifications/read-all", requireMember(), c.readAll);
  return router;
}
