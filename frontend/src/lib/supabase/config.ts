export function isSupabaseConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  return Boolean(
    url &&
      key &&
      !url.includes("your-project") &&
      !key.includes("your-supabase"),
  );
}

export function getSupabaseUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!url) {
    throw new Error("Missing required environment variable: NEXT_PUBLIC_SUPABASE_URL");
  }
  if (url.includes("your-project")) {
    throw new Error("Replace the placeholder NEXT_PUBLIC_SUPABASE_URL with your Supabase project URL.");
  }

  return url;
}

export function getSupabaseAnonKey() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!key) {
    throw new Error("Missing required environment variable: NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  if (key.includes("your-supabase")) {
    throw new Error("Replace the placeholder NEXT_PUBLIC_SUPABASE_ANON_KEY with your Supabase anon key.");
  }

  return key;
}
