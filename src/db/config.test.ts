import { describe, expect, test } from "bun:test";
import {
  assertSupabaseConfig,
  describeDatabaseConnection,
  readSupabaseConfig,
} from "@/db/config";

describe("supabase database config", () => {
  test("reads modern publishable and secret keys with legacy fallback", () => {
    const modern = readSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc",
      SUPABASE_SECRET_KEY: "sb_secret_xyz",
    });

    expect(modern).toEqual({
      url: "https://demo.supabase.co",
      publishableKey: "sb_publishable_abc",
      secretKey: "sb_secret_xyz",
    });

    const legacy = readSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "legacy-anon",
      SUPABASE_SERVICE_ROLE_KEY: "legacy-service",
    });

    expect(legacy).toEqual({
      url: "https://demo.supabase.co",
      publishableKey: "legacy-anon",
      secretKey: "legacy-service",
    });
  });

  test("uses publishable key for reads and secret key for server writes", () => {
    const env = {
      NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc",
      SUPABASE_SECRET_KEY: "sb_secret_xyz",
    };

    expect(assertSupabaseConfig("read", env).apiKey).toBe("sb_publishable_abc");
    expect(assertSupabaseConfig("write", env).apiKey).toBe("sb_secret_xyz");
  });

  test("throws clear errors when required Supabase env vars are missing", () => {
    expect(() => assertSupabaseConfig("read", {})).toThrow(
      "NEXT_PUBLIC_SUPABASE_URL",
    );
    expect(() =>
      assertSupabaseConfig("write", {
        NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
      }),
    ).toThrow("SUPABASE_SECRET_KEY");
  });

  test("formats a safe host summary without exposing keys", () => {
    expect(
      describeDatabaseConnection({
        NEXT_PUBLIC_SUPABASE_URL: "https://alearn-prod.supabase.co",
        SUPABASE_SECRET_KEY: "sb_secret_xyz",
      }),
    ).toBe("supabase · alearn-prod.supabase.co (secret-key)");

    expect(describeDatabaseConnection({})).toContain("not configured");
  });
});
