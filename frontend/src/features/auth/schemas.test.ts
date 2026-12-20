import { describe, expect, it } from "vitest";
import { registerSchema, resetPasswordSchema } from "./schemas";

describe("authentication schemas", () => {
  it("accepts a valid registration and normalizes email and names", () => {
    const result = registerSchema.safeParse({
      fullName: "  Alex Morgan ",
      organizationName: "  Northstar Studio ",
      email: "  alex@example.com ",
      password: "strong-password-123",
      confirmPassword: "strong-password-123",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("alex@example.com");
      expect(result.data.fullName).toBe("Alex Morgan");
    }
  });

  it("rejects short passwords and malformed email addresses", () => {
    const result = registerSchema.safeParse({
      fullName: "Alex Morgan",
      organizationName: "Northstar Studio",
      email: "not-an-email",
      password: "short",
      confirmPassword: "short",
    });

    expect(result.success).toBe(false);
  });

  it("rejects mismatched registration passwords and overlong fields", () => {
    expect(registerSchema.safeParse({
      fullName: "Alex Morgan",
      organizationName: "Northstar Studio",
      email: "alex@example.com",
      password: "a-good-passphrase-123",
      confirmPassword: "a-different-passphrase-123",
    }).success).toBe(false);
    expect(registerSchema.safeParse({
      fullName: "A".repeat(101),
      organizationName: "Northstar Studio",
      email: "alex@example.com",
      password: "a-good-passphrase-123",
      confirmPassword: "a-good-passphrase-123",
    }).success).toBe(false);
  });

  it("requires reset passwords to match", () => {
    const result = resetPasswordSchema.safeParse({
      password: "new-password-123",
      confirmPassword: "different-password",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["confirmPassword"]);
    }
  });
});
