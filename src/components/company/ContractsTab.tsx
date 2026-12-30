import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Trash2, Upload } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { contractsQuery } from "@/lib/queries";
import { CONTRACTS_BUCKET, supabase } from "@/lib/supabase";

import { formatDate, ListState } from "./ListState";

const MAX_BYTES = 10 * 1024 * 1024;

/** Storage-safe file name that stays unique inside the company's folder. */
function storageName(original: string): string {
  const safe = original.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-120) || "file";
  return `${Date.now()}-${safe}`;
}

const displayName = (name: string) => name.replace(/^\d+-/, "");

export function ContractsTab({
  companyId,
  isGuest = false,
}: {
  companyId: string;
  isGuest?: boolean;
}) {
  const queryClient = useQueryClient();
  const files = useQuery(contractsQuery(companyId));
  const inputRef = useRef<HTMLInputElement>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["contracts", companyId] });
  const onError = (error: Error) => toast.error(error.message);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > MAX_BYTES) throw new Error("Files can be up to 10 MB.");
      const { error } = await supabase.storage
        .from(CONTRACTS_BUCKET)
        .upload(`${companyId}/${storageName(file.name)}`, file);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("File uploaded.");
      await refresh();
    },
    onError,
    onSettled: () => {
      if (inputRef.current) inputRef.current.value = "";
    },
  });

  const download = useMutation({
    mutationFn: async (file: { path: string; name: string }) => {
      const { data, error } = await supabase.storage.from(CONTRACTS_BUCKET).download(file.path);
      if (error) throw new Error(error.message);
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = displayName(file.name);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (path: string) => {
      const { error } = await supabase.storage.from(CONTRACTS_BUCKET).remove([path]);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError,
  });

  // The database refuses a guest's upload; the screen says so instead of offering the button.
  if (isGuest) {
    return (
      <p
        role="note"
        className="rounded-lg border border-dashed bg-card p-4 text-sm text-muted-foreground"
      >
        Guests can't upload files. With an account, each company keeps its contract files in a
        private folder that only its team can open.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4">
        <input
          ref={inputRef}
          id="contract-file"
          type="file"
          className="sr-only"
          aria-label="Choose a contract file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload.mutate(file);
          }}
        />
        <Button disabled={upload.isPending} onClick={() => inputRef.current?.click()}>
          <Upload className="size-4" aria-hidden="true" />
          {upload.isPending ? "Uploading…" : "Upload contract"}
        </Button>
        <p className="text-sm text-muted-foreground">Up to 10 MB per file.</p>
      </div>

      <ListState
        isPending={files.isPending}
        error={files.error}
        isEmpty={files.data?.length === 0}
        emptyText="No contract files yet."
      >
        <ul className="divide-y rounded-lg border bg-card">
          {files.data?.map((file) => (
            <li
              key={file.path}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {displayName(file.name)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(file.createdAt)}
                  {file.size !== null && ` · ${Math.max(1, Math.round(file.size / 1024))} KB`}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={download.isPending}
                  onClick={() => download.mutate(file)}
                >
                  <Download className="size-4" aria-hidden="true" />
                  Download
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${displayName(file.name)}`}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(file.path)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </ListState>
    </div>
  );
}
