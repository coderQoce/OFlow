import { describe, expect, it } from "vitest";
import { invoiceSchema, projectSchema, softDeleteTransactionSchema, transactionSchema } from "./schemas";

describe("finance form schemas", () => {
  it("parses an exact-cent transaction and rejects invalid precision", () => {
    const valid = transactionSchema.safeParse({
      type: "income",
      description: "Consulting work",
      amount: "1,234.56",
      categoryId: "",
      clientId: "",
      projectId: "",
      occurredOn: "2026-04-15",
      status: "completed",
      notes: "",
      changeReason: "",
    });
    expect(valid.success).toBe(true);
    if (valid.success) expect(valid.data.amount).toBe(123456n);

    expect(transactionSchema.safeParse({
      type: "expense",
      description: "Unclear amount",
      amount: "1.005",
      occurredOn: "2026-04-15",
      status: "completed",
    }).success).toBe(false);
  });

  it("requires a real reason for transaction soft deletion", () => {
    expect(softDeleteTransactionSchema.safeParse({ id: "c0a80123-0000-4000-8000-000000000001", reason: " " }).success).toBe(false);
    expect(softDeleteTransactionSchema.safeParse({ id: "c0a80123-0000-4000-8000-000000000001", reason: "Duplicate entry" }).success).toBe(true);
  });

  it("accepts a safe invoice line total and rejects an unsafe product", () => {
    const base = {
      clientId: "c0a80123-0000-4000-8000-000000000001",
      projectId: "",
      invoiceNumber: "INV-001",
      issueDate: "2026-04-01",
      dueDate: "2026-04-30",
      tax: "0.00",
      notes: "",
    };
    expect(invoiceSchema.safeParse({
      ...base,
      itemsJson: JSON.stringify([{ description: "Design", quantity: 2, unitAmount: "50.00" }]),
    }).success).toBe(true);
    expect(invoiceSchema.safeParse({
      ...base,
      itemsJson: JSON.stringify([{ description: "Overflow", quantity: 100000, unitAmount: "99999999999999.99" }]),
    }).success).toBe(false);
    expect(invoiceSchema.safeParse({
      ...base,
      issueDate: "2026-05-01",
      dueDate: "2026-04-30",
      itemsJson: JSON.stringify([{ description: "Design", quantity: 1, unitAmount: "1.00" }]),
    }).success).toBe(false);
  });

  it("limits project repositories to owner/repository names", () => {
    const base = {
      name: "Website",
      clientId: "",
      budget: "1000.00",
      status: "active",
      description: "",
      assignedUserIds: "[]",
    };
    expect(projectSchema.safeParse({ ...base, repositories: "acme/site, acme/api" }).success).toBe(true);
    expect(projectSchema.safeParse({ ...base, repositories: "https://example.com" }).success).toBe(false);
  });
});
