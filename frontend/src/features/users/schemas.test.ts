import { describe, expect, it } from "vitest";
import { inviteMemberSchema, removeMemberSchema, updateMemberRoleSchema } from "./schemas";

describe("user management schemas", () => {
  it("rejects invitations that try to assign super-admin", () => {
    const result = inviteMemberSchema.safeParse({
      email: "new.member@example.com",
      role: "super_admin",
    });

    expect(result.success).toBe(false);
  });

  it("validates member identifiers before role changes", () => {
    const result = updateMemberRoleSchema.safeParse({
      userId: "not-a-uuid",
      role: "admin",
    });

    expect(result.success).toBe(false);
  });

  it("requires the explicit remove confirmation token", () => {
    const result = removeMemberSchema.safeParse({
      userId: "d6f1a4ec-c6ee-43a8-88b6-2fe64c654077",
      confirmation: "REMOVE ",
    });

    expect(result.success).toBe(false);
  });
});
