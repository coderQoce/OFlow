import { z } from "zod";
import { moneyInputSchema, positiveMoneyInputSchema } from "../../lib/money";

const optionalUuid = z.union([z.literal(""), z.string().uuid()]).transform((value) => value || null);
const dateInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.").refine((value) => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}, "Enter a real calendar date.");

export const transactionSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]).optional(),
  type: z.enum(["income", "expense"]),
  description: z.string().trim().min(1).max(240),
  amount: positiveMoneyInputSchema,
  categoryId: optionalUuid,
  clientId: optionalUuid,
  projectId: optionalUuid,
  occurredOn: dateInput,
  status: z.enum(["pending", "completed", "failed"]),
  notes: z.string().trim().max(1000).default(""),
  changeReason: z.string().trim().max(500).default(""),
});

export const softDeleteTransactionSchema = z.object({
  id: z.string().uuid(),
  reason: z.string().trim().min(3, "Enter a reason for removing this transaction.").max(500),
});

export const clientSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]).optional(),
  name: z.string().trim().min(1).max(160),
  billingEmail: z.union([z.literal(""), z.string().trim().email()]).transform((value) => value || null),
  phone: z.string().trim().max(40).default(""),
  address: z.string().trim().max(1000).default(""),
  notes: z.string().trim().max(2000).default(""),
});

export const categorySchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]).optional(),
  name: z.string().trim().min(1).max(80),
  type: z.enum(["income", "expense"]),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export const projectSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]).optional(),
  name: z.string().trim().min(1).max(160),
  clientId: optionalUuid,
  budget: moneyInputSchema,
  status: z.enum(["planned", "active", "on_hold", "completed", "cancelled"]),
  description: z.string().trim().max(2000).default(""),
  repositories: z.string().trim().max(1000).default("").transform((value, context) => {
    const repositories = value.split(",").map((repo) => repo.trim()).filter(Boolean);
    if (repositories.length > 20 || repositories.some((repo) => !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo))) {
      context.addIssue({ code: "custom", message: "Use up to 20 owner/repository names separated by commas." });
      return z.NEVER;
    }
    return repositories;
  }),
  assignedUserIds: z.string().default("[]").transform((value, context) => {
    try {
      const parsed: unknown = JSON.parse(value);
      const result = z.array(z.string().uuid()).max(100).safeParse(parsed);
      if (!result.success) throw new Error();
      return [...new Set(result.data)];
    } catch {
      context.addIssue({ code: "custom", message: "Invalid project assignees." });
      return z.NEVER;
    }
  }),
});

const invoiceItemSchema = z.object({
  description: z.string().trim().min(1).max(240),
  quantity: z.coerce.number().int().min(1).max(100000),
  unitAmount: positiveMoneyInputSchema,
});

export const invoiceSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]).optional(),
  clientId: z.string().uuid(),
  projectId: optionalUuid,
  invoiceNumber: z.string().trim().min(1).max(40),
  issueDate: dateInput,
  dueDate: dateInput,
  tax: moneyInputSchema,
  notes: z.string().trim().max(2000).default(""),
  itemsJson: z.string().transform((value, context) => {
    try {
      const parsed: unknown = JSON.parse(value);
      const result = z.array(invoiceItemSchema).min(1).max(50).safeParse(parsed);
      if (!result.success) throw new Error();
      return result.data;
    } catch {
      context.addIssue({ code: "custom", message: "Add at least one valid invoice line item." });
      return z.NEVER;
    }
  }),
}).superRefine((value, context) => {
  if (value.dueDate < value.issueDate) {
    context.addIssue({ code: "custom", path: ["dueDate"], message: "The due date must be on or after the issue date." });
  }
  const maxMinor = BigInt(Number.MAX_SAFE_INTEGER);
  const subtotal = value.itemsJson.reduce((total, item) => {
    if (item.unitAmount > maxMinor / BigInt(item.quantity)) {
      context.addIssue({ code: "custom", path: ["itemsJson"], message: "A line item amount is too large." });
      return total;
    }
    return total + item.unitAmount * BigInt(item.quantity);
  }, 0n);
  if (subtotal + value.tax > maxMinor) {
    context.addIssue({ code: "custom", path: ["tax"], message: "The invoice total is too large." });
  }
});

export const invoiceIdSchema = z.object({
  invoiceId: z.string().uuid(),
});

export const invoiceEmailSchema = z.object({
  invoiceId: z.string().uuid(),
  type: z.enum(["initial", "reminder"]),
});

export const payrollSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]).optional(),
  userId: z.string().uuid(),
  amount: positiveMoneyInputSchema,
  periodStart: dateInput,
  periodEnd: dateInput,
  paidOn: z.union([z.literal(""), dateInput]).transform((value) => value || null),
  status: z.enum(["planned", "paid", "void"]),
  notes: z.string().trim().max(1000).default(""),
}).refine((value) => value.periodEnd >= value.periodStart, {
  path: ["periodEnd"],
  message: "The period end must be on or after its start.",
});

export const budgetSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]).optional(),
  name: z.string().trim().min(1).max(120),
  categoryId: optionalUuid,
  periodStart: dateInput,
  periodEnd: dateInput,
  planned: positiveMoneyInputSchema,
  notes: z.string().trim().max(1000).default(""),
}).refine((value) => value.periodEnd >= value.periodStart, {
  path: ["periodEnd"],
  message: "The period end must be on or after its start.",
});

export const recurringRuleSchema = z.object({
  id: z.union([z.literal(""), z.string().uuid()]).optional(),
  type: z.enum(["income", "expense"]),
  categoryId: optionalUuid,
  clientId: optionalUuid,
  projectId: optionalUuid,
  description: z.string().trim().min(1).max(240),
  amount: positiveMoneyInputSchema,
  cadence: z.enum(["weekly", "monthly", "quarterly", "yearly"]),
  nextRunOn: dateInput,
  endOn: z.union([z.literal(""), dateInput]).transform((value) => value || null),
}).refine((value) => !value.endOn || value.endOn >= value.nextRunOn, {
  path: ["endOn"],
  message: "The end date must be on or after the next run.",
});
