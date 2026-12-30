import type { GuestPort } from "./guest";
import { supabase } from "./supabase";

/** The "Try the demo" steps against the real project, as the caller. */
export const supabaseGuestPort: GuestPort = {
  hasSession: async () => {
    const { data } = await supabase.auth.getSession();
    return data.session !== null;
  },
  signInAsGuest: async () => {
    const { error } = await supabase.auth.signInAnonymously();
    return {
      error: error ? { message: error.message, code: error.code, status: error.status } : null,
    };
  },
  firstCompanyId: async () => {
    const { data, error } = await supabase
      .from("companies")
      .select("id")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    return { id: data?.id ?? null, error: error ? error.message : null };
  },
  createSampleCompany: async (name) => {
    const { data, error } = await supabase.rpc("create_company", { _name: name });
    return { id: data ?? null, error: error ? error.message : null };
  },
};
