"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toMinorNumber } from "@/lib/money";
import { requireFinanceAdmin } from "./permissions";
import { sendFinanceInvoiceEmail } from "./invoice-email";
import {
  budgetSchema,
  categorySchema,
  clientSchema,
  invoiceIdSchema,
  invoiceSchema,
  payrollSchema,
  projectSchema,
  recurringRuleSchema,
  softDeleteTransactionSchema,
  transactionSchema,
} from "./schemas";

export type FinanceActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: string;
};

function validationError(error: { flatten(): { fieldErrors: Record<string, string[] | undefined> } }): FinanceActionState {
  const fieldErrors = Object.fromEntries(
    Object.entries(error.flatten().fieldErrors).filter((entry): entry is [string, string[]] => Boolean(entry[1])),
  );
  return { error: "Please review the highlighted fields.", fieldErrors };
}

function revalidateFinance() {
  for (const path of [
    "/dashboard", "/income", "/expenses", "/transactions", "/clients",
    "/projects", "/categories", "/invoices", "/payroll", "/budgets",
    "/recurring", "/analytics", "/activity",
  ]) revalidatePath(path);
}

export async function saveTransactionAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  const parsed = transactionSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { user, organization, supabase } = await requireFinanceAdmin();
  const input = parsed.data;
  const id = input.id || null;
  if (id && organization.role !== "super_admin") return { error: "Only a super admin can edit transactions." };
  let clientId = input.clientId;
  let categoryName: string = input.type;

  if (input.categoryId) {
    const { data: category, error } = await supabase
      .from("finance_categories")
      .select("name, type")
      .eq("organization_id", organization.id)
      .eq("id", input.categoryId)
      .maybeSingle();
    if (error) return { error: `Could not validate category: ${error.message}` };
    if (!category || category.type !== input.type) return { error: "Choose a category matching this transaction type." };
    categoryName = category.name;
  }
  let clientName = "";
  if (input.clientId) {
    const { data: client, error } = await supabase
      .from("finance_clients")
      .select("name")
      .eq("organization_id", organization.id)
      .eq("id", input.clientId)
      .maybeSingle();
    if (error) return { error: `Could not validate client: ${error.message}` };
    if (!client) return { error: "The selected client is unavailable." };
    clientName = client.name;
  }
  if (input.projectId) {
    const { data: project, error } = await supabase
      .from("finance_projects")
      .select("client_id")
      .eq("organization_id", organization.id)
      .eq("id", input.projectId)
      .maybeSingle();
    if (error) return { error: `Could not validate project: ${error.message}` };
    if (!project) return { error: "The selected project is unavailable." };
    if (project.client_id && clientId && project.client_id !== clientId) {
      return { error: "Choose the client assigned to this project." };
    }
    if (project.client_id && !clientId) {
      clientId = project.client_id;
      const { data: client, error: clientError } = await supabase
        .from("finance_clients")
        .select("name")
        .eq("organization_id", organization.id)
        .eq("id", clientId)
        .maybeSingle();
      if (clientError) return { error: `Could not load the project's client: ${clientError.message}` };
      if (!client) return { error: "The project's client is unavailable." };
      clientName = client.name;
    }
  }

  if (id) {
    const { data: current, error } = await supabase
      .from("transactions")
      .select("status, deleted_at, change_reason")
      .eq("organization_id", organization.id)
      .eq("id", id)
      .maybeSingle();
    if (error) return { error: `Could not load transaction: ${error.message}` };
    if (!current || current.deleted_at) return { error: "This transaction is unavailable." };
    if (current.status === "completed" && !input.changeReason.trim()) {
      return { error: "A reason is required when editing a completed transaction." };
    }
    if (current.status === "completed" && current.change_reason === input.changeReason) {
      return { error: "Use a new reason for each completed-transaction edit." };
    }
  }

  const row = {
    type: input.type,
    description: input.description,
    amount_minor: toMinorNumber(input.amount),
    category_id: input.categoryId,
    client_id: clientId,
    project_id: input.projectId,
    customer_name: clientName,
    category: categoryName,
    occurred_on: input.occurredOn,
    occurred_at: `${input.occurredOn}T00:00:00.000Z`,
    status: input.status,
    notes: input.notes,
    change_reason: input.changeReason || null,
  };
  const result = id
    ? await supabase.from("transactions").update(row)
        .eq("organization_id", organization.id).eq("id", id).select("id").maybeSingle()
    : await supabase.from("transactions").insert({
        ...row,
        organization_id: organization.id,
        created_by: user.id,
      }).select("id").single();

  if (result.error) return { error: `Could not save transaction: ${result.error.message}` };
  if (!result.data) return { error: "This transaction is no longer available." };
  revalidateFinance();
  return { success: id ? "Transaction updated." : "Transaction recorded." };
}

export async function softDeleteTransactionAction(
  _previousState: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  const parsed = softDeleteTransactionSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { user, organization, supabase } = await requireFinanceAdmin();
  if (organization.role !== "super_admin") return { error: "Only a super admin can edit transactions." };
  const { data, error } = await supabase
    .from("transactions")
    .update({
      deleted_at: new Date().toISOString(),
      deleted_by: user.id,
      deletion_reason: parsed.data.reason,
    })
    .eq("organization_id", organization.id)
    .eq("id", parsed.data.id)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (error) return { error: `Could not remove transaction: ${error.message}` };
  if (!data) return { error: "This transaction is no longer available." };
  revalidateFinance();
  return { success: "Transaction removed with an audit reason." };
}

export async function saveClientAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = clientSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { user, organization, supabase } = await requireFinanceAdmin();
  const { id, ...input } = parsed.data;
  if (id && organization.role !== "super_admin") return { error: "Only a super admin can edit clients." };
  const row = {
    name: input.name,
    billing_email: input.billingEmail,
    phone: input.phone || null,
    address: input.address,
    notes: input.notes,
    created_by: user.id,
    organization_id: organization.id,
  };
  const result = id
    ? await supabase.from("finance_clients").update(row)
        .eq("organization_id", organization.id).eq("id", id).select("id").maybeSingle()
    : await supabase.from("finance_clients").insert(row).select("id").single();
  if (result.error) return { error: `Could not save client: ${result.error.message}` };
  if (!result.data) return { error: "This client is no longer available." };
  revalidateFinance();
  return { success: id ? "Client updated." : "Client added." };
}

export async function saveCategoryAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = categorySchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { user, organization, supabase } = await requireFinanceAdmin();
  const { id, ...input } = parsed.data;
  if (id && organization.role !== "super_admin") return { error: "Only a super admin can edit categories." };
  const result = id
    ? await supabase.from("finance_categories").update(input)
        .eq("organization_id", organization.id).eq("id", id).select("id").maybeSingle()
    : await supabase.from("finance_categories").insert({
        ...input,
        organization_id: organization.id,
        created_by: user.id,
      }).select("id").single();
  if (result.error) return { error: `Could not save category: ${result.error.message}` };
  if (!result.data) return { error: "This category is no longer available." };
  revalidateFinance();
  return { success: id ? "Category updated." : "Category added." };
}

export async function saveProjectAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = projectSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { user, organization, supabase } = await requireFinanceAdmin();
  const { id, budget, repositories, assignedUserIds, clientId, ...input } = parsed.data;
  if (id && organization.role !== "super_admin") return { error: "Only a super admin can edit projects." };
  const row = {
    ...input,
    client_id: clientId,
    budget_minor: toMinorNumber(budget),
    linked_repo_names: repositories,
    organization_id: organization.id,
    created_by: user.id,
  };
  const projectResult = id
    ? await supabase.from("finance_projects").update(row).eq("organization_id", organization.id).eq("id", id).select("id").single()
    : await supabase.from("finance_projects").insert(row).select("id").single();
  if (projectResult.error) return { error: `Could not save project: ${projectResult.error.message}` };

  const projectId = projectResult.data.id;
  const { error: removeAssigneesError } = await supabase
    .from("finance_project_members")
    .delete()
    .eq("organization_id", organization.id)
    .eq("project_id", projectId);
  if (removeAssigneesError) return { error: `Project saved, but assignees could not be refreshed: ${removeAssigneesError.message}` };
  if (assignedUserIds.length) {
    const { error: assignError } = await supabase.from("finance_project_members").insert(
      assignedUserIds.map((userId) => ({
        organization_id: organization.id,
        project_id: projectId,
        user_id: userId,
        created_by: user.id,
      })),
    );
    if (assignError) return { error: `Project saved, but assignees could not be updated: ${assignError.message}` };
  }
  revalidateFinance();
  return { success: id ? "Project updated." : "Project created." };
}

export async function saveInvoiceAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = invoiceSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { organization, supabase } = await requireFinanceAdmin();
  const input = parsed.data;
  if (input.id && organization.role !== "super_admin") return { error: "Only a super admin can edit invoices." };
  const { data: invoiceId, error } = await supabase.rpc("save_finance_draft_invoice", {
    target_org_id: organization.id,
    target_invoice_id: input.id || null,
    target_client_id: input.clientId,
    target_project_id: input.projectId,
    target_invoice_number: input.invoiceNumber,
    target_issue_date: input.issueDate,
    target_due_date: input.dueDate,
    target_tax_minor: toMinorNumber(input.tax),
    target_notes: input.notes,
    target_items: input.itemsJson.map((item, position) => ({
      description: item.description,
      quantity: item.quantity,
      unit_amount_minor: toMinorNumber(item.unitAmount),
      position,
    })),
  });
  if (error) return { error: `Could not save invoice: ${error.message}` };
  if (!invoiceId) return { error: "The invoice could not be saved." };
  revalidateFinance();
  return { success: `Invoice draft saved (${invoiceId}).` };
}

export async function deleteDraftInvoiceAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = invoiceIdSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { organization, supabase } = await requireFinanceAdmin();
  const { data, error } = await supabase
    .from("finance_invoices")
    .delete()
    .eq("organization_id", organization.id)
    .eq("id", parsed.data.invoiceId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  if (error) return { error: `Could not delete draft invoice: ${error.message}` };
  if (!data) return { error: "This invoice is no longer a draft." };
  revalidateFinance();
  return { success: "Draft invoice deleted." };
}

export async function sendInvoiceAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = invoiceIdSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { user, organization } = await requireFinanceAdmin();
  if (organization.role !== "super_admin") return { error: "Only a super admin can update invoices." };
  const result = await sendFinanceInvoiceEmail({
    organizationId: organization.id,
    invoiceId: parsed.data.invoiceId,
    userId: user.id,
    type: "initial",
  });
  if (!result.success) return { error: result.error };
  revalidateFinance();
  return { success: "Invoice emailed to the client." };
}

export async function markInvoicePaidAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = invoiceIdSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { organization, supabase } = await requireFinanceAdmin();
  if (organization.role !== "super_admin") return { error: "Only a super admin can update invoices." };
  const { data, error } = await supabase.rpc("mark_finance_invoice_paid", { target_invoice_id: parsed.data.invoiceId });
  if (error) return { error: `Could not mark invoice paid: ${error.message}` };
  if (!data) return { error: "This invoice is no longer available for payment." };
  revalidateFinance();
  return { success: "Invoice marked paid and income transaction recorded." };
}

export async function voidInvoiceAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = invoiceIdSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { organization, supabase } = await requireFinanceAdmin();
  if (organization.role !== "super_admin") return { error: "Only a super admin can update invoices." };
  const { data, error } = await supabase.from("finance_invoices").update({ status: "void" })
    .eq("organization_id", organization.id)
    .eq("id", parsed.data.invoiceId)
    .in("status", ["draft", "sent", "overdue"])
    .select("id")
    .maybeSingle();
  if (error) return { error: `Could not void invoice: ${error.message}` };
  if (!data) return { error: "This invoice can no longer be voided." };
  revalidateFinance();
  return { success: "Invoice voided." };
}

export async function savePayrollAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = payrollSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { user, organization, supabase } = await requireFinanceAdmin();
  if (organization.role !== "super_admin") return { error: "Only a super admin can manage payroll." };
  const { id, amount, ...input } = parsed.data;
  const row = {
    user_id: input.userId,
    period_start: input.periodStart,
    period_end: input.periodEnd,
    amount_minor: toMinorNumber(amount),
    paid_on: input.paidOn,
    status: input.status,
    notes: input.notes,
    organization_id: organization.id,
  };
  const result = id
    ? await supabase.from("finance_payroll_entries").update(row)
        .eq("organization_id", organization.id).eq("id", id).select("id").maybeSingle()
    : await supabase.from("finance_payroll_entries").insert({ ...row, created_by: user.id }).select("id").single();
  if (result.error) return { error: `Could not save payroll entry: ${result.error.message}` };
  if (!result.data) return { error: "This payroll entry is no longer available." };
  revalidateFinance();
  return { success: id ? "Payroll entry updated." : "Payroll entry added." };
}

export async function saveBudgetAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = budgetSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { user, organization, supabase } = await requireFinanceAdmin();
  const { id, planned, ...input } = parsed.data;
  if (id && organization.role !== "super_admin") return { error: "Only a super admin can edit budgets." };
  const row = {
    name: input.name,
    category_id: input.categoryId,
    period_start: input.periodStart,
    period_end: input.periodEnd,
    planned_minor: toMinorNumber(planned),
    notes: input.notes,
    organization_id: organization.id,
    created_by: user.id,
  };
  const result = id
    ? await supabase.from("finance_budgets").update(row)
        .eq("organization_id", organization.id).eq("id", id).select("id").maybeSingle()
    : await supabase.from("finance_budgets").insert(row).select("id").single();
  if (result.error) return { error: `Could not save budget: ${result.error.message}` };
  if (!result.data) return { error: "This budget is no longer available." };
  revalidateFinance();
  return { success: id ? "Budget updated." : "Budget added." };
}

export async function saveRecurringRuleAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = recurringRuleSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { user, organization, supabase } = await requireFinanceAdmin();
  const { id, amount, categoryId, clientId, projectId, ...input } = parsed.data;
  if (id && organization.role !== "super_admin") return { error: "Only a super admin can edit recurring rules." };
  const row = {
    type: input.type,
    description: input.description,
    cadence: input.cadence,
    next_run_on: input.nextRunOn,
    end_on: input.endOn,
    category_id: categoryId,
    client_id: clientId,
    project_id: projectId,
    amount_minor: toMinorNumber(amount),
    organization_id: organization.id,
    created_by: user.id,
  };
  const result = id
    ? await supabase.from("finance_recurring_rules").update(row)
        .eq("organization_id", organization.id).eq("id", id).select("id").maybeSingle()
    : await supabase.from("finance_recurring_rules").insert(row).select("id").single();
  if (result.error) return { error: `Could not save recurring rule: ${result.error.message}` };
  if (!result.data) return { error: "This recurring rule is no longer available." };
  revalidateFinance();
  return { success: id ? "Recurring rule updated." : "Recurring rule added." };
}

export async function setRecurringRuleActiveAction(_state: FinanceActionState, formData: FormData): Promise<FinanceActionState> {
  const parsed = z.object({
    id: z.string().uuid(),
    isActive: z.enum(["true", "false"]),
  }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return validationError(parsed.error);
  const { organization, supabase } = await requireFinanceAdmin();
  if (organization.role !== "super_admin") return { error: "Only a super admin can edit recurring rules." };
  const { data, error } = await supabase.from("finance_recurring_rules")
    .update({ is_active: parsed.data.isActive === "true" })
    .eq("organization_id", organization.id).eq("id", parsed.data.id).select("id").maybeSingle();
  if (error) return { error: `Could not update recurring rule: ${error.message}` };
  if (!data) return { error: "This recurring rule is no longer available." };
  revalidateFinance();
  return { success: "Recurring rule updated." };
}
