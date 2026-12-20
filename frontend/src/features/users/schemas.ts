import { z } from "zod";

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  fullName: z.string().trim().max(100).optional(),
  role: z.enum(["admin", "staff", "user"]),
});

export const updateMemberRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["super_admin", "admin", "staff", "user"]),
});

export const updateMemberProfileSchema = z.object({
  userId: z.string().uuid(),
  fullName: z.string().trim().min(2).max(100),
});

export const updateMemberStatusSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(["active", "deactivated"]),
});

export const removeMemberSchema = z.object({
  userId: z.string().uuid(),
  confirmation: z.literal("REMOVE"),
});

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
