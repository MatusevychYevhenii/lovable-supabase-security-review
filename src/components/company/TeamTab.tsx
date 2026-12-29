import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { membersQuery } from "@/lib/queries";
import { supabase } from "@/lib/supabase";

import { ListState } from "./ListState";

const emailSchema = z.string().trim().email().max(320);

export function TeamTab({ companyId, userId }: { companyId: string; userId: string }) {
  const queryClient = useQueryClient();
  const members = useQuery(membersQuery(companyId));
  const [email, setEmail] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["members", companyId] });
  const isOwner = members.data?.some((m) => m.user_id === userId && m.role === "owner") ?? false;

  const add = useMutation({
    mutationFn: async (address: string) => {
      const { error } = await supabase.rpc("add_teammate", {
        _company_id: companyId,
        _email: address,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setEmail("");
      toast.success("Teammate added.");
      await refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase
        .from("company_members")
        .delete()
        .eq("company_id", companyId)
        .eq("user_id", memberId);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: (error) => toast.error(error.message),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      toast.error("Enter a valid email address.");
      return;
    }
    add.mutate(parsed.data);
  }

  return (
    <div className="space-y-6">
      {isOwner ? (
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4"
        >
          <div className="min-w-48 flex-1 space-y-1.5">
            <Label htmlFor="teammate-email">Teammate's email</Label>
            <Input
              id="teammate-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={add.isPending}>
            {add.isPending ? "Adding…" : "Add teammate"}
          </Button>
          <p className="w-full text-xs text-muted-foreground">
            They need to have signed up to PlanPebble with this email first.
          </p>
        </form>
      ) : (
        !members.isPending && (
          <p className="text-sm text-muted-foreground">Only the owner can add teammates.</p>
        )
      )}

      <ListState
        isPending={members.isPending}
        error={members.error}
        isEmpty={members.data?.length === 0}
        emptyText="No teammates yet."
      >
        <ul className="divide-y rounded-lg border bg-card">
          {members.data?.map((member) => (
            <li
              key={member.user_id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3"
            >
              <p className="truncate text-sm text-foreground">
                {member.email}
                {member.user_id === userId && <span className="text-muted-foreground"> (you)</span>}
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant={member.role === "owner" ? "default" : "secondary"}>
                  {member.role === "owner" ? "Owner" : "Teammate"}
                </Badge>
                {isOwner && member.user_id !== userId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(member.user_id)}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </ListState>
    </div>
  );
}
