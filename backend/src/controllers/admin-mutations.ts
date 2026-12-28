import type { Request, Response } from "express";
import * as c from "../services/admin/clients/mutations.js";
import * as i from "../services/admin/clients/invite-mutations.js";
import * as p from "../services/admin/projects/mutations.js";
import * as o from "../services/admin/operations/mutations.js";
import * as n from "../services/admin/notes/mutations.js";
import { readInput, storedId } from "../validation/input.js";
import { mutationResult } from "../lib/mutation-result.js";
import * as s from "../validation/admin.js";
export async function createClient(_request: Request, response: Response) {
  const d = readInput(response, s.createClientSchema);
  const result = mutationResult(await c.createClientAction(d));
  response.status(201).json(result);
}
export async function updateClient(_request: Request, response: Response) {
  const d = readInput(response, s.updateClientSchema);
  const result = mutationResult(
    await c.updateClientAction(storedId(d.clientId), d),
  );
  response.status(200).json(result);
}
export async function archiveClient(_request: Request, response: Response) {
  const d = readInput(response, s.archiveClientSchema);
  const result = mutationResult(
    await c.archiveClientAction(storedId(d.clientId)),
  );
  response.status(200).json(result);
}
export async function deleteClient(_request: Request, response: Response) {
  const d = readInput(response, s.deleteClientSchema);
  const result = mutationResult(
    await c.deleteClientAction(storedId(d.clientId)),
  );
  response.status(200).json(result);
}
export async function inviteClient(_request: Request, response: Response) {
  const d = readInput(response, s.inviteClientSchema);
  const result = mutationResult(await i.inviteClientAction(d));
  response.status(201).json(result);
}
export async function createProject(_request: Request, response: Response) {
  const d = readInput(response, s.createProjectSchema);
  const result = mutationResult(
    await p.createProjectAction({ ...d, clientId: storedId(d.clientId) }),
  );
  response.status(201).json(result);
}
export async function updateProject(_request: Request, response: Response) {
  const d = readInput(response, s.updateProjectSchema);
  const result = mutationResult(
    await p.updateProjectAction(storedId(d.projectId), {
      ...d,
      clientId: storedId(d.clientId),
    }),
  );
  response.status(200).json(result);
}
export async function archiveProject(_request: Request, response: Response) {
  const d = readInput(response, s.archiveProjectSchema);
  const result = mutationResult(
    await p.archiveProjectAction(storedId(d.projectId)),
  );
  response.status(200).json(result);
}
export async function deleteProject(_request: Request, response: Response) {
  const d = readInput(response, s.deleteProjectSchema);
  const result = mutationResult(
    await p.deleteProjectAction(storedId(d.projectId)),
  );
  response.status(200).json(result);
}
export async function updateProgress(_request: Request, response: Response) {
  const d = readInput(response, s.updateProgressSchema);
  const result = mutationResult(
    await p.updateProjectProgressAction(storedId(d.projectId), d),
  );
  response.status(200).json(result);
}
export async function addTask(_request: Request, response: Response) {
  const d = readInput(response, s.addTaskSchema);
  const result = mutationResult(
    await p.addTaskAction(storedId(d.projectId), d),
  );
  response.status(201).json(result);
}
export async function completeTask(_request: Request, response: Response) {
  const d = readInput(response, s.completeTaskSchema);
  const result = mutationResult(
    await o.markAdminTaskCompleteAction({
      ...d,
      projectId: storedId(d.projectId),
      taskId: storedId(d.taskId),
    }),
  );
  response.status(200).json(result);
}
export async function updateTask(_request: Request, response: Response) {
  const d = readInput(response, s.updateTaskSchema);
  const result = mutationResult(await o.updateTaskAction(d));
  response.status(200).json(result);
}
export async function deleteTask(_request: Request, response: Response) {
  const d = readInput(response, s.deleteTaskSchema);
  const result = mutationResult(await o.deleteTaskAction(d));
  response.status(200).json(result);
}
export async function addMilestone(_request: Request, response: Response) {
  const d = readInput(response, s.addMilestoneSchema);
  const result = mutationResult(
    await p.addMilestoneAction(storedId(d.projectId), d),
  );
  response.status(201).json(result);
}
export async function completeMilestone(_request: Request, response: Response) {
  const d = readInput(response, s.completeMilestoneSchema);
  const result = mutationResult(
    await p.markMilestoneCompleteAction(
      storedId(d.projectId),
      storedId(d.milestoneId),
    ),
  );
  response.status(200).json(result);
}
export async function addUpdate(_request: Request, response: Response) {
  const d = readInput(response, s.addUpdateSchema);
  const result = mutationResult(
    await p.addUpdateAction(storedId(d.projectId), d),
  );
  response.status(201).json(result);
}
export async function requestApproval(_request: Request, response: Response) {
  const d = readInput(response, s.requestApprovalSchema);
  const result = mutationResult(
    await p.requestProjectApprovalAction(d.projectId, d),
  );
  response.status(201).json(result);
}
export async function addPayment(_request: Request, response: Response) {
  const d = readInput(response, s.addPaymentSchema);
  const result = mutationResult(
    await p.addProjectPaymentAction(d.projectId, d),
  );
  response.status(201).json(result);
}
export async function updatePaymentStatus(
  _request: Request,
  response: Response,
) {
  const d = readInput(response, s.updatePaymentStatusSchema);
  const result = mutationResult(await p.updateProjectPaymentStatusAction(d));
  response.status(200).json(result);
}
export async function updateApproval(_request: Request, response: Response) {
  const d = readInput(response, s.updateApprovalSchema);
  const result = mutationResult(await o.updateApprovalStatusAction(d));
  response.status(200).json(result);
}
export async function cancelApproval(_request: Request, response: Response) {
  const d = readInput(response, s.cancelApprovalSchema);
  const result = mutationResult(await o.cancelApprovalAction(d));
  response.status(200).json(result);
}
export async function deleteApproval(_request: Request, response: Response) {
  const d = readInput(response, s.deleteApprovalSchema);
  const result = mutationResult(await o.deleteApprovalAction(d));
  response.status(200).json(result);
}
export async function voidPayment(_request: Request, response: Response) {
  const d = readInput(response, s.voidPaymentSchema);
  const result = mutationResult(await o.voidPaymentAction(d));
  response.status(200).json(result);
}
export async function deletePayment(_request: Request, response: Response) {
  const d = readInput(response, s.deletePaymentSchema);
  const result = mutationResult(await o.deletePaymentAction(d));
  response.status(200).json(result);
}
export async function renameFile(_request: Request, response: Response) {
  const d = readInput(response, s.renameFileSchema);
  const result = mutationResult(await o.renameFileAction(d));
  response.status(200).json(result);
}
export async function deleteFile(_request: Request, response: Response) {
  const d = readInput(response, s.deleteFileSchema);
  const result = mutationResult(await o.deleteFileAction(d));
  response.status(200).json(result);
}
export async function updateFeedbackStatus(
  _request: Request,
  response: Response,
) {
  const d = readInput(response, s.updateFeedbackStatusSchema);
  const result = mutationResult(await o.updateAdminFeedbackStatusAction(d));
  response.status(200).json(result);
}
export async function respondFeedback(_request: Request, response: Response) {
  const d = readInput(response, s.respondFeedbackSchema);
  const result = mutationResult(await o.respondToFeedbackAction(d));
  response.status(200).json(result);
}
export async function archiveFeedback(_request: Request, response: Response) {
  const d = readInput(response, s.archiveFeedbackSchema);
  const result = mutationResult(await o.archiveFeedbackAction(d));
  response.status(200).json(result);
}
export async function deleteFeedback(_request: Request, response: Response) {
  const d = readInput(response, s.deleteFeedbackSchema);
  const result = mutationResult(await o.deleteFeedbackAction(d));
  response.status(200).json(result);
}
export async function createNote(_request: Request, response: Response) {
  const d = readInput(response, s.createNoteSchema);
  const result = mutationResult(await n.createAdminNoteAction(d));
  response.status(201).json(result);
}
export async function deleteNote(_request: Request, response: Response) {
  const d = readInput(response, s.deleteNoteSchema);
  const result = mutationResult(await n.deleteAdminNoteAction(d));
  response.status(200).json(result);
}
export async function updateWorkspace(_request: Request, response: Response) {
  const d = readInput(response, s.updateWorkspaceSchema);
  const result = mutationResult(await o.updateWorkspaceNameAction(d));
  response.status(200).json(result);
}
