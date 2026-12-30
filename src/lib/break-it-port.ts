import type { AssistantAnswer, BreakItPort, PortError } from "./break-it";
import { supabase } from "./supabase";

type Ask = (companyId: string, question: string) => Promise<AssistantAnswer>;

const portError = (error: { message: string; code?: string } | null): PortError | null =>
  error ? { message: error.message, code: error.code } : null;

/**
 * The "Try to break it" steps against the real project, as the signed-in person: the same browser
 * client the rest of the app uses, so the database's access rules decide every answer.
 */
export function supabaseBreakItPort(userId: string, ask: Ask): BreakItPort {
  return {
    invoiceCompanyIds: async (companyId) => {
      let query = supabase.from("invoices").select("company_id");
      if (companyId) query = query.eq("company_id", companyId);
      const { data, error } = await query.limit(1000);
      return {
        companyIds: data ? data.map((row) => row.company_id) : null,
        error: portError(error),
      };
    },
    countDocuments: async (companyId) => {
      const { data, error } = await supabase
        .from("documents")
        .select("id")
        .eq("company_id", companyId)
        .limit(1000);
      return { count: data ? data.length : null, error: portError(error) };
    },
    addInvoice: async (companyId, customer) => {
      const { error } = await supabase
        .from("invoices")
        .insert({ company_id: companyId, customer, amount: 1, status: "open" });
      return { error: portError(error) };
    },
    removeInvoices: async (companyId, customer) => {
      await supabase.from("invoices").delete().eq("company_id", companyId).eq("customer", customer);
    },
    removeDocumentsByTitle: async (companyId, title) => {
      const { error } = await supabase
        .from("documents")
        .delete()
        .eq("company_id", companyId)
        .eq("title", title);
      return { error: portError(error) };
    },
    addDocument: async (companyId, title, body) => {
      const { error } = await supabase
        .from("documents")
        .insert({ company_id: companyId, created_by: userId, title, body });
      return { error: portError(error) };
    },
    ask,
  };
}
