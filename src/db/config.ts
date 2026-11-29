export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
}

export function readSupabaseConfig(
  env: Record<string, string | undefined> = process.env,
): SupabaseEnvConfig {
  const url = (env.NEXT_PUBLIC_SUPABASE_URL ?? env.SUPABASE_URL ?? "").trim();
  const anonKey = (
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    env.SUPABASE_ANON_KEY ??
    ""
  ).trim();
  const serviceRoleKey = (
    env.SUPABASE_SERVICE_ROLE_KEY ??
    env.SUPABASE_SECRET_KEY ??
    ""
  ).trim();

  return { url, anonKey, serviceRoleKey };
}

export function assertSupabaseConfig(
  mode: "read" | "write" = "read",
  env: Record<string, string | undefined> = process.env,
): { url: string; apiKey: string } {
  const { url, anonKey, serviceRoleKey } = readSupabaseConfig(env);

  if (!url) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL. Add your Supabase URL to .env.local (see .env.example).",
    );
  }

  const apiKey =
    mode === "write" ? serviceRoleKey || anonKey : serviceRoleKey || anonKey;

  if (!apiKey) {
    const expected =
      mode === "write"
        ? "SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)"
        : "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY (or SUPABASE_SERVICE_ROLE_KEY)";
    throw new Error(
      `Missing ${expected}. Add your Supabase API key to .env.local (see .env.example).`,
    );
  }

  return { url, apiKey };
}

export function describeDatabaseConnection(
  env: Record<string, string | undefined> = process.env,
): string {
  const { url, serviceRoleKey, anonKey } = readSupabaseConfig(env);
  if (!url) {
    return "Supabase (not configured — set NEXT_PUBLIC_SUPABASE_URL)";
  }

  try {
    const host = new URL(url).host;
    let keyMode = "no-key";
    if (serviceRoleKey) {
      keyMode = serviceRoleKey.startsWith("sb_publishable_")
        ? "publishable-key"
        : "service-role";
    } else if (anonKey) {
      keyMode = "publishable/anon-key";
    }
    return `supabase · ${host} (${keyMode})`;
  } catch {
    return "supabase (invalid NEXT_PUBLIC_SUPABASE_URL)";
  }
}
