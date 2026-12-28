import { useActionMutation } from "@/hooks/use-action-mutation";
import { useAppNavigation } from "@/lib/navigation";
import {
  BadgeCheck,
  FolderPlus,
  Loader2,
  Plus,
  UploadCloud,
  UserPlus,
} from "lucide-react";
import {
  useActionState,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  requestProjectApprovalAction as requestProjectApprovalActionRequest,
  uploadProjectFileAction as uploadProjectFileActionRequest,
  type ProjectActionResult,
} from "@/features/admin/projects/actions";
import {
  getProjectFileAllowedTypeLabels,
  PROJECT_FILE_ACCEPT_ATTRIBUTE,
} from "@/features/projects/file-security";

export type AdminQuickActionProject = {
  id: string;
  name: string;
  clientCompany: string;
  milestones: Array<{
    id: string;
    title: string;
  }>;
};

type AdminQuickActionsProps = {
  projects: AdminQuickActionProject[];
};

const initialUploadState: ProjectActionResult = {
  success: false,
  message: "",
};

const quickActionDialogClassName =
  "gap-0 overflow-hidden border-border bg-popover p-0 shadow-2xl sm:max-w-2xl";
const quickActionHeaderClassName =
  "border-b border-border bg-popover px-6 py-5 pr-14";
const quickActionFormClassName = "space-y-5 bg-popover px-6 py-5";
const quickActionFieldClassName =
  "h-12 border-input bg-background text-base shadow-sm focus-visible:border-ring focus-visible:ring-ring/15";
const quickActionLabelClassName = "text-sm font-semibold text-foreground";

export function AdminQuickActions({ projects }: AdminQuickActionsProps) {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [approvalOpen, setApprovalOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Open quick actions"
            className="size-11 border-border bg-card/80 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Plus className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 p-2">
          <DropdownMenuLabel className="px-2 py-1.5">
            Quick actions
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild className="gap-3 px-2.5 py-2.5">
            <Link to="/admin/clients/new">
              <UserPlus className="size-4 text-slate-500" />
              <span>New Client</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="gap-3 px-2.5 py-2.5">
            <Link to="/admin/projects/new">
              <FolderPlus className="size-4 text-slate-500" />
              <span>New Project</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="gap-3 px-2.5 py-2.5"
            onSelect={() => setUploadOpen(true)}
          >
            <UploadCloud className="size-4 text-slate-500" />
            <span>Upload Deliverable</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="gap-3 px-2.5 py-2.5"
            onSelect={() => setApprovalOpen(true)}
          >
            <BadgeCheck className="size-4 text-slate-500" />
            <span>Request Approval</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <UploadDeliverableDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        projects={projects}
      />
      <RequestApprovalDialog
        open={approvalOpen}
        onOpenChange={setApprovalOpen}
        projects={projects}
      />
    </>
  );
}

function UploadDeliverableDialog({
  open,
  onOpenChange,
  projects,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: AdminQuickActionProject[];
}) {
  const uploadProjectFileAction = useActionMutation(
    uploadProjectFileActionRequest,
  );

  const router = useAppNavigation();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [uploadState, uploadAction, isUploading] = useActionState(
    uploadProjectFileAction,
    initialUploadState,
  );

  useEffect(() => {
    if (uploadState.success) {
      router.refresh();
    }
  }, [router, uploadState.success]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={quickActionDialogClassName}>
        <DialogHeader className={quickActionHeaderClassName}>
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <UploadCloud className="size-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-xl">Upload deliverable</DialogTitle>
              <DialogDescription className="mt-2 text-base leading-6">
                Attach a finished file to a project so it appears in project
                files.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form action={uploadAction}>
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="category" value="deliverable" />
          <input type="hidden" name="isVisibleToClient" value="on" />

          <div className={quickActionFormClassName}>
            <div className="space-y-2">
              <Label className={quickActionLabelClassName}>Project</Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger className={quickActionFieldClassName}>
                  <SelectValue placeholder="Choose project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name} - {project.clientCompany}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="quick-upload-label"
                className={quickActionLabelClassName}
              >
                Label
              </Label>
              <Input
                id="quick-upload-label"
                name="label"
                placeholder="Final dashboard handoff"
                disabled={isUploading}
                className={quickActionFieldClassName}
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="quick-upload-file"
                className={quickActionLabelClassName}
              >
                File
              </Label>
              <Input
                id="quick-upload-file"
                name="file"
                type="file"
                accept={PROJECT_FILE_ACCEPT_ATTRIBUTE}
                disabled={isUploading || projects.length === 0}
                className="h-12 border-input bg-background text-base shadow-sm file:mr-3 file:rounded-md file:bg-primary file:px-3 file:py-1.5 file:text-primary-foreground hover:border-ring focus-visible:border-ring"
              />
              <p className="text-xs text-slate-500">
                Allowed: {getProjectFileAllowedTypeLabels().join(", ")}.
              </p>
            </div>

            <ActionMessage result={uploadState} />
          </div>

          <DialogFooter className="m-0 rounded-none border-t border-border bg-muted px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isUploading}
              className="h-11 px-5"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isUploading || !projectId}
              className="h-11 px-5"
            >
              {isUploading ? <Loader2 className="size-4 animate-spin" /> : null}
              Upload file
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RequestApprovalDialog({
  open,
  onOpenChange,
  projects,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: AdminQuickActionProject[];
}) {
  const requestProjectApprovalAction = useActionMutation(
    requestProjectApprovalActionRequest,
  );

  const router = useAppNavigation();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [milestoneId, setMilestoneId] = useState("none");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState<ProjectActionResult>(initialUploadState);
  const [isPending, startTransition] = useTransition();
  const selectedProject = useMemo(
    () => projects.find((project) => project.id === projectId),
    [projectId, projects],
  );

  function submitApprovalRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    startTransition(async () => {
      const response = await requestProjectApprovalAction(projectId, {
        title,
        description,
        milestoneId: milestoneId === "none" ? undefined : milestoneId,
      });

      setResult(response);

      if (response.success) {
        setTitle("");
        setDescription("");
        setMilestoneId("none");
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={quickActionDialogClassName}>
        <DialogHeader className={quickActionHeaderClassName}>
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <BadgeCheck className="size-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-xl">Request approval</DialogTitle>
              <DialogDescription className="mt-2 text-base leading-6">
                Send a clear review request to the assigned client.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={submitApprovalRequest}>
          <div className={quickActionFormClassName}>
            <div className="space-y-2">
              <Label className={quickActionLabelClassName}>Project</Label>
              <Select
                value={projectId}
                onValueChange={(value) => {
                  setProjectId(value);
                  setMilestoneId("none");
                }}
              >
                <SelectTrigger className={quickActionFieldClassName}>
                  <SelectValue placeholder="Choose project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name} - {project.clientCompany}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className={quickActionLabelClassName}>Milestone</Label>
              <Select value={milestoneId} onValueChange={setMilestoneId}>
                <SelectTrigger className={quickActionFieldClassName}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">General approval</SelectItem>
                  {selectedProject?.milestones.map((milestone) => (
                    <SelectItem key={milestone.id} value={milestone.id}>
                      {milestone.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="quick-approval-title"
                className={quickActionLabelClassName}
              >
                Approval title
              </Label>
              <Input
                id="quick-approval-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Final deliverable review"
                disabled={isPending}
                className={quickActionFieldClassName}
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="quick-approval-message"
                className={quickActionLabelClassName}
              >
                Message
              </Label>
              <Textarea
                id="quick-approval-message"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Please review the latest deliverable and approve it or request changes."
                className="min-h-36 border-input bg-background text-base shadow-sm focus-visible:border-ring focus-visible:ring-ring/15"
                disabled={isPending}
              />
            </div>

            <ActionMessage result={result} />
          </div>

          <DialogFooter className="m-0 rounded-none border-t border-border bg-muted px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              className="h-11 px-5"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || !projectId}
              className="h-11 px-5"
            >
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Request approval
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ActionMessage({ result }: { result: ProjectActionResult }) {
  if (!result.message) {
    return null;
  }

  return (
    <p
      className={
        result.success
          ? "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
          : "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
      }
    >
      {result.message}
    </p>
  );
}
