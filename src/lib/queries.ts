import { queryOptions } from "@tanstack/react-query";

import { CONTRACTS_BUCKET, supabase } from "./supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const companiesQuery = queryOptions({
  queryKey: ["companies"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("companies")
      .select("id, name, created_by, created_at")
      .order("name");
    if (error) throw new Error(error.message);
    return data;
  },
});

export const allInvoicesQuery = queryOptions({
  queryKey: ["invoices", "all"],
  queryFn: async () => {
    const { data, error } = await supabase.from("invoices").select("company_id, amount, status");
    if (error) throw new Error(error.message);
    return data;
  },
});

export const companyQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["company", companyId],
    queryFn: async () => {
      if (!UUID.test(companyId)) return null;
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, created_by, created_at")
        .eq("id", companyId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const documentsQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["documents", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("id, company_id, title, body, created_by, created_at")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const invoicesQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["invoices", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select("id, company_id, customer, amount, status, created_at")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const membersQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["members", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_members")
        .select("company_id, user_id, email, role, created_at")
        .eq("company_id", companyId)
        .order("created_at");
      if (error) throw new Error(error.message);
      return data;
    },
  });

/** Open invitations of a company. The database shows them to the owner only. */
export const invitesQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["invites", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_invites")
        .select("company_id, email, created_at")
        .eq("company_id", companyId)
        .order("created_at");
      if (error) throw new Error(error.message);
      return data;
    },
  });

/** Invitations addressed to the signed-in person's confirmed email. */
export const myInvitationsQuery = queryOptions({
  queryKey: ["my-invitations"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("my_invitations");
    if (error) throw new Error(error.message);
    return data;
  },
});

/** The signed-in person's own email drafts for a company. */
export const emailDraftsQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["email-drafts", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("email_drafts")
        .select("id, company_id, to_email, subject, body, created_at")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const sentEmailsQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["sent-emails", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sent_emails")
        .select("id, company_id, to_email, subject, body, sent_by, created_at")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const contractsQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["contracts", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(CONTRACTS_BUCKET)
        .list(companyId, { sortBy: { column: "created_at", order: "desc" } });
      if (error) throw new Error(error.message);
      return data
        .filter((file) => file.id !== null)
        .map((file) => ({
          name: file.name,
          path: `${companyId}/${file.name}`,
          createdAt: file.created_at,
          size: typeof file.metadata?.["size"] === "number" ? file.metadata["size"] : null,
        }));
    },
  });
