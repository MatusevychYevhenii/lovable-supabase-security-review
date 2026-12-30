// @vitest-environment node
import { describe, expect, it } from "vitest";

import { resolveSupabaseConfig } from "@/lib/supabase-config";

describe("which Supabase project the app talks to", () => {
  it("uses the address and key from the build settings when both are there", () => {
    expect(
      resolveSupabaseConfig({
        url: "https://other.supabase.co",
        publishableKey: "sb_publishable_other",
      }),
    ).toEqual({ url: "https://other.supabase.co", key: "sb_publishable_other" });
  });

  it("accepts the older name of the public key", () => {
    expect(
      resolveSupabaseConfig({ url: "https://other.supabase.co", anonKey: "anon-other" }),
    ).toEqual({ url: "https://other.supabase.co", key: "anon-other" });
  });

  it("falls back to the demo project when the build has no settings, as the published site does", () => {
    expect(resolveSupabaseConfig({})).toEqual({
      url: "https://bpkcoddcacohgzbxmxyj.supabase.co",
      key: "sb_publishable_f_NwZzPZKjLitjtbrO_R8w_h6xR-22H",
    });
  });

  it("treats empty settings as missing", () => {
    expect(resolveSupabaseConfig({ url: "", publishableKey: "" })).toEqual({
      url: "https://bpkcoddcacohgzbxmxyj.supabase.co",
      key: "sb_publishable_f_NwZzPZKjLitjtbrO_R8w_h6xR-22H",
    });
  });

  it("never mixes one project's address with another project's key", () => {
    expect(resolveSupabaseConfig({ url: "https://other.supabase.co" })).toEqual({
      url: "https://bpkcoddcacohgzbxmxyj.supabase.co",
      key: "sb_publishable_f_NwZzPZKjLitjtbrO_R8w_h6xR-22H",
    });
    expect(resolveSupabaseConfig({ publishableKey: "sb_publishable_other" })).toEqual({
      url: "https://bpkcoddcacohgzbxmxyj.supabase.co",
      key: "sb_publishable_f_NwZzPZKjLitjtbrO_R8w_h6xR-22H",
    });
  });
});
