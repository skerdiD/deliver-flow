// Generated from the browser-safe DTO types by scripts/generate-api-response-schemas.mjs.
import { z } from "zod";
import type { AdminClient } from "../domain/features/admin/clients/types.js";
export const AdminClientSchema: z.ZodType<AdminClient> = z.object({
  id: z.string(),
  name: z.string(),
  company: z.union([z.null(), z.string()]),
  email: z.string(),
  status: z.union([
    z.literal("active"),
    z.literal("paused"),
    z.literal("archived"),
  ]),
  activeProjects: z.number(),
  totalPaidCents: z.number(),
  latestActivity: z.string(),
  createdAt: z.string(),
  archivedAt: z.union([z.null(), z.string()]),
  projects: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      status: z.union([
        z.literal("active"),
        z.literal("in_progress"),
        z.literal("waiting_feedback"),
        z.literal("completed"),
      ]),
      progress: z.number(),
      budgetCents: z.number(),
      paidCents: z.number(),
      nextMilestone: z.string(),
      deadline: z.string(),
    }),
  ),
});
import type {
  AdminClientInvite,
  CreatedClientInvite,
} from "../domain/features/admin/clients/invite-types.js";
export const AdminClientInviteSchema: z.ZodType<AdminClientInvite> = z.object({
  id: z.string(),
  email: z.string(),
  clientName: z.string(),
  companyName: z.string(),
  status: z.union([
    z.literal("pending"),
    z.literal("accepted"),
    z.literal("expired"),
  ]),
  expiresAt: z.string(),
  acceptedAt: z.union([z.null(), z.string()]),
  createdAt: z.string(),
});
export const CreatedClientInviteSchema: z.ZodType<CreatedClientInvite> =
  z.object({
    inviteLink: z.string(),
    emailSent: z.union([z.literal(false), z.literal(true)]),
    emailDeliveryError: z.union([z.undefined(), z.string()]).optional(),
  });
import type { AdminProject } from "../domain/features/admin/projects/types.js";
export const AdminProjectSchema: z.ZodType<AdminProject> = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  client: z.object({
    id: z.string(),
    name: z.string(),
    company: z.string(),
    email: z.string(),
  }),
  status: z.union([
    z.literal("active"),
    z.literal("archived"),
    z.literal("in_progress"),
    z.literal("waiting_feedback"),
    z.literal("completed"),
  ]),
  progress: z.number(),
  deadline: z.string(),
  liveDemoUrl: z.string(),
  repositoryUrl: z.string(),
  paymentStatus: z.union([
    z.literal("paid"),
    z.literal("unpaid"),
    z.literal("partial"),
    z.literal("overdue"),
    z.literal("void"),
  ]),
  budgetCents: z.number(),
  paidCents: z.number(),
  milestones: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      status: z.union([
        z.literal("in_progress"),
        z.literal("completed"),
        z.literal("not_started"),
        z.literal("waiting_approval"),
        z.literal("approved"),
      ]),
      dueDate: z.string(),
      position: z.union([z.undefined(), z.number()]).optional(),
      approvalStatus: z
        .union([
          z.undefined(),
          z.null(),
          z.literal("pending"),
          z.literal("approved"),
          z.literal("changes_requested"),
          z.literal("cancelled"),
        ])
        .optional(),
    }),
  ),
  tasks: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      status: z.union([
        z.literal("in_progress"),
        z.literal("completed"),
        z.literal("todo"),
      ]),
      dueDate: z.string(),
      priority: z
        .union([
          z.undefined(),
          z.literal("low"),
          z.literal("medium"),
          z.literal("high"),
        ])
        .optional(),
      isVisibleToClient: z
        .union([z.undefined(), z.literal(false), z.literal(true)])
        .optional(),
    }),
  ),
  updates: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      body: z.string(),
      createdAt: z.string(),
      isVisibleToClient: z
        .union([z.undefined(), z.literal(false), z.literal(true)])
        .optional(),
      viewedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
    }),
  ),
  files: z
    .union([
      z.undefined(),
      z.array(
        z.object({
          id: z.string(),
          fileName: z.string(),
          fileType: z.union([z.null(), z.string()]),
          fileSize: z.union([z.null(), z.number()]),
          category: z.string(),
          originalFileName: z.string(),
          uploadedByName: z.union([z.null(), z.string()]),
          isVisibleToClient: z.union([z.literal(false), z.literal(true)]),
          createdAt: z.string(),
          viewedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
        }),
      ),
    ])
    .optional(),
  payments: z
    .union([
      z.undefined(),
      z.array(
        z.object({
          id: z.string(),
          amountCents: z.number(),
          currency: z.string(),
          status: z.union([
            z.literal("paid"),
            z.literal("unpaid"),
            z.literal("partial"),
            z.literal("overdue"),
            z.literal("void"),
          ]),
          dueDate: z.union([z.null(), z.string()]),
          paidAt: z.union([z.null(), z.string()]),
          voidedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
          voidReason: z.union([z.undefined(), z.null(), z.string()]).optional(),
          notes: z.union([z.null(), z.string()]),
          viewedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
        }),
      ),
    ])
    .optional(),
  feedback: z.array(
    z.object({
      id: z.string(),
      clientName: z.string(),
      message: z.string(),
      status: z.union([
        z.literal("open"),
        z.literal("reviewed"),
        z.literal("resolved"),
      ]),
      adminResponse: z.union([z.null(), z.string()]),
      createdAt: z.string(),
    }),
  ),
  approvals: z
    .union([
      z.undefined(),
      z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          status: z.union([
            z.literal("pending"),
            z.literal("approved"),
            z.literal("changes_requested"),
            z.literal("cancelled"),
          ]),
          note: z.string(),
          milestoneTitle: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
          responseNote: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
          requestedAt: z.string(),
          respondedAt: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
          viewedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
        }),
      ),
    ])
    .optional(),
  approval: z.object({
    id: z.string(),
    title: z.string(),
    status: z.union([
      z.literal("pending"),
      z.literal("approved"),
      z.literal("changes_requested"),
      z.literal("cancelled"),
    ]),
    note: z.string(),
    milestoneTitle: z.union([z.undefined(), z.null(), z.string()]).optional(),
    responseNote: z.union([z.undefined(), z.null(), z.string()]).optional(),
    requestedAt: z.string(),
    respondedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
    viewedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
  }),
  activity: z.array(
    z.object({
      id: z.string(),
      actorName: z.union([z.null(), z.string()]),
      actorRole: z.union([
        z.literal("owner"),
        z.literal("client"),
        z.literal("system"),
      ]),
      type: z.string(),
      message: z.string(),
      createdAt: z.string(),
    }),
  ),
  clientLastSeenAt: z.union([z.null(), z.string()]),
  createdAt: z.string(),
  archivedAt: z.union([z.null(), z.string()]),
});
import type { AdminDashboardData } from "../domain/features/admin/dashboard/types.js";
export const AdminDashboardDataSchema: z.ZodType<AdminDashboardData> = z.object(
  {
    metrics: z.array(
      z.object({
        title: z.string(),
        value: z.string(),
        description: z.string(),
        iconKey: z.union([
          z.literal("PlusCircle"),
          z.literal("Users"),
          z.literal("Upload"),
          z.literal("Send"),
          z.literal("FolderKanban"),
          z.literal("BadgeCheck"),
          z.literal("CheckCircle2"),
          z.literal("CreditCard"),
        ]),
      }),
    ),
    attentionItems: z.array(
      z.object({
        id: z.string(),
        kind: z.union([
          z.literal("changes_requested"),
          z.literal("payment"),
          z.literal("milestone_review"),
          z.literal("feedback"),
          z.literal("project_setup"),
        ]),
        title: z.string(),
        context: z.string(),
        reason: z.string(),
        badgeLabel: z.string(),
        badgeTone: z.union([
          z.literal("blue"),
          z.literal("green"),
          z.literal("yellow"),
          z.literal("red"),
          z.literal("purple"),
          z.literal("slate"),
        ]),
        href: z.string(),
        actionLabel: z.string(),
      }),
    ),
    projectProgress: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        client: z.string(),
        status: z.union([
          z.literal("active"),
          z.literal("in_progress"),
          z.literal("waiting_feedback"),
          z.literal("completed"),
        ]),
        progress: z.number(),
        deadline: z.union([z.null(), z.string()]),
        currentMilestone: z.string(),
        paymentStatus: z.union([
          z.literal("paid"),
          z.literal("unpaid"),
          z.literal("partial"),
          z.literal("overdue"),
          z.literal("void"),
        ]),
        paymentAmountCents: z.number(),
      }),
    ),
    recentFeedback: z.array(
      z.object({
        id: z.string(),
        client: z.string(),
        project: z.string(),
        message: z.string(),
        status: z.union([
          z.literal("open"),
          z.literal("reviewed"),
          z.literal("resolved"),
        ]),
        createdAt: z.string(),
      }),
    ),
    recentApprovals: z.array(
      z.object({
        id: z.string(),
        project: z.string(),
        client: z.string(),
        title: z.string(),
        status: z.union([
          z.literal("pending"),
          z.literal("approved"),
          z.literal("changes_requested"),
          z.literal("cancelled"),
        ]),
        requestedAt: z.string(),
        respondedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
      }),
    ),
    recentUpdates: z.array(
      z.object({
        id: z.string(),
        project: z.string(),
        client: z.string(),
        title: z.string(),
        body: z.string(),
        createdAt: z.string(),
      }),
    ),
    paymentSummary: z.array(
      z.object({
        id: z.string(),
        project: z.string(),
        client: z.string(),
        amountCents: z.number(),
        status: z.union([
          z.literal("paid"),
          z.literal("unpaid"),
          z.literal("partial"),
          z.literal("overdue"),
          z.literal("void"),
        ]),
        dueDate: z.union([z.null(), z.string()]),
      }),
    ),
    activity: z.array(
      z.object({
        id: z.string(),
        type: z.union([
          z.literal("payment"),
          z.literal("feedback"),
          z.literal("project"),
          z.literal("approval"),
          z.literal("file"),
        ]),
        title: z.string(),
        description: z.string(),
        createdAt: z.string(),
      }),
    ),
    quickActions: z.array(
      z.object({
        title: z.string(),
        description: z.string(),
        href: z.string(),
        iconKey: z.union([
          z.literal("PlusCircle"),
          z.literal("Users"),
          z.literal("Upload"),
          z.literal("Send"),
          z.literal("FolderKanban"),
          z.literal("BadgeCheck"),
          z.literal("CheckCircle2"),
          z.literal("CreditCard"),
        ]),
      }),
    ),
  },
);
import type { AnalyticsPageData } from "../domain/features/admin/analytics/types.js";
export const AnalyticsPageDataSchema: z.ZodType<AnalyticsPageData> = z.object({
  range: z.union([
    z.literal("30d"),
    z.literal("90d"),
    z.literal("6m"),
    z.literal("12m"),
  ]),
  metrics: z.object({
    paidRevenue: z.array(
      z.object({ currency: z.string(), amountCents: z.number() }),
    ),
    openInvoiceValue: z.array(
      z.object({ currency: z.string(), amountCents: z.number() }),
    ),
    approvalRate: z.union([z.null(), z.number()]),
    averageApprovalResponseHours: z.union([z.null(), z.number()]),
  }),
  revenueByCurrency: z.array(
    z.object({
      currency: z.string(),
      buckets: z.array(
        z.object({
          key: z.string(),
          label: z.string(),
          start: z.string(),
          invoicedCents: z.number(),
          paidCents: z.number(),
        }),
      ),
    }),
  ),
  deliveryBuckets: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      start: z.string(),
      feedbackSubmitted: z.number(),
      feedbackResolved: z.number(),
      approvalRequests: z.number(),
      approvalResponses: z.number(),
    }),
  ),
  paymentStatusByCurrency: z.array(
    z.object({
      currency: z.string(),
      statuses: z.array(
        z.object({
          status: z.union([
            z.literal("paid"),
            z.literal("unpaid"),
            z.literal("partial"),
            z.literal("overdue"),
          ]),
          invoiceCount: z.number(),
          amountCents: z.number(),
        }),
      ),
    }),
  ),
  projectHealth: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      clientName: z.string(),
      status: z.union([
        z.literal("active"),
        z.literal("in_progress"),
        z.literal("waiting_feedback"),
        z.literal("completed"),
      ]),
      progress: z.number(),
      deadline: z.union([z.null(), z.string()]),
      openFeedbackCount: z.number(),
      pendingApprovalCount: z.number(),
      blockedTaskCount: z.number(),
      openInvoices: z.array(
        z.object({ currency: z.string(), amountCents: z.number() }),
      ),
      health: z.union([
        z.literal("completed"),
        z.literal("at_risk"),
        z.literal("needs_attention"),
        z.literal("on_track"),
      ]),
    }),
  ),
  clientActivity: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      activeProjectCount: z.number(),
      feedbackSubmitted: z.number(),
      approvalResponses: z.number(),
      recordedViews: z.number(),
      openInvoices: z.array(
        z.object({ currency: z.string(), amountCents: z.number() }),
      ),
    }),
  ),
});
import type {
  AdminMilestonesPageData,
  AdminTasksPageData,
  AdminFeedbackPageData,
  AdminPaymentsPageData,
  AdminFilesPageData,
  AdminApprovalsPageData,
  AdminSettingsData,
  AdminWorkspaceSettingsData,
  AdminTeamSettingsData,
} from "../domain/features/admin/operations/types.js";
export const AdminMilestonesPageDataSchema: z.ZodType<AdminMilestonesPageData> =
  z.object({
    milestones: z.array(
      z.object({
        projectId: z.string(),
        projectName: z.string(),
        clientName: z.string(),
        clientEmail: z.union([z.null(), z.string()]),
        id: z.string(),
        title: z.string(),
        description: z.union([z.null(), z.string()]),
        status: z.union([
          z.literal("in_progress"),
          z.literal("completed"),
          z.literal("not_started"),
          z.literal("waiting_approval"),
          z.literal("approved"),
        ]),
        dueDate: z.union([z.null(), z.string()]),
        position: z.union([z.null(), z.number()]),
        approvalStatus: z.union([
          z.null(),
          z.literal("pending"),
          z.literal("approved"),
          z.literal("changes_requested"),
          z.literal("cancelled"),
        ]),
        responseNote: z.union([z.null(), z.string()]),
        requestedAt: z.union([z.null(), z.string()]),
        respondedAt: z.union([z.null(), z.string()]),
      }),
    ),
    summary: z.object({
      total: z.number(),
      readyForReview: z.number(),
      approved: z.number(),
      changesRequested: z.number(),
    }),
  });
export const AdminTasksPageDataSchema: z.ZodType<AdminTasksPageData> = z.object(
  {
    tasks: z.array(
      z.object({
        projectId: z.string(),
        projectName: z.string(),
        clientName: z.string(),
        clientEmail: z.union([z.null(), z.string()]),
        id: z.string(),
        title: z.string(),
        description: z.union([z.null(), z.string()]),
        milestoneTitle: z.union([z.null(), z.string()]),
        status: z.union([
          z.literal("in_progress"),
          z.literal("completed"),
          z.literal("todo"),
          z.literal("blocked"),
        ]),
        priority: z.union([
          z.literal("low"),
          z.literal("medium"),
          z.literal("high"),
        ]),
        dueDate: z.union([z.null(), z.string()]),
        isVisibleToClient: z.union([z.literal(false), z.literal(true)]),
        updatedAt: z.string(),
      }),
    ),
    summary: z.object({
      total: z.number(),
      completed: z.number(),
      blocked: z.number(),
      dueSoon: z.number(),
    }),
  },
);
export const AdminFeedbackPageDataSchema: z.ZodType<AdminFeedbackPageData> =
  z.object({
    feedback: z.array(
      z.object({
        projectId: z.string(),
        projectName: z.string(),
        clientName: z.string(),
        clientEmail: z.union([z.null(), z.string()]),
        id: z.string(),
        message: z.string(),
        status: z.union([
          z.literal("open"),
          z.literal("reviewed"),
          z.literal("resolved"),
        ]),
        adminResponse: z.union([z.null(), z.string()]),
        createdAt: z.string(),
        updatedAt: z.string(),
      }),
    ),
    summary: z.object({
      unread: z.number(),
      reviewed: z.number(),
      resolved: z.number(),
    }),
  });
export const AdminPaymentsPageDataSchema: z.ZodType<AdminPaymentsPageData> =
  z.object({
    payments: z.array(
      z.object({
        projectId: z.string(),
        projectName: z.string(),
        clientName: z.string(),
        clientEmail: z.union([z.null(), z.string()]),
        id: z.string(),
        amountCents: z.number(),
        currency: z.string(),
        status: z.union([
          z.literal("paid"),
          z.literal("unpaid"),
          z.literal("partial"),
          z.literal("overdue"),
          z.literal("void"),
        ]),
        dueDate: z.union([z.null(), z.string()]),
        paidAt: z.union([z.null(), z.string()]),
        voidedAt: z.union([z.null(), z.string()]),
        voidReason: z.union([z.null(), z.string()]),
        notes: z.union([z.null(), z.string()]),
      }),
    ),
    summary: z.object({
      currencyTotals: z.array(
        z.object({
          currency: z.string(),
          totalPaidCents: z.number(),
          outstandingCents: z.number(),
        }),
      ),
      overdueCount: z.number(),
      pendingCount: z.number(),
    }),
  });
export const AdminFilesPageDataSchema: z.ZodType<AdminFilesPageData> = z.object(
  {
    files: z.array(
      z.object({
        projectId: z.string(),
        projectName: z.string(),
        clientName: z.string(),
        clientEmail: z.union([z.null(), z.string()]),
        id: z.string(),
        fileName: z.string(),
        fileType: z.union([z.null(), z.string()]),
        fileSize: z.union([z.null(), z.number()]),
        category: z.union([
          z.literal("brief"),
          z.literal("design"),
          z.literal("document"),
          z.literal("invoice"),
          z.literal("deliverable"),
          z.literal("other"),
        ]),
        originalFileName: z.string(),
        uploadedByName: z.union([z.null(), z.string()]),
        isVisibleToClient: z.union([z.literal(false), z.literal(true)]),
        createdAt: z.string(),
      }),
    ),
    summary: z.object({
      totalFiles: z.number(),
      visibleToClients: z.number(),
      internalOnly: z.number(),
      usagePercent: z.number(),
      workspaceQuotaBytes: z.number(),
      workspaceUsedBytes: z.number(),
    }),
  },
);
export const AdminApprovalsPageDataSchema: z.ZodType<AdminApprovalsPageData> =
  z.object({
    approvals: z.array(
      z.object({
        projectId: z.string(),
        projectName: z.string(),
        clientName: z.string(),
        clientEmail: z.union([z.null(), z.string()]),
        id: z.string(),
        title: z.string(),
        description: z.union([z.null(), z.string()]),
        milestoneTitle: z.union([z.null(), z.string()]),
        status: z.union([
          z.literal("pending"),
          z.literal("approved"),
          z.literal("changes_requested"),
          z.literal("cancelled"),
        ]),
        responseNote: z.union([z.null(), z.string()]),
        requestedAt: z.string(),
        respondedAt: z.union([z.null(), z.string()]),
      }),
    ),
    summary: z.object({
      pending: z.number(),
      approved: z.number(),
      changesRequested: z.number(),
    }),
  });
export const AdminSettingsDataSchema: z.ZodType<AdminSettingsData> = z.object({
  fullName: z.union([z.null(), z.string()]),
  email: z.string(),
  role: z.string(),
  createdAt: z.string(),
});
export const AdminWorkspaceSettingsDataSchema: z.ZodType<AdminWorkspaceSettingsData> =
  z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    storageQuotaBytes: z.number(),
    storageUsedBytes: z.number(),
    createdAt: z.string(),
    updatedAt: z.string(),
  });
export const AdminTeamSettingsDataSchema: z.ZodType<AdminTeamSettingsData> =
  z.object({
    members: z.array(
      z.object({
        id: z.string(),
        fullName: z.union([z.null(), z.string()]),
        email: z.string(),
        role: z.string(),
        createdAt: z.string(),
      }),
    ),
  });
import type { AdminNoteRecord } from "../domain/features/admin/notes/types.js";
export const AdminNoteRecordSchema: z.ZodType<AdminNoteRecord> = z.object({
  id: z.string(),
  content: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
import type { ClientPortalProject } from "../domain/features/client/portal/types.js";
export const ClientPortalProjectSchema: z.ZodType<ClientPortalProject> =
  z.object({
    id: z.string(),
    name: z.string(),
    clientName: z.string(),
    companyName: z.string(),
    description: z.string(),
    status: z.union([
      z.literal("active"),
      z.literal("in_progress"),
      z.literal("waiting_feedback"),
      z.literal("completed"),
    ]),
    progress: z.number(),
    currentMilestone: z.string(),
    deadline: z.union([z.null(), z.string()]),
    liveDemoUrl: z.union([z.undefined(), z.null(), z.string()]).optional(),
    repositoryUrl: z.union([z.undefined(), z.string()]).optional(),
    totalAmountCents: z.number(),
    paidAmountCents: z.number(),
    paymentStatus: z.union([
      z.literal("paid"),
      z.literal("unpaid"),
      z.literal("partial"),
      z.literal("overdue"),
      z.literal("void"),
    ]),
    milestones: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string(),
        status: z.union([
          z.literal("in_progress"),
          z.literal("completed"),
          z.literal("not_started"),
          z.literal("waiting_approval"),
          z.literal("approved"),
        ]),
        dueDate: z.string(),
        approvalStatus: z
          .union([
            z.undefined(),
            z.null(),
            z.literal("pending"),
            z.literal("approved"),
            z.literal("changes_requested"),
            z.literal("cancelled"),
          ])
          .optional(),
        responseNote: z.union([z.undefined(), z.null(), z.string()]).optional(),
        requestedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
        respondedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
      }),
    ),
    tasks: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string(),
        status: z.union([
          z.literal("in_progress"),
          z.literal("completed"),
          z.literal("todo"),
          z.literal("blocked"),
        ]),
      }),
    ),
    updates: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        body: z.string(),
        createdAt: z.string(),
      }),
    ),
    files: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        type: z.union([
          z.literal("other"),
          z.literal("pdf"),
          z.literal("image"),
          z.literal("docx"),
        ]),
        size: z.string(),
        category: z.string(),
        uploadedAt: z.string(),
      }),
    ),
    payments: z.array(
      z.object({
        id: z.string(),
        label: z.string(),
        amountCents: z.number(),
        status: z.union([
          z.literal("paid"),
          z.literal("unpaid"),
          z.literal("partial"),
          z.literal("overdue"),
          z.literal("void"),
        ]),
        dueDate: z.string(),
        paidAt: z.union([z.undefined(), z.string()]).optional(),
      }),
    ),
    feedback: z.array(
      z.object({
        id: z.string(),
        message: z.string(),
        status: z.union([
          z.literal("open"),
          z.literal("reviewed"),
          z.literal("resolved"),
        ]),
        createdAt: z.string(),
        adminResponse: z
          .union([z.undefined(), z.null(), z.string()])
          .optional(),
      }),
    ),
    approvals: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string(),
        status: z.union([
          z.literal("pending"),
          z.literal("approved"),
          z.literal("changes_requested"),
          z.literal("cancelled"),
        ]),
        projectName: z.string(),
        milestoneName: z
          .union([z.undefined(), z.null(), z.string()])
          .optional(),
        responseNote: z.union([z.undefined(), z.string()]).optional(),
        requestedAt: z.string(),
        respondedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
      }),
    ),
    approval: z.union([
      z.null(),
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string(),
        status: z.union([
          z.literal("pending"),
          z.literal("approved"),
          z.literal("changes_requested"),
          z.literal("cancelled"),
        ]),
        projectName: z.string(),
        milestoneName: z
          .union([z.undefined(), z.null(), z.string()])
          .optional(),
        responseNote: z.union([z.undefined(), z.string()]).optional(),
        requestedAt: z.string(),
        respondedAt: z.union([z.undefined(), z.null(), z.string()]).optional(),
      }),
    ]),
    activity: z.array(
      z.object({
        id: z.string(),
        actorName: z.union([z.null(), z.string()]),
        actorRole: z.union([
          z.literal("owner"),
          z.literal("client"),
          z.literal("system"),
        ]),
        message: z.string(),
        createdAt: z.string(),
      }),
    ),
  });
import type {
  ClientPortalState,
  ClientProjectSelection,
} from "../domain/features/client/portal/state.js";
export const ClientPortalStateSchema: z.ZodType<ClientPortalState> = z.object({
  profile: z.object({
    id: z.string(),
    workspace_id: z.string(),
    email: z.string(),
    full_name: z.union([z.null(), z.string()]),
    avatar_url: z.union([z.null(), z.string()]),
    role: z.union([z.literal("owner"), z.literal("client")]),
    created_at: z.string(),
    updated_at: z.string(),
  }),
  projects: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      clientName: z.string(),
      companyName: z.string(),
      description: z.string(),
      status: z.union([
        z.literal("active"),
        z.literal("in_progress"),
        z.literal("waiting_feedback"),
        z.literal("completed"),
      ]),
      progress: z.number(),
      currentMilestone: z.string(),
      deadline: z.union([z.null(), z.string()]),
      liveDemoUrl: z.union([z.undefined(), z.null(), z.string()]).optional(),
      repositoryUrl: z.union([z.undefined(), z.string()]).optional(),
      totalAmountCents: z.number(),
      paidAmountCents: z.number(),
      paymentStatus: z.union([
        z.literal("paid"),
        z.literal("unpaid"),
        z.literal("partial"),
        z.literal("overdue"),
        z.literal("void"),
      ]),
      milestones: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          description: z.string(),
          status: z.union([
            z.literal("in_progress"),
            z.literal("completed"),
            z.literal("not_started"),
            z.literal("waiting_approval"),
            z.literal("approved"),
          ]),
          dueDate: z.string(),
          approvalStatus: z
            .union([
              z.undefined(),
              z.null(),
              z.literal("pending"),
              z.literal("approved"),
              z.literal("changes_requested"),
              z.literal("cancelled"),
            ])
            .optional(),
          responseNote: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
          requestedAt: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
          respondedAt: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
        }),
      ),
      tasks: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          description: z.string(),
          status: z.union([
            z.literal("in_progress"),
            z.literal("completed"),
            z.literal("todo"),
            z.literal("blocked"),
          ]),
        }),
      ),
      updates: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          body: z.string(),
          createdAt: z.string(),
        }),
      ),
      files: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          type: z.union([
            z.literal("other"),
            z.literal("pdf"),
            z.literal("image"),
            z.literal("docx"),
          ]),
          size: z.string(),
          category: z.string(),
          uploadedAt: z.string(),
        }),
      ),
      payments: z.array(
        z.object({
          id: z.string(),
          label: z.string(),
          amountCents: z.number(),
          status: z.union([
            z.literal("paid"),
            z.literal("unpaid"),
            z.literal("partial"),
            z.literal("overdue"),
            z.literal("void"),
          ]),
          dueDate: z.string(),
          paidAt: z.union([z.undefined(), z.string()]).optional(),
        }),
      ),
      feedback: z.array(
        z.object({
          id: z.string(),
          message: z.string(),
          status: z.union([
            z.literal("open"),
            z.literal("reviewed"),
            z.literal("resolved"),
          ]),
          createdAt: z.string(),
          adminResponse: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
        }),
      ),
      approvals: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          description: z.string(),
          status: z.union([
            z.literal("pending"),
            z.literal("approved"),
            z.literal("changes_requested"),
            z.literal("cancelled"),
          ]),
          projectName: z.string(),
          milestoneName: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
          responseNote: z.union([z.undefined(), z.string()]).optional(),
          requestedAt: z.string(),
          respondedAt: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
        }),
      ),
      approval: z.union([
        z.null(),
        z.object({
          id: z.string(),
          title: z.string(),
          description: z.string(),
          status: z.union([
            z.literal("pending"),
            z.literal("approved"),
            z.literal("changes_requested"),
            z.literal("cancelled"),
          ]),
          projectName: z.string(),
          milestoneName: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
          responseNote: z.union([z.undefined(), z.string()]).optional(),
          requestedAt: z.string(),
          respondedAt: z
            .union([z.undefined(), z.null(), z.string()])
            .optional(),
        }),
      ]),
      activity: z.array(
        z.object({
          id: z.string(),
          actorName: z.union([z.null(), z.string()]),
          actorRole: z.union([
            z.literal("owner"),
            z.literal("client"),
            z.literal("system"),
          ]),
          message: z.string(),
          createdAt: z.string(),
        }),
      ),
    }),
  ),
});
export const ClientProjectSelectionSchema: z.ZodType<ClientProjectSelection> =
  z.object({
    projects: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        status: z.union([
          z.literal("active"),
          z.literal("in_progress"),
          z.literal("waiting_feedback"),
          z.literal("completed"),
        ]),
        deadline: z.union([z.null(), z.string()]),
        paymentStatus: z.union([
          z.literal("paid"),
          z.literal("unpaid"),
          z.literal("partial"),
          z.literal("overdue"),
          z.literal("void"),
        ]),
      }),
    ),
    requestedProjectId: z.union([z.null(), z.string()]),
    selectedProjectId: z.union([z.null(), z.string()]),
    didFallback: z.union([z.literal(false), z.literal(true)]),
  });
import type {
  NotificationListItem,
  NotificationCenterState,
} from "../domain/features/notifications/types.js";
export const NotificationListItemSchema: z.ZodType<NotificationListItem> =
  z.object({
    id: z.string(),
    type: z.union([
      z.literal("project_update_created"),
      z.literal("approval_requested"),
      z.literal("feedback_submitted"),
      z.literal("project_file_uploaded"),
      z.literal("payment_due"),
      z.literal("payment_overdue"),
      z.literal("approval_accepted"),
      z.literal("approval_changes_requested"),
    ]),
    title: z.string(),
    message: z.string(),
    actionUrl: z.union([z.null(), z.string()]),
    entityType: z.union([
      z.null(),
      z.literal("payment"),
      z.literal("feedback"),
      z.literal("approval"),
      z.literal("project_update"),
      z.literal("project_file"),
    ]),
    entityId: z.union([z.null(), z.string()]),
    projectId: z.union([z.null(), z.string()]),
    projectName: z.union([z.null(), z.string()]),
    actorName: z.union([z.null(), z.string()]),
    readAt: z.union([z.null(), z.string()]),
    createdAt: z.string(),
  });
export const NotificationCenterStateSchema: z.ZodType<NotificationCenterState> =
  z.object({
    notifications: z.array(
      z.object({
        id: z.string(),
        type: z.union([
          z.literal("project_update_created"),
          z.literal("approval_requested"),
          z.literal("feedback_submitted"),
          z.literal("project_file_uploaded"),
          z.literal("payment_due"),
          z.literal("payment_overdue"),
          z.literal("approval_accepted"),
          z.literal("approval_changes_requested"),
        ]),
        title: z.string(),
        message: z.string(),
        actionUrl: z.union([z.null(), z.string()]),
        entityType: z.union([
          z.null(),
          z.literal("payment"),
          z.literal("feedback"),
          z.literal("approval"),
          z.literal("project_update"),
          z.literal("project_file"),
        ]),
        entityId: z.union([z.null(), z.string()]),
        projectId: z.union([z.null(), z.string()]),
        projectName: z.union([z.null(), z.string()]),
        actorName: z.union([z.null(), z.string()]),
        readAt: z.union([z.null(), z.string()]),
        createdAt: z.string(),
      }),
    ),
    unreadCount: z.number(),
  });
import type { InvitePreview } from "../domain/features/invitations/types.js";
export const InvitePreviewSchema: z.ZodType<InvitePreview> = z.union([
  z.object({ status: z.literal("invalid") }),
  z.object({ status: z.literal("expired"), email: z.string() }),
  z.object({ status: z.literal("accepted"), email: z.string() }),
  z.object({
    status: z.literal("pending"),
    email: z.string(),
    expiresAt: z.string(),
    authenticatedEmail: z.union([z.null(), z.string()]),
    emailMatches: z.union([z.literal(false), z.literal(true)]),
  }),
]);
