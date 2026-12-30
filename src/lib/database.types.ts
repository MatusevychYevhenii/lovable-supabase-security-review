export type InvoiceStatus = "open" | "paid" | "overdue";

export type Company = { id: string; name: string; created_by: string; created_at: string };
export type CompanyMember = {
  company_id: string;
  user_id: string;
  email: string;
  role: "owner" | "member";
  created_at: string;
};
export type DocumentRow = {
  id: string;
  company_id: string;
  title: string;
  body: string;
  created_by: string;
  created_at: string;
};
export type Invoice = {
  id: string;
  company_id: string;
  customer: string;
  amount: number;
  status: InvoiceStatus;
  created_at: string;
};
export type SentEmail = {
  id: string;
  company_id: string;
  to_email: string;
  subject: string;
  body: string;
  sent_by: string;
  created_at: string;
};

export type CompanyInvite = {
  company_id: string;
  email: string;
  invited_by: string;
  created_at: string;
};
export type EmailDraftRow = {
  id: string;
  company_id: string;
  created_by: string;
  to_email: string;
  subject: string;
  body: string;
  created_at: string;
};
export type MyInvitation = { company_id: string; company_name: string; invited_at: string };

export type Database = {
  public: {
    Tables: {
      companies: {
        Row: Company;
        Insert: { name: string; created_by: string };
        Update: { name?: string };
        Relationships: [];
      };
      company_members: {
        Row: CompanyMember;
        Insert: { company_id: string; user_id: string; email: string; role: "owner" | "member" };
        Update: { role?: "owner" | "member" };
        Relationships: [];
      };
      documents: {
        Row: DocumentRow;
        Insert: { company_id: string; title: string; body: string; created_by: string };
        Update: { title?: string; body?: string };
        Relationships: [];
      };
      invoices: {
        Row: Invoice;
        Insert: { company_id: string; customer: string; amount: number; status: InvoiceStatus };
        Update: { customer?: string; amount?: number; status?: InvoiceStatus };
        Relationships: [];
      };
      sent_emails: {
        Row: SentEmail;
        // Written only by send_email_draft: the database refuses direct inserts.
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      company_invites: {
        Row: CompanyInvite;
        // Written only by add_teammate. Owners can read and delete.
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      email_drafts: {
        Row: EmailDraftRow;
        Insert: {
          company_id: string;
          to_email: string;
          subject: string;
          body: string;
          created_by: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_company: { Args: { _name: string; _with_samples?: boolean }; Returns: string };
      add_teammate: { Args: { _company_id: string; _email: string }; Returns: undefined };
      my_invitations: { Args: Record<PropertyKey, never>; Returns: MyInvitation[] };
      accept_invitation: { Args: { _company_id: string }; Returns: undefined };
      decline_invitation: { Args: { _company_id: string }; Returns: undefined };
      leave_company: { Args: { _company_id: string }; Returns: boolean };
      take_assistant_slot: { Args: Record<PropertyKey, never>; Returns: boolean };
      // True for a guest (a Supabase anonymous user). Added by 0004_guest_access.sql.
      is_guest: { Args: Record<PropertyKey, never>; Returns: boolean };
      send_email_draft: { Args: { _draft_id: string }; Returns: boolean };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
