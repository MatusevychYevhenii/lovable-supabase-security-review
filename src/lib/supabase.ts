import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";

// Public values of the connected Supabase project (safe for the browser).
const url = import.meta.env.VITE_SUPABASE_URL ?? "";
const key =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured = url !== "" && key !== "";

// Without a connected project the client points at a placeholder so the app still renders;
// pages check isSupabaseConfigured and show a notice instead of calling it.
export const supabase = createClient<Database>(
  isSupabaseConfigured ? url : "https://not-connected.invalid",
  isSupabaseConfigured ? key : "not-connected",
);

export const CONTRACTS_BUCKET = "contracts";
