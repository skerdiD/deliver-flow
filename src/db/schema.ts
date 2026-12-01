import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  json,
  pgEnum,
  pgSchema,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const authSchema = pgSchema("auth");

export const authUsers = authSchema.table("users", {
  id: uuid("id").primaryKey(),
  email: text("email"),
});

export const appRoleEnum = pgEnum("app_role", ["owner", "client"]);

export const clientStatusEnum = pgEnum("client_status", [
  "active",
  "inactive",
  "archived",
]);

export const clientInvitationStatusEnum = pgEnum("client_invitation_status", [
  "pending",
  "accepted",
  "expired",
]);

export const projectStatusEnum = pgEnum("project_status", [
  "draft",
  "active",
  "in_progress",
  "waiting_feedback",
  "completed",
  "archived",
]);

export const milestoneStatusEnum = pgEnum("milestone_status", [
  "not_started",
  "in_progress",
  "waiting_approval",
  "approved",
  "completed",
]);

export const taskStatusEnum = pgEnum("task_status", [
  "todo",
  "in_progress",
  "blocked",
  "completed",
]);

export const taskPriorityEnum = pgEnum("task_priority", [
  "low",
  "medium",
  "high",
]);

export const projectUpdateTypeEnum = pgEnum("project_update_type", [
  "general",
  "progress",
  "milestone",
  "payment",
  "file",
  "approval",
]);

export const feedbackStatusEnum = pgEnum("feedback_status", [
  "open",
  "reviewed",
  "resolved",
]);

export const approvalStatusEnum = pgEnum("approval_status", [
  "pending",
  "approved",
  "changes_requested",
  "cancelled",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "unpaid",
  "partial",
  "paid",
  "overdue",
  "void",
]);

export const projectFileCategoryEnum = pgEnum("project_file_category", [
  "brief",
  "design",
  "document",
  "invoice",
  "deliverable",
  "other",
]);

export const projectFileCleanupStatusEnum = pgEnum(
  "project_file_cleanup_status",
  ["pending", "completed", "failed"],
);

export const projectActivityActorRoleEnum = pgEnum(
  "project_activity_actor_role",
  ["owner", "client", "system"],
);

export const projectViewTargetTypeEnum = pgEnum("project_view_target_type", [
  "project",
  "update",
  "file",
  "approval",
  "payment",
]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "project_update_created",
  "approval_requested",
  "feedback_submitted",
  "project_file_uploaded",
  "payment_due",
  "payment_overdue",
  "approval_accepted",
  "approval_changes_requested",
]);

export const notificationEntityTypeEnum = pgEnum("notification_entity_type", [
  "project_update",
  "approval",
  "feedback",
  "project_file",
  "payment",
]);

export const workspaces = pgTable(
  "workspaces",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    storageQuotaBytes: bigint("storage_quota_bytes", { mode: "number" })
      .notNull()
      .default(1_073_741_824),
    storageUsedBytes: bigint("storage_used_bytes", { mode: "number" })
      .notNull()
      .default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    slugIdx: index("workspaces_slug_idx").on(table.slug),
    storageQuotaBytesCheck: check(
      "workspaces_storage_quota_bytes_check",
      sql`${table.storageQuotaBytes} > 0`,
    ),
    storageUsedBytesCheck: check(
      "workspaces_storage_used_bytes_check",
      sql`${table.storageUsedBytes} >= 0`,
    ),
  }),
);

export const profiles = pgTable("profiles", {
  id: uuid("id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "restrict" }),
  email: text("email").notNull().unique(),
  fullName: text("full_name"),
  avatarUrl: text("avatar_url"),
  role: appRoleEnum("role").notNull().default("client"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const clients = pgTable(
  "clients",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .unique()
      .references(() => profiles.id, { onDelete: "set null" }),
    companyName: text("company_name").notNull(),
    contactName: text("contact_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    status: clientStatusEnum("status").notNull().default("active"),
    notes: text("notes"),
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => ({
    workspaceIdIdx: index("clients_workspace_id_idx").on(table.workspaceId),
    profileIdIdx: index("clients_profile_id_idx").on(table.profileId),
    createdByIdx: index("clients_created_by_idx").on(table.createdBy),
    workspaceEmailUnique: unique("clients_workspace_email_unique").on(
      table.workspaceId,
      table.email,
    ),
    idWorkspaceUnique: unique("clients_id_workspace_unique").on(
      table.id,
      table.workspaceId,
    ),
    statusIdx: index("clients_status_idx").on(table.status),
    archivedAtIdx: index("clients_archived_at_idx").on(table.archivedAt),
    deletedAtIdx: index("clients_deleted_at_idx").on(table.deletedAt),
    createdAtIdx: index("clients_created_at_idx").on(table.createdAt),
  }),
);

export const clientInvitations = pgTable(
  "client_invitations",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    clientId: uuid("client_id").references(() => clients.id, {
      onDelete: "set null",
    }),
    tokenHash: text("token_hash").notNull().unique(),
    status: clientInvitationStatusEnum("status").notNull().default("pending"),
    invitedBy: uuid("invited_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    acceptedBy: uuid("accepted_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    workspaceIdIdx: index("client_invitations_workspace_id_idx").on(
      table.workspaceId,
    ),
    emailStatusIdx: index("client_invitations_email_status_idx").on(
      table.email,
      table.status,
    ),
    clientIdIdx: index("client_invitations_client_id_idx").on(table.clientId),
    statusExpiresAtIdx: index("client_invitations_status_expires_at_idx").on(
      table.status,
      table.expiresAt,
    ),
  }),
);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description"),
    status: projectStatusEnum("status").notNull().default("draft"),
    progress: integer("progress").notNull().default(0),
    liveDemoUrl: text("live_demo_url"),
    repositoryUrl: text("repository_url"),
    deadline: date("deadline"),
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => ({
    progressCheck: check(
      "projects_progress_check",
      sql`${table.progress} >= 0 AND ${table.progress} <= 100`,
    ),
    createdByIdx: index("projects_created_by_idx").on(table.createdBy),
    workspaceIdIdx: index("projects_workspace_id_idx").on(table.workspaceId),
    idWorkspaceUnique: unique("projects_id_workspace_unique").on(
      table.id,
      table.workspaceId,
    ),
    statusIdx: index("projects_status_idx").on(table.status),
    archivedAtIdx: index("projects_archived_at_idx").on(table.archivedAt),
    deletedAtIdx: index("projects_deleted_at_idx").on(table.deletedAt),
    statusUpdatedAtIdx: index("projects_status_updated_at_idx").on(
      table.status,
      table.updatedAt,
    ),
  }),
);

export const projectAssignments = pgTable(
  "project_assignments",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    assignedAt: timestamp("assigned_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    workspaceIdIdx: index("project_assignments_workspace_id_idx").on(
      table.workspaceId,
    ),
    projectWorkspaceFk: foreignKey({
      name: "project_assignments_project_workspace_fk",
      columns: [table.projectId, table.workspaceId],
      foreignColumns: [projects.id, projects.workspaceId],
    }).onDelete("cascade"),
    clientWorkspaceFk: foreignKey({
      name: "project_assignments_client_workspace_fk",
      columns: [table.clientId, table.workspaceId],
      foreignColumns: [clients.id, clients.workspaceId],
    }).onDelete("cascade"),
    uniqueProjectClient: unique("project_assignments_project_client_unique").on(
      table.projectId,
      table.clientId,
    ),
    projectIdIdx: index("project_assignments_project_id_idx").on(
      table.projectId,
    ),
    clientIdIdx: index("project_assignments_client_id_idx").on(table.clientId),
    clientAssignedAtIdx: index("project_assignments_client_assigned_at_idx").on(
      table.clientId,
      table.assignedAt,
    ),
  }),
);

export const projectActivity = pgTable(
  "project_activity",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    actorName: text("actor_name"),
    actorRole: projectActivityActorRoleEnum("actor_role")
      .notNull()
      .default("system"),
    type: text("type").notNull(),
    message: text("message").notNull(),
    metadata: json("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    workspaceIdIdx: index("project_activity_workspace_id_idx").on(
      table.workspaceId,
    ),
    projectCreatedAtIdx: index("project_activity_project_created_at_idx").on(
      table.projectId,
      table.createdAt,
    ),
    actorIdIdx: index("project_activity_actor_id_idx").on(table.actorId),
    typeIdx: index("project_activity_type_idx").on(table.type),
  }),
);

export const projectViewEvents = pgTable(
  "project_view_events",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    targetType: projectViewTargetTypeEnum("target_type").notNull(),
    targetId: uuid("target_id"),
    viewedAt: timestamp("viewed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    workspaceIdIdx: index("project_view_events_workspace_id_idx").on(
      table.workspaceId,
    ),
    uniqueClientTarget: unique("project_view_events_client_target_unique").on(
      table.projectId,
      table.clientId,
      table.targetType,
      table.targetId,
    ),
    projectViewedAtIdx: index("project_view_events_project_viewed_at_idx").on(
      table.projectId,
      table.viewedAt,
    ),
    clientViewedAtIdx: index("project_view_events_client_viewed_at_idx").on(
      table.clientId,
      table.viewedAt,
    ),
    targetIdx: index("project_view_events_target_idx").on(
      table.targetType,
      table.targetId,
    ),
  }),
);

export const milestones = pgTable(
  "milestones",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    status: milestoneStatusEnum("status").notNull().default("not_started"),
    dueDate: date("due_date"),
    position: integer("position").notNull().default(0),
    isVisibleToClient: boolean("is_visible_to_client").notNull().default(true),
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    workspaceIdIdx: index("milestones_workspace_id_idx").on(table.workspaceId),
    projectIdIdx: index("milestones_project_id_idx").on(table.projectId),
    projectVisiblePositionIdx: index("milestones_project_visible_pos_idx").on(
      table.projectId,
      table.isVisibleToClient,
      table.position,
    ),
    projectStatusIdx: index("milestones_project_status_idx").on(
      table.projectId,
      table.status,
    ),
  }),
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    milestoneId: uuid("milestone_id").references(() => milestones.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description"),
    status: taskStatusEnum("status").notNull().default("todo"),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    dueDate: date("due_date"),
    position: integer("position").notNull().default(0),
    isVisibleToClient: boolean("is_visible_to_client").notNull().default(true),
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => ({
    workspaceIdIdx: index("tasks_workspace_id_idx").on(table.workspaceId),
    projectIdIdx: index("tasks_project_id_idx").on(table.projectId),
    milestoneIdIdx: index("tasks_milestone_id_idx").on(table.milestoneId),
    deletedAtIdx: index("tasks_deleted_at_idx").on(table.deletedAt),
    projectStatusIdx: index("tasks_project_status_idx").on(
      table.projectId,
      table.status,
    ),
    projectVisiblePositionIdx: index("tasks_project_visible_pos_idx").on(
      table.projectId,
      table.isVisibleToClient,
      table.position,
    ),
  }),
);

export const projectUpdates = pgTable(
  "project_updates",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    updateType: projectUpdateTypeEnum("update_type")
      .notNull()
      .default("general"),
    isVisibleToClient: boolean("is_visible_to_client").notNull().default(true),
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    workspaceIdIdx: index("project_updates_workspace_id_idx").on(
      table.workspaceId,
    ),
    projectIdIdx: index("project_updates_project_id_idx").on(table.projectId),
    projectVisibleCreatedAtIdx: index(
      "project_updates_project_visible_created_at_idx",
    ).on(table.projectId, table.isVisibleToClient, table.createdAt),
  }),
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    recipientProfileId: uuid("recipient_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    actorProfileId: uuid("actor_profile_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    projectId: uuid("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    type: notificationTypeEnum("type").notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    entityType: notificationEntityTypeEnum("entity_type"),
    entityId: uuid("entity_id"),
    actionUrl: text("action_url"),
    dedupeKey: text("dedupe_key"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    recipientCreatedAtIdx: index("notifications_recipient_created_at_idx").on(
      table.recipientProfileId,
      table.createdAt,
    ),
    recipientReadAtCreatedAtIdx: index(
      "notifications_recipient_read_created_at_idx",
    ).on(table.recipientProfileId, table.readAt, table.createdAt),
    workspaceCreatedAtIdx: index("notifications_workspace_created_at_idx").on(
      table.workspaceId,
      table.createdAt,
    ),
    projectCreatedAtIdx: index("notifications_project_created_at_idx").on(
      table.projectId,
      table.createdAt,
    ),
    dedupeKeyUnique: unique("notifications_dedupe_key_unique").on(
      table.dedupeKey,
    ),
  }),
);

export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    message: text("message").notNull(),
    status: feedbackStatusEnum("status").notNull().default("open"),
    adminResponse: text("admin_response"),
    isVisibleToClient: boolean("is_visible_to_client").notNull().default(true),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    workspaceIdIdx: index("feedback_workspace_id_idx").on(table.workspaceId),
    projectIdIdx: index("feedback_project_id_idx").on(table.projectId),
    clientIdIdx: index("feedback_client_id_idx").on(table.clientId),
    archivedAtIdx: index("feedback_archived_at_idx").on(table.archivedAt),
    resolvedAtIdx: index("feedback_resolved_at_idx").on(table.resolvedAt),
    deletedAtIdx: index("feedback_deleted_at_idx").on(table.deletedAt),
    projectClientCreatedAtIdx: index(
      "feedback_project_client_created_at_idx",
    ).on(table.projectId, table.clientId, table.createdAt),
    statusCreatedAtIdx: index("feedback_status_created_at_idx").on(
      table.status,
      table.createdAt,
    ),
  }),
);

export const approvals = pgTable(
  "approvals",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    milestoneId: uuid("milestone_id").references(() => milestones.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description"),
    status: approvalStatusEnum("status").notNull().default("pending"),
    requestedBy: uuid("requested_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    respondedBy: uuid("responded_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    responseNote: text("response_note"),
    cancelReason: text("cancel_reason"),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    workspaceIdIdx: index("approvals_workspace_id_idx").on(table.workspaceId),
    projectIdIdx: index("approvals_project_id_idx").on(table.projectId),
    milestoneIdIdx: index("approvals_milestone_id_idx").on(table.milestoneId),
    cancelledAtIdx: index("approvals_cancelled_at_idx").on(table.cancelledAt),
    deletedAtIdx: index("approvals_deleted_at_idx").on(table.deletedAt),
    projectStatusRequestedAtIdx: index(
      "approvals_project_status_requested_at_idx",
    ).on(table.projectId, table.status, table.requestedAt),
    statusRequestedAtIdx: index("approvals_status_requested_at_idx").on(
      table.status,
      table.requestedAt,
    ),
  }),
);

export const adminNotes = pgTable("admin_notes", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  createdBy: uuid("created_by").references(() => profiles.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const payments = pgTable(
  "payments",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    status: paymentStatusEnum("status").notNull().default("unpaid"),
    dueDate: date("due_date"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidReason: text("void_reason"),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    amountCentsCheck: check(
      "payments_amount_cents_check",
      sql`${table.amountCents} > 0`,
    ),
    projectIdIdx: index("payments_project_id_idx").on(table.projectId),
    workspaceIdIdx: index("payments_workspace_id_idx").on(table.workspaceId),
    voidedAtIdx: index("payments_voided_at_idx").on(table.voidedAt),
    deletedAtIdx: index("payments_deleted_at_idx").on(table.deletedAt),
    projectStatusDueDateIdx: index("payments_project_status_due_date_idx").on(
      table.projectId,
      table.status,
      table.dueDate,
    ),
    statusDueDateIdx: index("payments_status_due_date_idx").on(
      table.status,
      table.dueDate,
    ),
  }),
);

export const projectFiles = pgTable(
  "project_files",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    uploadedBy: uuid("uploaded_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    fileName: text("file_name").notNull(),
    originalFileName: text("original_file_name").notNull(),
    bucketName: text("bucket_name").notNull().default("project-files"),
    storagePath: text("storage_path").notNull(),
    fileType: text("file_type"),
    fileSize: integer("file_size"),
    fileExtension: text("file_extension").notNull(),
    checksumSha256: text("checksum_sha256"),
    category: projectFileCategoryEnum("category").notNull().default("other"),
    isVisibleToClient: boolean("is_visible_to_client").notNull().default(true),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    fileSizeCheck: check(
      "project_files_file_size_check",
      sql`${table.fileSize} IS NULL OR ${table.fileSize} >= 0`,
    ),
    projectIdIdx: index("project_files_project_id_idx").on(table.projectId),
    workspaceIdIdx: index("project_files_workspace_id_idx").on(
      table.workspaceId,
    ),
    deletedAtIdx: index("project_files_deleted_at_idx").on(table.deletedAt),
    projectVisibleCreatedAtIdx: index(
      "project_files_project_visible_created_at_idx",
    ).on(table.projectId, table.isVisibleToClient, table.createdAt),
    uploadedByIdx: index("project_files_uploaded_by_idx").on(table.uploadedBy),
    uniqueStorageObject: unique("project_files_bucket_path_unique").on(
      table.bucketName,
      table.storagePath,
    ),
  }),
);

export const projectFileCleanupJobs = pgTable(
  "project_file_cleanup_jobs",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    fileId: uuid("file_id").references(() => projectFiles.id, {
      onDelete: "set null",
    }),
    bucketName: text("bucket_name").notNull(),
    storagePath: text("storage_path").notNull(),
    reason: text("reason").notNull(),
    status: projectFileCleanupStatusEnum("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    workspaceStatusIdx: index(
      "project_file_cleanup_jobs_workspace_status_idx",
    ).on(table.workspaceId, table.status),
    projectStatusIdx: index("project_file_cleanup_jobs_project_status_idx").on(
      table.projectId,
      table.status,
    ),
    fileIdIdx: index("project_file_cleanup_jobs_file_id_idx").on(table.fileId),
  }),
);

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;

export type Workspace = typeof workspaces.$inferSelect;
export type NewWorkspace = typeof workspaces.$inferInsert;

export type Client = typeof clients.$inferSelect;
export type NewClient = typeof clients.$inferInsert;

export type ClientInvitation = typeof clientInvitations.$inferSelect;
export type NewClientInvitation = typeof clientInvitations.$inferInsert;

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;

export type ProjectAssignment = typeof projectAssignments.$inferSelect;
export type NewProjectAssignment = typeof projectAssignments.$inferInsert;

export type ProjectActivity = typeof projectActivity.$inferSelect;
export type NewProjectActivity = typeof projectActivity.$inferInsert;

export type ProjectViewEvent = typeof projectViewEvents.$inferSelect;
export type NewProjectViewEvent = typeof projectViewEvents.$inferInsert;

export type Milestone = typeof milestones.$inferSelect;
export type NewMilestone = typeof milestones.$inferInsert;

export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;

export type ProjectUpdate = typeof projectUpdates.$inferSelect;
export type NewProjectUpdate = typeof projectUpdates.$inferInsert;

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

export type Feedback = typeof feedback.$inferSelect;
export type NewFeedback = typeof feedback.$inferInsert;

export type Approval = typeof approvals.$inferSelect;
export type NewApproval = typeof approvals.$inferInsert;

export type AdminNote = typeof adminNotes.$inferSelect;
export type NewAdminNote = typeof adminNotes.$inferInsert;

export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;

export type ProjectFile = typeof projectFiles.$inferSelect;
export type NewProjectFile = typeof projectFiles.$inferInsert;

export type ProjectFileCleanupJob = typeof projectFileCleanupJobs.$inferSelect;
export type NewProjectFileCleanupJob =
  typeof projectFileCleanupJobs.$inferInsert;
