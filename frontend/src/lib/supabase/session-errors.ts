type AuthResponseError = {
  name?: unknown;
  status?: unknown;
  code?: unknown;
};

const invalidSessionCodes = new Set([
  "bad_jwt",
  "invalid_jwt",
  "refresh_token_already_used",
  "refresh_token_not_found",
  "session_expired",
  "session_not_found",
  "user_not_found",
]);

export function isInvalidSupabaseSessionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  const authError = error as AuthResponseError;
  if (authError.name !== "AuthApiError") return false;

  return (
    authError.status === 401 ||
    authError.status === 404 ||
    (typeof authError.code === "string" && invalidSessionCodes.has(authError.code))
  );
}
