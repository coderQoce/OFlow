import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { formatUsdMinor } from "@/lib/money";
import type { Database } from "@/types/database";

type EmailType = Database["public"]["Enums"]["finance_invoice_email_type"];

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function printable(value: string) {
  return value.replace(/[^\x20-\x7E]/g, " ");
}

async function createInvoicePdf(invoice: {
  invoice_number: string;
  issue_date: string;
  due_date: string;
  subtotal_minor: number;
  tax_minor: number;
  total_minor: number;
  notes: string;
}, clientName: string, items: {
  description: string;
  quantity: number;
  unit_amount_minor: number;
  line_total_minor: number;
}[]) {
  const document = await PDFDocument.create();
  let page = document.addPage([612, 792]);
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.09, 0.14, 0.24);
  const muted = rgb(0.38, 0.43, 0.51);
  const formatDate = (date: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

  page.drawText("OFLOW", { x: 48, y: 738, size: 12, font: bold, color: rgb(0.31, 0.27, 0.9) });
  page.drawText("INVOICE", { x: 48, y: 685, size: 27, font: bold, color: ink });
  page.drawText(printable(invoice.invoice_number), { x: 48, y: 659, size: 12, font: regular, color: muted });
  page.drawText("Bill to", { x: 48, y: 610, size: 10, font: bold, color: muted });
  page.drawText(printable(clientName), { x: 48, y: 590, size: 12, font: regular, color: ink, maxWidth: 250 });
  page.drawText(`Issued ${formatDate(invoice.issue_date)}`, { x: 390, y: 610, size: 10, font: regular, color: muted });
  page.drawText(`Due ${formatDate(invoice.due_date)}`, { x: 390, y: 590, size: 10, font: regular, color: muted });
  page.drawLine({ start: { x: 48, y: 560 }, end: { x: 564, y: 560 }, thickness: 1, color: rgb(0.88, 0.9, 0.93) });

  let y = 530;
  page.drawText("Description", { x: 48, y, size: 9, font: bold, color: muted });
  page.drawText("Qty", { x: 375, y, size: 9, font: bold, color: muted });
  page.drawText("Rate", { x: 420, y, size: 9, font: bold, color: muted });
  page.drawText("Amount", { x: 500, y, size: 9, font: bold, color: muted });
  y -= 24;
  for (const item of items) {
    if (y < 150) {
      page = document.addPage([612, 792]);
      page.drawText(`INVOICE ${printable(invoice.invoice_number)} - CONTINUED`, { x: 48, y: 738, size: 12, font: bold, color: ink });
      page.drawLine({ start: { x: 48, y: 718 }, end: { x: 564, y: 718 }, thickness: 1, color: rgb(0.88, 0.9, 0.93) });
      y = 690;
    }
    page.drawText(printable(item.description).slice(0, 52), { x: 48, y, size: 9, font: regular, color: ink });
    page.drawText(String(item.quantity), { x: 380, y, size: 9, font: regular, color: ink });
    page.drawText(formatUsdMinor(item.unit_amount_minor), { x: 420, y, size: 9, font: regular, color: ink });
    page.drawText(formatUsdMinor(item.line_total_minor), { x: 500, y, size: 9, font: regular, color: ink });
    y -= 23;
  }
  if (y < 185) {
    page = document.addPage([612, 792]);
    page.drawText(`INVOICE ${printable(invoice.invoice_number)} - TOTAL`, { x: 48, y: 738, size: 12, font: bold, color: ink });
    page.drawLine({ start: { x: 48, y: 718 }, end: { x: 564, y: 718 }, thickness: 1, color: rgb(0.88, 0.9, 0.93) });
    y = 738;
  }
  y -= 12;
  page.drawLine({ start: { x: 360, y }, end: { x: 564, y }, thickness: 1, color: rgb(0.88, 0.9, 0.93) });
  y -= 24;
  page.drawText("Subtotal", { x: 385, y, size: 10, font: regular, color: muted });
  page.drawText(formatUsdMinor(invoice.subtotal_minor), { x: 500, y, size: 10, font: regular, color: ink });
  y -= 20;
  page.drawText("Tax", { x: 385, y, size: 10, font: regular, color: muted });
  page.drawText(formatUsdMinor(invoice.tax_minor), { x: 500, y, size: 10, font: regular, color: ink });
  y -= 25;
  page.drawText("Total due", { x: 385, y, size: 12, font: bold, color: ink });
  page.drawText(formatUsdMinor(invoice.total_minor), { x: 500, y, size: 12, font: bold, color: ink });
  if (invoice.notes) page.drawText(printable(invoice.notes).slice(0, 160), { x: 48, y: 96, size: 9, font: regular, color: muted, maxWidth: 500 });
  return Buffer.from(await document.save());
}

async function recordEmailAttempt(input: {
  organizationId: string;
  invoiceId: string;
  recipient: string;
  subject: string;
  type: EmailType;
  userId: string | null;
  status: "sent" | "failed";
  providerMessageId?: string | null;
  sentAt?: string | null;
  errorMessage?: string | null;
}) {
  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("finance_invoice_emails").insert({
    organization_id: input.organizationId,
    invoice_id: input.invoiceId,
    recipient: input.recipient,
    subject: input.subject,
    type: input.type,
    status: input.status,
    provider_message_id: input.providerMessageId ?? null,
    sent_at: input.sentAt ?? null,
    error_message: input.errorMessage ?? null,
    created_by: input.userId,
  });
  if (error) throw new Error(`Could not record invoice email attempt: ${error.message}`);
}

export async function sendFinanceInvoiceEmail(input: {
  organizationId: string;
  invoiceId: string;
  userId: string | null;
  type: EmailType;
}): Promise<{ success: true } | { success: false; error: string }> {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey || serviceRoleKey.includes("your-supabase")) {
    return { success: false, error: "Invoice email requires a valid server-side SUPABASE_SERVICE_ROLE_KEY." };
  }
  const admin = createAdminSupabaseClient();
  const { data: invoice, error: invoiceError } = await admin
    .from("finance_invoices")
    .select("id, organization_id, client_id, invoice_number, status, issue_date, due_date, subtotal_minor, tax_minor, total_minor, notes")
    .eq("organization_id", input.organizationId)
    .eq("id", input.invoiceId)
    .maybeSingle();
  if (invoiceError) throw new Error(`Could not load invoice for email: ${invoiceError.message}`);
  if (!invoice) return { success: false, error: "Invoice not found." };
  if (input.type === "initial" && invoice.status !== "draft") return { success: false, error: "Only draft invoices can be sent initially." };
  if (input.type === "reminder" && invoice.status !== "sent" && invoice.status !== "overdue") {
    return { success: false, error: "Only sent or overdue invoices can receive reminders." };
  }

  const [{ data: client, error: clientError }, { data: items, error: itemsError }] = await Promise.all([
    admin.from("finance_clients").select("name, billing_email").eq("organization_id", input.organizationId).eq("id", invoice.client_id).maybeSingle(),
    admin.from("finance_invoice_items").select("description, quantity, unit_amount_minor, line_total_minor").eq("organization_id", input.organizationId).eq("invoice_id", invoice.id).order("position"),
  ]);
  if (clientError) throw new Error(`Could not load invoice client: ${clientError.message}`);
  if (itemsError) throw new Error(`Could not load invoice line items: ${itemsError.message}`);
  if (!client?.billing_email) return { success: false, error: "Add a billing email to this client before sending the invoice." };
  if (!items?.length) return { success: false, error: "Add at least one line item before sending the invoice." };

  const subject = `Invoice ${invoice.invoice_number} from OFlow`;
  const { count: emailAttemptCount, error: emailCountError } = await admin.from("finance_invoice_emails")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", input.organizationId)
    .eq("invoice_id", invoice.id)
    .eq("type", input.type);
  if (emailCountError) throw new Error(`Could not check invoice email attempts: ${emailCountError.message}`);
  const apiKey = process.env.RESEND_API_KEY;
  const emailFrom = process.env.EMAIL_FROM;
  if (!apiKey || !emailFrom || apiKey.includes("your_resend")) {
    const errorMessage = "Invoice email is not configured. Set RESEND_API_KEY and EMAIL_FROM on the server.";
    await recordEmailAttempt({
      organizationId: input.organizationId,
      invoiceId: invoice.id,
      recipient: client.billing_email,
      subject,
      type: input.type,
      userId: input.userId,
      status: "failed",
      errorMessage,
    });
    return { success: false, error: errorMessage };
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const tokenExpiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
  const { error: tokenError } = await admin.from("finance_invoices").update({
    public_token_hash: tokenHash,
    public_token_expires_at: tokenExpiresAt,
  }).eq("organization_id", input.organizationId).eq("id", invoice.id);
  if (tokenError) throw new Error(`Could not prepare a secure invoice link: ${tokenError.message}`);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const publicUrl = `${siteUrl}/invoice/${token}`;
  const pdf = await createInvoicePdf(invoice, client.name, items);
  const html = `<div style="font-family:Arial,sans-serif;color:#172033"><h1>Invoice ${escapeHtml(invoice.invoice_number)}</h1><p>Hello ${escapeHtml(client.name)},</p><p>Your invoice total is <strong>${formatUsdMinor(invoice.total_minor)}</strong>, due ${invoice.due_date}.</p><p><a href="${publicUrl}">View your invoice</a></p><p>The invoice PDF is attached.</p></div>`;
  let providerMessageId: string | null = null;
  let sendError: string | null = null;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `oflow-${input.invoiceId}-${input.type}-${(emailAttemptCount ?? 0) + 1}`,
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [client.billing_email],
        subject,
        html,
        attachments: [{ filename: `invoice-${invoice.invoice_number}.pdf`, content: pdf.toString("base64") }],
      }),
    });
    const responseBody: unknown = await response.json();
    if (!response.ok) {
      const errorText = typeof responseBody === "object" && responseBody !== null && "message" in responseBody
        ? String(responseBody.message)
        : `Resend returned HTTP ${response.status}.`;
      sendError = errorText.slice(0, 500);
    } else if (typeof responseBody === "object" && responseBody !== null && "id" in responseBody) {
      providerMessageId = String(responseBody.id);
    } else {
      sendError = "Resend did not return an email message ID.";
    }
  } catch (error) {
    sendError = error instanceof Error ? error.message.slice(0, 500) : "The email provider could not be reached.";
  }

  if (sendError) {
    await recordEmailAttempt({
      organizationId: input.organizationId,
      invoiceId: invoice.id,
      recipient: client.billing_email,
      subject,
      type: input.type,
      userId: input.userId,
      status: "failed",
      errorMessage: sendError,
    });
    return { success: false, error: `Invoice email failed: ${sendError}` };
  }

  await recordEmailAttempt({
    organizationId: input.organizationId,
    invoiceId: invoice.id,
    recipient: client.billing_email,
    subject,
    type: input.type,
    userId: input.userId,
    status: "sent",
    providerMessageId,
    sentAt: new Date().toISOString(),
  });
  if (input.type === "initial") {
    const { error: updateError } = await admin.from("finance_invoices").update({ status: "sent" })
      .eq("organization_id", input.organizationId)
      .eq("id", invoice.id)
      .eq("status", "draft");
    if (updateError) throw new Error(`The email was sent, but invoice status could not be updated: ${updateError.message}`);
  }
  return { success: true };
}
