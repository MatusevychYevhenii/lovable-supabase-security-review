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
        Insert: {
          company_id: string;
          to_email: string;
          subject: string;
          body: string;
          sent_by: string;
        };
        Update: { subject?: string };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_company: { Args: { _name: string; _with_samples?: boolean }; Returns: string };
      add_teammate: { Args: { _company_id: string; _email: string }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
