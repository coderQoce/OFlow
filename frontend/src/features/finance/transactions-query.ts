import { z } from "zod";
import { requireFinanceAdmin } from "./permissions";

const querySchema = z.object({
  q: z.string().trim().max(120).default(""),
  category: z.string().uuid().optional(),
  client: z.string().uuid().optional(),
  project: z.string().uuid().optional(),
  status: z.enum(["pending", "completed", "failed"]).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sort: z.enum(["occurred_on", "amount_minor", "description", "created_at"]).default("occurred_on"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export type TransactionQuery = z.infer<typeof querySchema>;

export async function listTransactions(
  type: "income" | "expense",
  searchParams: Record<string, string | string[] | undefined>,
  pageSize = 20,
) {
  const parsed = querySchema.safeParse({
    q: searchParams.q,
    category: searchParams.category,
    client: searchParams.client,
    project: searchParams.project,
    status: searchParams.status,
    from: searchParams.from,
    to: searchParams.to,
    sort: searchParams.sort,
    order: searchParams.order,
    page: searchParams.page,
  });
  const filters = parsed.success ? parsed.data : querySchema.parse({});
  const { organization, supabase } = await requireFinanceAdmin();
  let query = supabase
    .from("transactions")
    .select("id, type, description, customer_name, amount_minor, status, occurred_on, category_id, client_id, project_id, notes", { count: "exact" })
    .eq("organization_id", organization.id)
    .eq("type", type)
    .is("deleted_at", null);

  if (filters.q) query = query.ilike("description", `%${filters.q}%`);
  if (filters.category) query = query.eq("category_id", filters.category);
  if (filters.client) query = query.eq("client_id", filters.client);
  if (filters.project) query = query.eq("project_id", filters.project);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.from) query = query.gte("occurred_on", filters.from);
  if (filters.to) query = query.lte("occurred_on", filters.to);

  const offset = (filters.page - 1) * pageSize;
  const { data, error, count } = await query
    .order(filters.sort, { ascending: filters.order === "asc" })
    .range(offset, offset + pageSize - 1);
  if (error) throw new Error(`Could not load ${type} transactions: ${error.message}`);

  const rows = data ?? [];
  const categoryIds = [...new Set(rows.flatMap((row) => row.category_id ? [row.category_id] : []))];
  const clientIds = [...new Set(rows.flatMap((row) => row.client_id ? [row.client_id] : []))];
  const projectIds = [...new Set(rows.flatMap((row) => row.project_id ? [row.project_id] : []))];
  const [categoriesResult, clientsResult, projectsResult] = await Promise.all([
    categoryIds.length
      ? supabase.from("finance_categories").select("id, name").eq("organization_id", organization.id).in("id", categoryIds)
      : Promise.resolve({ data: [], error: null }),
    clientIds.length
      ? supabase.from("finance_clients").select("id, name").eq("organization_id", organization.id).in("id", clientIds)
      : Promise.resolve({ data: [], error: null }),
    projectIds.length
      ? supabase.from("finance_projects").select("id, name").eq("organization_id", organization.id).in("id", projectIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  for (const [label, result] of [["categories", categoriesResult], ["clients", clientsResult], ["projects", projectsResult]] as const) {
    if (result.error) throw new Error(`Could not load transaction ${label}: ${result.error.message}`);
  }
  const categories = new Map((categoriesResult.data ?? []).map((item) => [item.id, item.name]));
  const clients = new Map((clientsResult.data ?? []).map((item) => [item.id, item.name]));
  const projects = new Map((projectsResult.data ?? []).map((item) => [item.id, item.name]));

  return {
    type,
    organization,
    filters,
    rows: rows.map((row) => ({
      ...row,
      categoryName: row.category_id ? categories.get(row.category_id) ?? "—" : "—",
      clientName: row.client_id ? clients.get(row.client_id) ?? row.customer_name : row.customer_name,
      projectName: row.project_id ? projects.get(row.project_id) ?? "—" : "—",
    })),
    count: count ?? 0,
    pageSize,
    totalPages: Math.max(1, Math.ceil((count ?? 0) / pageSize)),
  };
}

