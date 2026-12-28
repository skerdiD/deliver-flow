import * as r from "../../../shared/src/schemas/responses.js";
import type { Request, Response } from "express";
import * as data from "../services/client/portal/portal-data.js";
import * as api from "../services/client/portal/api.js";
import * as notifications from "../services/notifications/notification-service.js";
import * as mutations from "../services/notifications/mutations.js";
import { notificationIdSchema } from "../../../shared/src/schemas/notifications.js";
import { mutationResult } from "../lib/mutation-result.js";
import { readInput } from "../validation/input.js";
import * as schemas from "../validation/portal.js";

export async function overview(_request: Request, response: Response) {
  response.json(
    r.ClientPortalStateSchema.parse(await data.getClientPortalDashboardState()),
  );
}
export async function projects(_request: Request, response: Response) {
  response.json(
    r.ClientProjectSelectionSchema.parse(
      await data.getSelectedClientProject(
        readInput(response, schemas.projectSelection),
      ),
    ),
  );
}
export async function project(_request: Request, response: Response) {
  response.json(
    r.ClientPortalProjectSchema.parse(
      await api.getProject(
        readInput(response, schemas.projectParams).projectId,
        "detail",
      ),
    ),
  );
}
export async function files(_request: Request, response: Response) {
  response.json(
    r.ClientPortalProjectSchema.parse(
      await api.getProject(
        readInput(response, schemas.projectParams).projectId,
        "files",
      ),
    ),
  );
}
export async function feedback(_request: Request, response: Response) {
  response.json(
    r.ClientPortalProjectSchema.parse(
      await api.getProject(
        readInput(response, schemas.projectParams).projectId,
        "feedback",
      ),
    ),
  );
}
export async function payments(_request: Request, response: Response) {
  response.json(
    r.ClientPortalProjectSchema.parse(
      await api.getProject(
        readInput(response, schemas.projectParams).projectId,
        "payments",
      ),
    ),
  );
}
export async function approvals(_request: Request, response: Response) {
  response.json(
    r.ClientPortalProjectSchema.parse(
      await api.getProject(
        readInput(response, schemas.projectParams).projectId,
        "approvals",
      ),
    ),
  );
}
export async function sendFeedback(_request: Request, response: Response) {
  const d = readInput(response, schemas.feedbackInput);
  response.status(201).json(await api.sendFeedback(d.projectId, d));
}
export async function respondApproval(_request: Request, response: Response) {
  response.json(
    await api.respondApproval(readInput(response, schemas.approvalInput)),
  );
}
export async function listNotifications(_request: Request, response: Response) {
  response.json(
    r.NotificationListItemSchema.array().parse(
      await notifications.listNotificationsForCurrentUser(
        readInput(response, schemas.notificationLimit),
      ),
    ),
  );
}
export async function notificationCenter(
  _request: Request,
  response: Response,
) {
  response.json(
    r.NotificationCenterStateSchema.parse(
      await notifications.getNotificationCenterState(
        readInput(response, schemas.notificationLimit),
      ),
    ),
  );
}
export async function unreadCount(_request: Request, response: Response) {
  response.json({
    unreadCount: await notifications.countUnreadNotificationsForCurrentUser(),
  });
}
export async function readNotification(_request: Request, response: Response) {
  response.json(
    mutationResult(
      await mutations.markNotificationAsReadAction(
        readInput(response, notificationIdSchema),
      ),
    ),
  );
}
export async function readAll(_request: Request, response: Response) {
  response.json(await mutations.markAllNotificationsAsReadAction());
}
