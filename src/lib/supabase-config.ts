// Which Supabase project the app talks to.
// The address and the publishable key are public by design: every visitor's browser receives them,
// and the database rules are what protects the data. They are the same two values Lovable keeps in
// src/integrations/supabase/client.ts. A build without the settings (the published site) uses them,
// so the app never ships pointing at nothing. Never put a secret or service-role key here.
const DEMO_PROJECT = {
  url: "https://bpkcoddcacohgzbxmxyj.supabase.co",
  key: "sb_publishable_f_NwZzPZKjLitjtbrO_R8w_h6xR-22H",
} as const;

export type SupabaseSettings = {
  url?: string | undefined;
  publishableKey?: string | undefined;
  anonKey?: string | undefined;
};

/** The settings win only as a pair, so one project's address is never used with another's key. */
export function resolveSupabaseConfig(settings: SupabaseSettings): { url: string; key: string } {
  const key = settings.publishableKey || settings.anonKey;
  if (settings.url && key) return { url: settings.url, key };
  return { ...DEMO_PROJECT };
}
