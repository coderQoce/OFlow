import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendFinanceInvoiceEmail } from "@/features/finance/invoice-email";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

function isAuthorized(request: Request, secret: string) {
  const expected = Buffer.from(`Bearer ${secret}`);
  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

function addCadence(isoDate: string, cadence: "weekly" | "monthly" | "quarterly" | "yearly") {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  if (cadence === "weekly") date.setUTCDate(date.getUTCDate() + 7);
  else {
    const months = cadence === "quarterly" ? 3 : cadence === "yearly" ? 12 : 1;
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + months);
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  }
  return date.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Cron endpoint is not configured." }, { status: 503 });
  if (!isAuthorized(request, secret)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const admin = createAdminSupabaseClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data: overdueInvoices, error: overdueError } = await admin.from("finance_invoices")
    .select("id, organization_id")
    .in("status", ["sent", "overdue"])
    .lt("due_date", today)
    .order("due_date", { ascending: true })
    .limit(500);
  if (overdueError) throw new Error(`Could not find invoices due for overdue status: ${overdueError.message}`);

  let markedOverdue = 0;
  let remindersSent = 0;
  for (const invoice of overdueInvoices ?? []) {
    const { data: updatedInvoice, error: updateError } = await admin.from("finance_invoices").update({ status: "overdue" })
      .eq("organization_id", invoice.organization_id)
      .eq("id", invoice.id)
      .eq("status", "sent")
      .select("id")
      .maybeSingle();
    if (updateError) throw new Error(`Could not mark invoice ${invoice.id} overdue: ${updateError.message}`);
    if (updatedInvoice) markedOverdue += 1;

    const { data: attempts, error: attemptsError } = await admin.from("finance_invoice_emails")
      .select("id")
      .eq("organization_id", invoice.organization_id)
      .eq("invoice_id", invoice.id)
      .eq("type", "reminder")
      .limit(3);
    if (attemptsError) throw new Error(`Could not check reminder cap for invoice ${invoice.id}: ${attemptsError.message}`);
    if ((attempts?.length ?? 0) >= 3 || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) continue;

    const reminder = await sendFinanceInvoiceEmail({
      organizationId: invoice.organization_id,
      invoiceId: invoice.id,
      userId: null,
      type: "reminder",
    });
    if (reminder.success) remindersSent += 1;
  }

  const { data: dueRules, error: rulesError } = await admin.from("finance_recurring_rules")
    .select("id, organization_id, type, category_id, client_id, project_id, description, amount_minor, next_run_on, end_on, cadence, is_active")
    .eq("is_active", true)
    .lte("next_run_on", today)
    .limit(500);
  if (rulesError) throw new Error(`Could not load recurring finance rules: ${rulesError.message}`);

  let recurringCreated = 0;
  for (const rule of dueRules ?? []) {
    let runDate = rule.next_run_on;
    let processed = 0;
    while (runDate <= today && processed < 100) {
      if (rule.end_on && runDate > rule.end_on) break;
      const { error: transactionError } = await admin.from("transactions").upsert({
        organization_id: rule.organization_id,
        type: rule.type,
        category_id: rule.category_id,
        client_id: rule.client_id,
        project_id: rule.project_id,
        description: rule.description,
        amount_minor: rule.amount_minor,
        occurred_on: runDate,
        occurred_at: `${runDate}T00:00:00.000Z`,
        status: "pending",
        notes: `Generated from recurring rule ${rule.id}`,
        external_id: `recurring:${rule.id}:${runDate}`,
        created_by: null,
      }, { onConflict: "organization_id,external_id", ignoreDuplicates: true });
      if (transactionError) throw new Error(`Could not create recurring transaction for rule ${rule.id}: ${transactionError.message}`);
      recurringCreated += 1;
      processed += 1;
      runDate = addCadence(runDate, rule.cadence);
    }

    const expired = Boolean(rule.end_on && runDate > rule.end_on);
    const { error: updateRuleError } = await admin.from("finance_recurring_rules").update({
      next_run_on: expired ? rule.next_run_on : runDate,
      is_active: !expired,
    }).eq("organization_id", rule.organization_id).eq("id", rule.id);
    if (updateRuleError) throw new Error(`Could not advance recurring rule ${rule.id}: ${updateRuleError.message}`);
  }

  return NextResponse.json({
    processed: true,
    markedOverdue,
    remindersSent,
    recurringCreated,
  });
}
