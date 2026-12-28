import { z } from "zod";
import {
  clientFormSchema,
  clientRouteIdSchema,
  clientIdActionSchema,
} from "../../../shared/src/domain/features/admin/clients/client-validation.js";
import { inviteClientSchema as invitationSchema } from "../../../shared/src/domain/features/admin/clients/invite-validation.js";
import {
  projectFormSchema,
  projectRouteIdSchema,
  projectIdActionSchema,
  progressFormSchema,
  taskFormSchema,
  projectItemRouteIdSchema,
  milestoneFormSchema,
  updateFormSchema,
} from "../../../shared/src/domain/features/admin/projects/project-validation.js";
import * as os from "../../../shared/src/schemas/operations.js";
import * as ps from "../../../shared/src/schemas/project-operations.js";
import * as ns from "../../../shared/src/schemas/notes.js";
export const createClientSchema = clientFormSchema.describe(
  "Please check the form fields.",
);
export const updateClientSchema = clientFormSchema
  .extend({
    clientId: clientRouteIdSchema,
  })
  .describe("Please check the form fields.");
export const archiveClientSchema = clientIdActionSchema;
export const deleteClientSchema = clientIdActionSchema;
export const inviteClientSchema = invitationSchema.describe(
  "Please check the invite fields.",
);
export const createProjectSchema = projectFormSchema.describe(
  "Please check the project form fields.",
);
export const updateProjectSchema = projectFormSchema
  .safeExtend({
    projectId: projectRouteIdSchema,
  })
  .describe("Please check the project form fields.");
export const archiveProjectSchema = projectIdActionSchema;
export const deleteProjectSchema = projectIdActionSchema;
export const updateProgressSchema = progressFormSchema
  .extend({
    projectId: projectRouteIdSchema,
  })
  .describe("Progress must be between 0 and 100.");
export const addTaskSchema = taskFormSchema
  .extend({
    projectId: projectRouteIdSchema,
  })
  .describe("Please add a task title, description, and due date.");
export const completeTaskSchema = z
  .object({
    projectId: projectRouteIdSchema,
    taskId: projectItemRouteIdSchema,
  })
  .describe("Task request is invalid.");
export const updateTaskSchema = os.taskUpdateSchema.describe(
  "Task details are invalid.",
);
export const deleteTaskSchema = os.taskIdSchema.describe(
  "Task request is invalid.",
);
export const addMilestoneSchema = milestoneFormSchema
  .extend({
    projectId: projectRouteIdSchema,
  })
  .describe("Please add a milestone title, description, and due date.");
export const completeMilestoneSchema = z
  .object({
    projectId: projectRouteIdSchema,
    milestoneId: projectItemRouteIdSchema,
  })
  .describe("Milestone id is invalid.");
export const addUpdateSchema = updateFormSchema
  .extend({
    projectId: projectRouteIdSchema,
  })
  .describe("Please add an update title and message.");
export const requestApprovalSchema = ps.approvalRequestSchema
  .extend({
    projectId: ps.uuidSchema,
  })
  .describe("Please add an approval title and description.");
export const addPaymentSchema = ps.paymentRecordSchema
  .extend({
    projectId: ps.uuidSchema,
  })
  .describe("Please check the payment amount, status, and due date.");
export const updatePaymentStatusSchema = ps.paymentStatusSchema.describe(
  "Payment request is invalid.",
);
export const updateApprovalSchema = os.approvalStatusSchema.describe(
  "Approval request is invalid.",
);
export const cancelApprovalSchema = os.approvalCancelSchema.describe(
  "Approval request is invalid.",
);
export const deleteApprovalSchema = os.approvalIdSchema.describe(
  "Approval request is invalid.",
);
export const voidPaymentSchema = os.paymentVoidSchema.describe(
  "Payment request is invalid.",
);
export const deletePaymentSchema = os.paymentIdSchema.describe(
  "Payment request is invalid.",
);
export const renameFileSchema = os.fileRenameSchema.describe(
  "File name is invalid.",
);
export const deleteFileSchema = os.fileIdSchema.describe(
  "File request is invalid.",
);
export const updateFeedbackStatusSchema =
  os.updateAdminFeedbackStatusSchema.describe("Feedback request is invalid.");
export const respondFeedbackSchema = os.respondToFeedbackSchema.describe(
  "Feedback response is invalid.",
);
export const archiveFeedbackSchema = os.feedbackIdSchema.describe(
  "Feedback request is invalid.",
);
export const deleteFeedbackSchema = os.feedbackIdSchema.describe(
  "Feedback request is invalid.",
);
export const createNoteSchema = ns.createAdminNoteSchema;
export const deleteNoteSchema = ns.deleteAdminNoteSchema.describe(
  "Note request is invalid.",
);
export const updateWorkspaceSchema = os.workspaceNameSchema.describe(
  "Enter a valid workspace name.",
);
