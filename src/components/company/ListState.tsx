import type { ReactNode } from "react";

/** Shared loading / error / empty wrapper for the lists on a company page. */
export function ListState({
  isPending,
  error,
  isEmpty,
  emptyText,
  children,
}: {
  isPending: boolean;
  error: Error | null;
  isEmpty: boolean;
  emptyText: string;
  children: ReactNode;
}) {
  if (isPending) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn't load this list: {error.message}
      </p>
    );
  }
  if (isEmpty) {
    return (
      <p className="rounded-lg border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
        {emptyText}
      </p>
    );
  }
  return <>{children}</>;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
