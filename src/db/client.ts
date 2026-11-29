import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { assertSupabaseConfig } from "@/db/config";

const globalForSupabase = globalThis as unknown as {
  alearnSupabaseClients?: Map<string, SupabaseClient>;
};

export function getSupabaseClient(
  mode: "read" | "write" = "read",
): SupabaseClient {
  const { url, apiKey } = assertSupabaseConfig(mode);
  const cacheKey = `${url}::${apiKey.slice(0, 12)}`;

  if (!globalForSupabase.alearnSupabaseClients) {
    globalForSupabase.alearnSupabaseClients = new Map();
  }

  const cached = globalForSupabase.alearnSupabaseClients.get(cacheKey);
  if (cached) {
    return cached;
  }

  const client = createClient(url, apiKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  globalForSupabase.alearnSupabaseClients.set(cacheKey, client);
  return client;
}

export function throwIfSupabaseError(
  error: {
    message?: string;
    code?: string;
    details?: string;
    hint?: string;
  } | null,
  context: string,
  status?: number,
): void {
  if (!error) {
    return;
  }

  const parts = [
    error.message?.trim(),
    error.code ? `[${error.code}]` : "",
    status ? `(HTTP ${status})` : "",
    error.details?.trim(),
    error.hint?.trim(),
  ].filter(Boolean);

  throw new Error(
    parts.length > 0 ? `${context}: ${parts.join(" ")}` : `${context}`,
  );
}
