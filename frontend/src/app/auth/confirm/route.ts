import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSafeInternalPath } from "@/lib/auth/redirects";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const otpTypeSchema = z.enum(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const tokenHash = searchParams.get("token_hash");
  const parsedType = otpTypeSchema.safeParse(searchParams.get("type"));
  const nextPath = getSafeInternalPath(searchParams.get("next"), request.url);

  if (!tokenHash || !parsedType.success) {
    return NextResponse.redirect(new URL("/login?error=invalid-link", request.url));
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: parsedType.data,
  });

  if (error) {
    return NextResponse.redirect(new URL("/login?error=expired-link", request.url));
  }

  if (parsedType.data === "invite") {
    const { error: acceptanceError } = await supabase.rpc("accept_organization_invitations");
    if (acceptanceError) {
      throw new Error(`Could not accept the organization invitation: ${acceptanceError.message}`);
    }
  }

  return NextResponse.redirect(new URL(nextPath, request.url));
}
