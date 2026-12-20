import { z } from "zod";

export const profileSettingsSchema = z.object({
  fullName: z.string().trim().min(2, "Enter a name with at least two characters.").max(100),
  avatarUrl: z.union([z.literal(""), z.string().url("Enter a valid image URL.")]).optional(),
});

export const accountEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    password: z.string().min(8, "Use at least 8 characters."),
    confirmPassword: z.string().min(8, "Use at least 8 characters."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const organizationSettingsSchema = z.object({
  name: z.string().trim().min(2, "Enter a business name.").max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and single hyphens."),
});

export type ProfileSettingsInput = z.infer<typeof profileSettingsSchema>;
export type AccountEmailInput = z.infer<typeof accountEmailSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type OrganizationSettingsInput = z.infer<typeof organizationSettingsSchema>;
