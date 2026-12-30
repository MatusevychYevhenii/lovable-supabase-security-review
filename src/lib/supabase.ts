import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { resolveSupabaseConfig } from "./supabase-config";

// Public values of the connected Supabase project (safe for the browser).
const config = resolveSupabaseConfig({
  url: import.meta.env.VITE_SUPABASE_URL,
  publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
});

// Always true since the app falls back to the demo project's public values (see supabase-config.ts).
// Kept so the pages that check it need no change.
export const isSupabaseConfigured: boolean = true;

export const supabase = createClient<Database>(config.url, config.key);

export const CONTRACTS_BUCKET = "contracts";
