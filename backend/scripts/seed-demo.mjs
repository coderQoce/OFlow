import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { join } from "node:path";

nextEnv.loadEnvConfig(join(process.cwd(), "frontend"));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_SEED_PASSWORD;

if (process.env.ALLOW_DEMO_SEED !== "true") {
  throw new Error("Demo seeding is disabled. Set ALLOW_DEMO_SEED=true only for a development or test project.");
}
if (
  !url ||
  !serviceRoleKey ||
  url.includes("your-project") ||
  serviceRoleKey.includes("your-supabase")
) {
  throw new Error("Supabase is not configured. Set the project URL and server-only service role key in .env.local.");
}
if (!password || password.length < 12) {
  throw new Error("Set DEMO_SEED_PASSWORD to a strong password of at least 12 characters.");
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const demoAccounts = [
  { role: "super_admin", email: "demo.super_admin@oflow.test", fullName: "Alex Morgan" },
  { role: "admin", email: "demo.admin@oflow.test", fullName: "Jordan Lee" },
  { role: "staff", email: "demo.staff@oflow.test", fullName: "Casey Taylor" },
  { role: "user", email: "demo.user@oflow.test", fullName: "Riley Chen" },
];

async function findUserByEmail(email) {
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Could not search demo users: ${error.message}`);
    const match = data.users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
    if (match) return match;
    if (data.users.length < 1000) return null;
  }
  throw new Error("Demo account lookup reached the 100,000-user safety limit.");
}

async function ensureDemoUser(account) {
  const existing = await findUserByEmail(account.email);
  let user;

  if (existing) {
    const { data, error } = await supabase.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      user_metadata: { full_name: account.fullName },
    });
    if (error) throw new Error(`Could not update ${account.role} demo account: ${error.message}`);
    user = data.user;
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email: account.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: account.fullName },
    });
    if (error) throw new Error(`Could not create ${account.role} demo account: ${error.message}`);
    user = data.user;
  }

  const { error: profileError } = await supabase.from("profiles").upsert(
    { user_id: user.id, email: account.email, full_name: account.fullName },
    { onConflict: "user_id" },
  );
  if (profileError) throw new Error(`Could not synchronize ${account.role} profile: ${profileError.message}`);

  return { ...account, userId: user.id, createdAt: user.created_at };
}

const users = [];
for (const account of demoAccounts) {
  users.push(await ensureDemoUser(account));
}

const superAdmin = users[0];
const { data: organization, error: organizationError } = await supabase
  .from("organizations")
  .upsert(
    { name: "OFlow Demo", slug: "oflow-demo", created_by: superAdmin.userId },
    { onConflict: "slug" },
  )
  .select("id")
  .single();

if (organizationError) {
  throw new Error(`Could not create the demo organization: ${organizationError.message}`);
}

const organizationId = organization.id;
for (const account of users) {
  const { error } = await supabase.from("organization_members").upsert(
    {
      organization_id: organizationId,
      user_id: account.userId,
      role: account.role,
      status: "active",
      joined_at: account.createdAt,
    },
    { onConflict: "organization_id,user_id" },
  );
  if (error) throw new Error(`Could not assign the ${account.role} demo role: ${error.message}`);
}

const businessRecords = [
  {
    organization_id: organizationId,
    slug: "northstar-retainer",
    name: "Northstar Analytics Retainer",
    record_type: "Client contract",
    status: "in_progress",
    amount: 4800,
    description: "Monthly analytics and reporting engagement.",
    created_by: users[0].userId,
  },
  {
    organization_id: organizationId,
    slug: "atlas-implementation",
    name: "Atlas CRM Implementation",
    record_type: "Project",
    status: "open",
    amount: 12600,
    description: "CRM implementation and workflow automation.",
    created_by: users[1].userId,
  },
  {
    organization_id: organizationId,
    slug: "summit-workshop",
    name: "Summit Strategy Workshop",
    record_type: "Service",
    status: "completed",
    amount: 3200,
    description: "Quarterly planning workshop and recommendations.",
    created_by: users[2].userId,
  },
];

const { data: records, error: recordsError } = await supabase
  .from("business_records")
  .upsert(businessRecords, { onConflict: "organization_id,slug" })
  .select("id, slug");

if (recordsError) throw new Error(`Could not seed business records: ${recordsError.message}`);
const recordBySlug = new Map(records.map((record) => [record.slug, record.id]));

const categorySeeds = [
  { name: "Professional services", type: "income", color: "#059669" },
  { name: "Retainers", type: "income", color: "#4f46e5" },
  { name: "Software", type: "expense", color: "#0284c7" },
  { name: "Contractors", type: "expense", color: "#d97706" },
  { name: "Marketing", type: "expense", color: "#e11d48" },
];
const { data: seededCategories, error: categoriesError } = await supabase
  .from("finance_categories")
  .upsert(categorySeeds.map((category) => ({
    ...category,
    organization_id: organizationId,
    created_by: superAdmin.userId,
  })), { onConflict: "organization_id,name,type" })
  .select("id, name, type");
if (categoriesError) throw new Error(`Could not seed finance categories: ${categoriesError.message}`);
const categoryByName = new Map(seededCategories.map((category) => [category.name, category.id]));

const clientSeeds = [
  { name: "Northstar Labs", billing_email: "ap@northstar.example", phone: "+1-555-0101", address: "100 Market Street, San Francisco, CA" },
  { name: "Atlas Works", billing_email: "finance@atlas.example", phone: "+1-555-0102", address: "42 Lake Avenue, Austin, TX" },
  { name: "Summit Health", billing_email: "billing@summit.example", phone: "+1-555-0103", address: "8 Summit Plaza, Denver, CO" },
];
const { data: seededClients, error: clientsError } = await supabase
  .from("finance_clients")
  .upsert(clientSeeds.map((client) => ({
    ...client,
    organization_id: organizationId,
    created_by: superAdmin.userId,
  })), { onConflict: "organization_id,name" })
  .select("id, name");
if (clientsError) throw new Error(`Could not seed finance clients: ${clientsError.message}`);
const clientByName = new Map(seededClients.map((client) => [client.name, client.id]));

const projectSeeds = [
  {
    name: "Northstar Analytics",
    client_id: clientByName.get("Northstar Labs"),
    budget_minor: 18000000,
    status: "active",
    linked_repo_names: ["coderQoce/OFlow"],
    description: "Analytics dashboards, reporting workflows, and ongoing product improvements.",
  },
  {
    name: "Atlas CRM Implementation",
    client_id: clientByName.get("Atlas Works"),
    budget_minor: 24000000,
    status: "active",
    linked_repo_names: [],
    description: "CRM implementation and workflow automation.",
  },
  {
    name: "Summit Health Website",
    client_id: clientByName.get("Summit Health"),
    budget_minor: 9600000,
    status: "completed",
    linked_repo_names: [],
    description: "Website redesign and accessible patient information pages.",
  },
];
const { data: seededProjects, error: projectsError } = await supabase
  .from("finance_projects")
  .upsert(projectSeeds.map((project) => ({
    ...project,
    organization_id: organizationId,
    created_by: superAdmin.userId,
  })), { onConflict: "organization_id,name" })
  .select("id, name");
if (projectsError) throw new Error(`Could not seed finance projects: ${projectsError.message}`);
const projectByName = new Map(seededProjects.map((project) => [project.name, project.id]));
const { error: assignmentsError } = await supabase.from("finance_project_members").upsert(
  [
    { organization_id: organizationId, project_id: projectByName.get("Northstar Analytics"), user_id: users[2].userId, created_by: superAdmin.userId },
    { organization_id: organizationId, project_id: projectByName.get("Atlas CRM Implementation"), user_id: users[2].userId, created_by: superAdmin.userId },
  ],
  { onConflict: "organization_id,project_id,user_id" },
);
if (assignmentsError) throw new Error(`Could not seed project assignments: ${assignmentsError.message}`);

const monthlyRevenue = [16400, 18400, 22100, 19750, 26300, 24850, 28700, 31200];
const monthlyExpenses = [9400, 10100, 12750, 11600, 14200, 13500, 16100, 17300];
const now = new Date();
const transactions = monthlyRevenue.flatMap((amount, index) => {
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthlyRevenue.length + index + 1, 15, 12));
  const monthKey = `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, "0")}`;
  const monthLabel = month.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const clientName = ["Northstar Labs", "Atlas Works", "Summit Health"][index % 3];
  const projectName = ["Northstar Analytics", "Atlas CRM Implementation", "Summit Health Website"][index % 3];
  const recordSlugs = ["northstar-retainer", "atlas-implementation", "summit-workshop"];
  return [
    {
      organization_id: organizationId,
      business_record_id: recordBySlug.get(recordSlugs[index % recordSlugs.length]),
      external_id: `oflow-demo-income-${monthKey}`,
      type: "income",
      category_id: categoryByName.get(index % 2 === 0 ? "Professional services" : "Retainers"),
      client_id: clientByName.get(clientName),
      project_id: projectByName.get(projectName),
      customer_name: clientName,
      description: `Monthly services revenue for ${monthLabel}`,
      category: index % 2 === 0 ? "professional services" : "retainers",
      amount_minor: amount * 100,
      currency: "USD",
      status: "completed",
      occurred_on: month.toISOString().slice(0, 10),
      occurred_at: month.toISOString(),
      created_by: users[index % users.length].userId,
    },
    {
      organization_id: organizationId,
      external_id: `oflow-demo-expense-${monthKey}`,
      type: "expense",
      category_id: categoryByName.get(index % 2 === 0 ? "Software" : "Contractors"),
      client_id: clientByName.get(clientName),
      project_id: projectByName.get(projectName),
      customer_name: clientName,
      description: `${index % 2 === 0 ? "Software subscriptions" : "Contractor support"} for ${monthLabel}`,
      category: index % 2 === 0 ? "software" : "contractors",
      amount_minor: monthlyExpenses[index] * 100,
      currency: "USD",
      status: "completed",
      occurred_on: month.toISOString().slice(0, 10),
      occurred_at: month.toISOString(),
      created_by: users[1].userId,
    },
  ];
});

const { data: seededTransactions, error: transactionsError } = await supabase
  .from("transactions")
  .upsert(transactions, { onConflict: "organization_id,external_id" })
  .select("id, created_by, occurred_at");

if (transactionsError) throw new Error(`Could not seed transactions: ${transactionsError.message}`);

const invoiceMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
const invoiceSeeds = [
  { invoice_number: `INV-${invoiceMonth}-001`, client_name: "Northstar Labs", project_name: "Northstar Analytics", status: "draft", due_in_days: 30, amount_minor: 420000 },
  { invoice_number: `INV-${invoiceMonth}-002`, client_name: "Atlas Works", project_name: "Atlas CRM Implementation", status: "sent", due_in_days: 14, amount_minor: 725000 },
  { invoice_number: `INV-${invoiceMonth}-003`, client_name: "Summit Health", project_name: "Summit Health Website", status: "overdue", due_in_days: -14, amount_minor: 315000 },
  { invoice_number: `INV-${invoiceMonth}-004`, client_name: "Northstar Labs", project_name: "Northstar Analytics", status: "paid", due_in_days: -7, amount_minor: 560000 },
];
const invoiceIssueDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 45)).toISOString().slice(0, 10);
const { error: invoiceInsertError } = await supabase.from("finance_invoices").upsert(
  invoiceSeeds.map((invoice, index) => ({
    organization_id: organizationId,
    client_id: clientByName.get(invoice.client_name),
    project_id: projectByName.get(invoice.project_name),
    invoice_number: invoice.invoice_number,
    issue_date: invoiceIssueDate,
    due_date: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + invoice.due_in_days)).toISOString().slice(0, 10),
    tax_minor: 0,
    notes: `Demo invoice ${index + 1} — OFlow finance sample.`,
    created_by: superAdmin.userId,
  })),
  { onConflict: "organization_id,invoice_number", ignoreDuplicates: true },
);
if (invoiceInsertError) throw new Error(`Could not seed invoices: ${invoiceInsertError.message}`);
const { data: seededInvoices, error: seededInvoicesError } = await supabase.from("finance_invoices")
  .select("id, invoice_number, status, client_id, project_id, total_minor, paid_transaction_id")
  .eq("organization_id", organizationId)
  .in("invoice_number", invoiceSeeds.map((invoice) => invoice.invoice_number));
if (seededInvoicesError) throw new Error(`Could not load seeded invoices: ${seededInvoicesError.message}`);
const invoiceByNumber = new Map(seededInvoices.map((invoice) => [invoice.invoice_number, invoice]));

for (const invoiceSeed of invoiceSeeds) {
  const invoice = invoiceByNumber.get(invoiceSeed.invoice_number);
  if (!invoice) throw new Error(`The seeded invoice ${invoiceSeed.invoice_number} was not returned.`);
  const { data: existingItems, error: existingItemsError } = await supabase.from("finance_invoice_items")
    .select("id").eq("organization_id", organizationId).eq("invoice_id", invoice.id).limit(1);
  if (existingItemsError) throw new Error(`Could not check invoice items: ${existingItemsError.message}`);
  if (!existingItems?.length) {
    const { error: itemsError } = await supabase.from("finance_invoice_items").insert([
      { organization_id: organizationId, invoice_id: invoice.id, description: "Product and service delivery", quantity: 1, unit_amount_minor: invoiceSeed.amount_minor, position: 0 },
      { organization_id: organizationId, invoice_id: invoice.id, description: "Project support", quantity: 1, unit_amount_minor: Math.floor(invoiceSeed.amount_minor / 5), position: 1 },
    ]);
    if (itemsError) throw new Error(`Could not seed invoice items: ${itemsError.message}`);
  }
}

const { data: invoicesAfterItems, error: invoicesAfterItemsError } = await supabase.from("finance_invoices")
  .select("id, invoice_number, status, client_id, project_id, total_minor, paid_transaction_id")
  .eq("organization_id", organizationId)
  .in("invoice_number", invoiceSeeds.map((invoice) => invoice.invoice_number));
if (invoicesAfterItemsError) throw new Error(`Could not refresh seeded invoice totals: ${invoicesAfterItemsError.message}`);
for (const invoice of invoicesAfterItems) invoiceByNumber.set(invoice.invoice_number, invoice);

for (const invoiceSeed of invoiceSeeds) {
  const invoice = invoiceByNumber.get(invoiceSeed.invoice_number);
  if (!invoice) continue;
  if (invoiceSeed.status === "draft" || invoice.status === "paid" || invoice.status === "void") continue;
  if (invoice.status === "draft") {
    const { error } = await supabase.from("finance_invoices").update({ status: "sent" }).eq("organization_id", organizationId).eq("id", invoice.id);
    if (error) throw new Error(`Could not send-state demo invoice: ${error.message}`);
  }
  if (invoiceSeed.status === "overdue" && invoice.status !== "overdue") {
    const { error } = await supabase.from("finance_invoices").update({ status: "overdue" }).eq("organization_id", organizationId).eq("id", invoice.id);
    if (error) throw new Error(`Could not mark demo invoice overdue: ${error.message}`);
  }
}

const paidInvoiceSeed = invoiceSeeds.find((invoice) => invoice.status === "paid");
if (paidInvoiceSeed) {
  const invoice = invoiceByNumber.get(paidInvoiceSeed.invoice_number);
  if (invoice && invoice.status !== "paid") {
    if (invoice.status === "draft") {
      const { error } = await supabase.from("finance_invoices").update({ status: "sent" }).eq("organization_id", organizationId).eq("id", invoice.id);
      if (error) throw new Error(`Could not prepare paid demo invoice: ${error.message}`);
    }
    const externalId = `oflow-demo-paid-invoice-${paidInvoiceSeed.invoice_number}`;
    const { data: existingPayment, error: paymentLookupError } = await supabase.from("transactions")
      .select("id").eq("organization_id", organizationId).eq("external_id", externalId).maybeSingle();
    if (paymentLookupError) throw new Error(`Could not find demo invoice payment: ${paymentLookupError.message}`);
    let paymentId = existingPayment?.id;
    if (!paymentId) {
      const { data: payment, error: paymentError } = await supabase.from("transactions").insert({
        organization_id: organizationId,
        external_id: externalId,
        type: "income",
        client_id: invoice.client_id,
        project_id: invoice.project_id,
        invoice_id: invoice.id,
        customer_name: "Northstar Labs",
        description: `Payment for invoice ${invoice.invoice_number}`,
        category: "invoice",
        amount_minor: invoice.total_minor,
        currency: "USD",
        status: "completed",
        occurred_on: invoiceIssueDate,
        occurred_at: `${invoiceIssueDate}T12:00:00.000Z`,
        created_by: superAdmin.userId,
      }).select("id").single();
      if (paymentError) throw new Error(`Could not seed paid invoice transaction: ${paymentError.message}`);
      paymentId = payment.id;
    }
    const { error: paidUpdateError } = await supabase.from("finance_invoices").update({
      status: "paid",
      paid_at: new Date().toISOString(),
      paid_transaction_id: paymentId,
    }).eq("organization_id", organizationId).eq("id", invoice.id);
    if (paidUpdateError) throw new Error(`Could not mark demo invoice paid: ${paidUpdateError.message}`);
  }
}

const currentMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
const currentMonthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
const { error: budgetsError } = await supabase.from("finance_budgets").upsert([
  {
    organization_id: organizationId,
    name: "Software and tools",
    category_id: categoryByName.get("Software"),
    period_start: currentMonthStart,
    period_end: currentMonthEnd,
    planned_minor: 250000,
    notes: "Monthly software budget for the demo workspace.",
    created_by: superAdmin.userId,
  },
  {
    organization_id: organizationId,
    name: "Contractor support",
    category_id: categoryByName.get("Contractors"),
    period_start: currentMonthStart,
    period_end: currentMonthEnd,
    planned_minor: 600000,
    notes: "Monthly contractor budget for the demo workspace.",
    created_by: superAdmin.userId,
  },
], { onConflict: "organization_id,name,period_start" });
if (budgetsError) throw new Error(`Could not seed budgets: ${budgetsError.message}`);

const recurringRuleId = "00000000-0000-4000-8000-000000000101";
const { error: recurringError } = await supabase.from("finance_recurring_rules").upsert({
  id: recurringRuleId,
  organization_id: organizationId,
  type: "expense",
  category_id: categoryByName.get("Software"),
  description: "Monthly analytics software subscription",
  amount_minor: 12900,
  cadence: "monthly",
  next_run_on: currentMonthEnd,
  end_on: null,
  is_active: true,
  created_by: superAdmin.userId,
}, { onConflict: "id" });
if (recurringError) throw new Error(`Could not seed recurring rules: ${recurringError.message}`);

const payrollPeriodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
const payrollPeriodEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).toISOString().slice(0, 10);
const payrollRows = users.map((account, index) => ({
  id: `00000000-0000-4000-8000-00000000020${index + 1}`,
  organization_id: organizationId,
  user_id: account.userId,
  amount_minor: [820000, 610000, 420000, 0][index],
  period_start: payrollPeriodStart,
  period_end: payrollPeriodEnd,
  paid_on: index === 3 ? null : payrollPeriodEnd,
  status: index === 3 ? "planned" : "paid",
  notes: "Demo payroll entry.",
  created_by: superAdmin.userId,
}));
const { error: payrollError } = await supabase.from("finance_payroll_entries").upsert(payrollRows, { onConflict: "id" });
if (payrollError) throw new Error(`Could not seed payroll entries: ${payrollError.message}`);

const { error: oldActivityError } = await supabase
  .from("activity_logs")
  .delete()
  .eq("organization_id", organizationId)
  .contains("metadata", { seed_batch: "oflow-demo" });
if (oldActivityError) throw new Error(`Could not refresh seeded activity: ${oldActivityError.message}`);

const seededActivity = seededTransactions.map((transaction, index) => ({
  organization_id: organizationId,
  actor_id: transaction.created_by,
  action: index % 2 === 0 ? "transaction_recorded" : "monthly_report_created",
  entity_type: index % 2 === 0 ? "transaction" : "report",
  entity_id: index % 2 === 0 ? transaction.id : null,
  metadata: { seed_batch: "oflow-demo" },
  created_at: transaction.occurred_at,
}));

const { error: activityError } = await supabase.from("activity_logs").insert(seededActivity);
if (activityError) throw new Error(`Could not seed activity logs: ${activityError.message}`);

console.log(`Seeded OFlow Demo (${organizationId}) with ${users.length} role accounts, ${businessRecords.length} business records, ${transactions.length} monthly transactions, and ${seededActivity.length} activity entries.`);
console.log(`Demo emails: ${users.map((account) => account.email).join(", ")}`);
console.log("Password: the value configured in DEMO_SEED_PASSWORD (not printed).");
