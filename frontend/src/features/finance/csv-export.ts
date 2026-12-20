import { NextResponse } from "next/server";
import { formatUsdMinor } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { listTransactions } from "./transactions-query";

function csvCell(value: string) {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function exportTransactionsCsv(type: "income" | "expense", request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  params.page = "1";
  const pageSize = 1000;
  const firstPage = await listTransactions(type, params, pageSize);
  if (firstPage.count > 10000) {
    return NextResponse.json({ error: "CSV exports are limited to 10,000 rows. Add filters and try again." }, { status: 413 });
  }
  const pages = [firstPage];
  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    pages.push(await listTransactions(type, { ...params, page: String(page) }, pageSize));
  }
  const rows = pages.flatMap((page) => page.rows);
  const csv = [
    ["Date", "Description", "Status", "Category", "Client", "Project", "Amount (USD)"].map(csvCell).join(","),
    ...rows.map((row) => [
      row.occurred_on,
      row.description,
      row.status,
      row.categoryName,
      row.clientName,
      row.projectName,
      formatUsdMinor(row.amount_minor),
    ].map(csvCell).join(",")),
  ].join("\r\n");
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("activity_logs").insert({
    organization_id: firstPage.organization.id,
    actor_id: firstPage.organization.user.id,
    action: `${type}_csv_exported`,
    entity_type: "transaction",
    metadata: { row_count: rows.length, filters: firstPage.filters },
  });
  if (error) throw new Error(`Could not record CSV export: ${error.message}`);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="oflow-${type}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
