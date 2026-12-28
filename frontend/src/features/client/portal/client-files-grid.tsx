import { Download, File, FileText, ImageIcon } from "lucide-react";
import { apiHref } from "@/api/client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ClientPortalFile } from "@/features/client/portal/types";
import { formatShortDate } from "@/lib/format";

type ClientFilesGridProps = {
  files: ClientPortalFile[];
};

function getFileIcon(type: ClientPortalFile["type"]) {
  if (type === "image") return ImageIcon;
  if (type === "docx") return File;
  return FileText;
}

export function ClientFilesGrid({ files }: ClientFilesGridProps) {
  if (files.length === 0) {
    return (
      <Card className="rounded-lg border-slate-200 shadow-sm">
        <CardContent className="p-6 text-sm leading-6 text-slate-600">
          No files uploaded yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {files.map((file) => {
        const Icon = getFileIcon(file.type);

        return (
          <Card key={file.id} className="rounded-lg border-slate-200 shadow-sm">
            <CardContent className="p-5">
              <div className="grid size-12 place-items-center rounded-lg bg-slate-100 text-slate-700">
                <Icon className="size-6" />
              </div>

              <p className="mt-4 break-words font-semibold text-slate-950">
                {file.name}
              </p>
              <p className="mt-1 break-words text-sm text-slate-500">
                {file.category}
              </p>

              <div className="mt-4 space-y-1 text-sm text-slate-600">
                <p>Type: {file.type.toUpperCase()}</p>
                <p>Size: {file.size}</p>
                <p>Uploaded: {formatShortDate(file.uploadedAt)}</p>
              </div>

              <Button asChild variant="outline" className="mt-5 w-full">
                <a href={apiHref(`/client/files/${file.id}/download`)}>
                  <Download className="mr-2 size-4" />
                  Download
                </a>
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
