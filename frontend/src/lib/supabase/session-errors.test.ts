import { describe, expect, it } from "vitest";
import { isInvalidSupabaseSessionError } from "./session-errors";

describe("isInvalidSupabaseSessionError", () => {
  it("recognizes a deleted user or revoked session", () => {
    expect(
      isInvalidSupabaseSessionError({
        name: "AuthApiError",
        status: 403,
        code: "user_not_found",
      }),
    ).toBe(true);
    expect(
      isInvalidSupabaseSessionError({
        name: "AuthApiError",
        status: 403,
        code: "session_not_found",
      }),
    ).toBe(true);
  });

  it("does not treat unrelated auth or transient errors as an invalid session", () => {
    expect(
      isInvalidSupabaseSessionError({
        name: "AuthApiError",
        status: 400,
        code: "invalid_credentials",
      }),
    ).toBe(false);
    expect(
      isInvalidSupabaseSessionError({
        name: "AuthRetryableFetchError",
        status: 503,
      }),
    ).toBe(false);
  });
});
