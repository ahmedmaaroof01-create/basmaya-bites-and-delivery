import { describe, expect, it } from "vitest";
import { buildSupabaseHeaders } from "../lib/supabase-api";

describe("Supabase request headers", () => {
  it("uses the publishable key as apikey without fabricating a bearer session", () => {
    const headers = buildSupabaseHeaders("sb_publishable_example");
    expect(headers.get("apikey")).toBe("sb_publishable_example");
    expect(headers.has("Authorization")).toBe(false);
  });

  it("uses the authenticated access token for protected requests", () => {
    const headers = buildSupabaseHeaders("sb_publishable_example", "user-access-token");
    expect(headers.get("apikey")).toBe("sb_publishable_example");
    expect(headers.get("Authorization")).toBe("Bearer user-access-token");
  });

  it("preserves additional request headers", () => {
    const headers = buildSupabaseHeaders("sb_publishable_example", undefined, { "X-Client-Info": "mat3amkom-test" });
    expect(headers.get("X-Client-Info")).toBe("mat3amkom-test");
  });
});
