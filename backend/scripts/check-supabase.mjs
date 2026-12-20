import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { join } from "node:path";

nextEnv.loadEnvConfig(join(process.cwd(), "frontend"));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (
  !url ||
  !serviceRoleKey ||
  url.includes("your-project") ||
  serviceRoleKey.includes("your-supabase")
) {
  throw new Error(
    "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local before checking the database.",
  );
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const { error } = await supabase.from("organizations").select("id").limit(1);

if (error) {
  throw new Error(`Supabase connection check failed: ${error.message}`);
}

console.log("Supabase connection succeeded; organizations table is reachable.");
