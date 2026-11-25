import { describe, expect, test } from "bun:test";
import {
  assertSupabaseConfig,
  describeDatabaseConnection,
  readSupabaseConfig,
} from "@/db/config";

describe("supabase database config", () => {
  test("reads url, anon key, and service role key from environment", () => {
    const config = readSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-123",
      SUPABASE_SERVICE_ROLE_KEY: "service-456",
    });

    expect(config).toEqual({
      url: "https://demo.supabase.co",
      anonKey: "anon-123",
      serviceRoleKey: "service-456",
    });
  });

  test("throws clear errors when required Supabase env vars are missing", () => {
    expect(() => assertSupabaseConfig("read", {})).toThrow(
      "NEXT_PUBLIC_SUPABASE_URL",
    );
    expect(() =>
      assertSupabaseConfig("write", {
        NEXT_PUBLIC_SUPABASE_URL: "https://demo.supabase.co",
      }),
    ).toThrow("SUPABASE_SERVICE_ROLE_KEY");
  });

  test("formats a safe host summary without exposing keys", () => {
    expect(
      describeDatabaseConnection({
        NEXT_PUBLIC_SUPABASE_URL: "https://alearn-prod.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "super-secret-key",
      }),
    ).toBe("supabase · alearn-prod.supabase.co (service-role)");

    expect(describeDatabaseConnection({})).toContain("not configured");
  });
});
