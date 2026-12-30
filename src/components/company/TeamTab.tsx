import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { invitesQuery, membersQuery } from "@/lib/queries";
import { supabase } from "@/lib/supabase";

import { ListState } from "./ListState";

const emailSchema = z.string().trim().email().max(320);

export function TeamTab({
  companyId,
  userId,
  isGuest = false,
}: {
  companyId: string;
  userId: string;
  isGuest?: boolean;
}) {
  const queryClient = useQueryClient();
  const members = useQuery(membersQuery(companyId));
  const [email, setEmail] = useState("");
  const navigate = useNavigate();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["members", companyId] }),
      queryClient.invalidateQueries({ queryKey: ["invites", companyId] }),
    ]);
  const isOwner = members.data?.some((m) => m.user_id === userId && m.role === "owner") ?? false;
  const isMember = members.data?.some((m) => m.user_id === userId && m.role === "member") ?? false;
  // The database shows open invitations to the owner only, so only the owner asks for them.
  const invites = useQuery({ ...invitesQuery(companyId), enabled: isOwner });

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
      // The same message for every address: the app must not reveal who has an account.
      toast.success("Invitation saved. They will see it when they sign in with this address.");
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

  const cancelInvite = useMutation({
    mutationFn: async (address: string) => {
      const { error } = await supabase
        .from("company_invites")
        .delete()
        .eq("company_id", companyId)
        .eq("email", address);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: (error) => toast.error(error.message),
  });

  const leave = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("leave_company", { _company_id: companyId });
      if (error) throw new Error(error.message);
      if (data !== true) throw new Error("You couldn't leave this company.");
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["companies"] }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      ]);
      await navigate({ to: "/dashboard" });
    },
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
      {isGuest ? (
        <p
          role="note"
          className="rounded-lg border border-dashed bg-card p-4 text-sm text-muted-foreground"
        >
          Guests can't invite teammates. With an account, the owner invites by email and the person
          joins only after accepting.
        </p>
      ) : isOwner ? (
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
            {add.isPending ? "Inviting…" : "Invite teammate"}
          </Button>
          <p className="w-full text-xs text-muted-foreground">
            They join after they sign in with this email and accept the invitation.
          </p>
        </form>
      ) : (
        !members.isPending && (
          <p className="text-sm text-muted-foreground">Only the owner can add teammates.</p>
        )
      )}

      {isOwner && invites.data && invites.data.length > 0 && (
        <section aria-label="Open invitations">
          <h3 className="text-sm font-medium text-foreground">Open invitations</h3>
          <ul className="mt-2 divide-y rounded-lg border border-dashed bg-card">
            {invites.data.map((invite) => (
              <li
                key={invite.email}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3"
              >
                <p className="truncate text-sm text-foreground">{invite.email}</p>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={cancelInvite.isPending}
                  onClick={() => cancelInvite.mutate(invite.email)}
                >
                  Cancel
                </Button>
              </li>
            ))}
          </ul>
        </section>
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
                {member.email || "Guest"}
                {member.user_id === userId && <span className="text-muted-foreground"> (you)</span>}
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant={member.role === "owner" ? "default" : "secondary"}>
                  {member.role === "owner" ? "Owner" : "Teammate"}
                </Badge>
                {isMember && member.user_id === userId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={leave.isPending}
                    onClick={() => leave.mutate()}
                  >
                    Leave
                  </Button>
                )}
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
