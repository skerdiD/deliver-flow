import { Router } from "express";
import * as c from "../controllers/admin-reads.js";
import * as s from "../validation/admin-reads.js";
import { validateInput } from "../validation/input.js";
import { requireMember } from "../middleware/membership.js";
export function adminReadRoutes() {
  const router = Router();
  router.use(requireMember("owner"));
  router.get("/clients", validateInput(s.clientsSchema, "query"), c.clients);
  router.get(
    "/clients/:clientId",
    validateInput(s.clientSchema, "query"),
    c.client,
  );
  router.get(
    "/invitations",
    validateInput(s.invitationsSchema, "query"),
    c.invitations,
  );
  router.get("/projects", validateInput(s.projectsSchema, "query"), c.projects);
  router.get(
    "/projects/client-options",
    validateInput(s.projectClientOptionsSchema, "query"),
    c.projectClientOptions,
  );
  router.get(
    "/projects/quick-actions",
    validateInput(s.quickProjectsSchema, "query"),
    c.quickProjects,
  );
  router.get(
    "/projects/:projectId",
    validateInput(s.projectSchema, "query"),
    c.project,
  );
  router.get(
    "/dashboard",
    validateInput(s.dashboardSchema, "query"),
    c.dashboard,
  );
  router.get(
    "/analytics",
    validateInput(s.analyticsSchema, "query"),
    c.analytics,
  );
  router.get("/notes", validateInput(s.notesSchema, "query"), c.notes);
  router.get(
    "/milestones",
    validateInput(s.milestonesSchema, "query"),
    c.milestones,
  );
  router.get("/tasks", validateInput(s.tasksSchema, "query"), c.tasks);
  router.get("/feedback", validateInput(s.feedbackSchema, "query"), c.feedback);
  router.get("/payments", validateInput(s.paymentsSchema, "query"), c.payments);
  router.get("/files", validateInput(s.filesSchema, "query"), c.files);
  router.get(
    "/approvals",
    validateInput(s.approvalsSchema, "query"),
    c.approvals,
  );
  router.get("/settings", validateInput(s.settingsSchema, "query"), c.settings);
  router.get(
    "/settings/workspace",
    validateInput(s.workspaceSettingsSchema, "query"),
    c.workspaceSettings,
  );
  router.get(
    "/settings/team",
    validateInput(s.teamSettingsSchema, "query"),
    c.teamSettings,
  );
  return router;
}
