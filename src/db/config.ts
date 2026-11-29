export interface SupabaseEnvConfig {
  url: string;
  publishableKey: string;
  secretKey: string;
}

export function readSupabaseConfig(
  env: Record<string, string | undefined> = process.env,
): SupabaseEnvConfig {
  const url = (env.NEXT_PUBLIC_SUPABASE_URL ?? env.SUPABASE_URL ?? "").trim();

  // Prefer Supabase's modern Publishable & Secret keys, falling back to legacy anon/service_role names
  const publishableKey = (
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    env.SUPABASE_ANON_KEY ??
    ""
  ).trim();

  const secretKey = (
    env.SUPABASE_SECRET_KEY ??
    env.SUPABASE_SERVICE_ROLE_KEY ??
    ""
  ).trim();

  return { url, publishableKey, secretKey };
}

export function assertSupabaseConfig(
  mode: "read" | "write" = "read",
  env: Record<string, string | undefined> = process.env,
): { url: string; apiKey: string } {
  const { url, publishableKey, secretKey } = readSupabaseConfig(env);

  if (!url) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL. Add your Supabase project URL to .env (see .env.example).",
    );
  }

  // Public reads honor RLS with the Publishable key; server writes use the Secret key to bypass RLS.
  const apiKey =
    mode === "write"
      ? secretKey || publishableKey
      : publishableKey || secretKey;

  if (!apiKey) {
    const expected =
      mode === "write"
        ? "SUPABASE_SECRET_KEY (sb_secret_...)"
        : "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (sb_publishable_...)";
    throw new Error(
      `Missing ${expected}. Add your Supabase API key to .env (see .env.example).`,
    );
  }

  return { url, apiKey };
}

export function describeDatabaseConnection(
  env: Record<string, string | undefined> = process.env,
): string {
  const { url, publishableKey, secretKey } = readSupabaseConfig(env);
  if (!url) {
    return "Supabase (not configured — set NEXT_PUBLIC_SUPABASE_URL)";
  }

  try {
    const host = new URL(url).host;
    let keyMode = "no-key";
    if (secretKey) {
      keyMode = secretKey.startsWith("sb_publishable_")
        ? "publishable-key-only"
        : "secret-key";
    } else if (publishableKey) {
      keyMode = "publishable-key";
    }
    return `supabase · ${host} (${keyMode})`;
  } catch {
    return "supabase (invalid NEXT_PUBLIC_SUPABASE_URL)";
  }
}
