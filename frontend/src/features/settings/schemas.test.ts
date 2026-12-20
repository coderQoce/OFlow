import { describe, expect, it } from "vitest";
import { changePasswordSchema, organizationSettingsSchema, profileSettingsSchema } from "./schemas";

describe("settings schemas", () => {
  it("allows an optional empty avatar URL", () => {
    expect(profileSettingsSchema.safeParse({ fullName: "Alex Morgan", avatarUrl: "" }).success).toBe(true);
  });

  it("rejects mismatched password changes", () => {
    expect(changePasswordSchema.safeParse({
      currentPassword: "old-password",
      password: "new-password-123",
      confirmPassword: "different-password",
    }).success).toBe(false);
  });

  it("requires a lowercase, URL-safe workspace slug", () => {
    expect(organizationSettingsSchema.safeParse({ name: "Northstar Studio", slug: "Northstar Studio" }).success).toBe(false);
    expect(organizationSettingsSchema.safeParse({ name: "Northstar Studio", slug: "northstar-studio" }).success).toBe(true);
  });
});
