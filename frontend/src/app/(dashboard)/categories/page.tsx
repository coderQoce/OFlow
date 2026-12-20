import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { saveCategoryAction } from "@/features/finance/actions";
import { requireFinanceAdmin } from "@/features/finance/permissions";
import { RecordForm } from "@/features/finance/record-form";

export default async function CategoriesPage() {
  const { organization, supabase } = await requireFinanceAdmin();
  const { data: categories, error } = await supabase.from("finance_categories")
    .select("id, name, type, color").eq("organization_id", organization.id).order("type").order("name");
  if (error) throw new Error(`Could not load categories: ${error.message}`);
  const fields = [
    { name: "name", label: "Category name", type: "text" as const, required: true },
    { name: "type", label: "Transaction type", type: "select" as const, required: true, options: [{ value: "income", label: "Income" }, { value: "expense", label: "Expense" }] },
    { name: "color", label: "Color", type: "text" as const, defaultValue: "#6366f1" },
  ];
  return (
    <div className="space-y-6">
      <header><p className="text-sm font-medium text-indigo-600">Finance</p><h1 className="mt-1 text-2xl font-semibold text-slate-950">Categories</h1><p className="mt-1 text-sm text-slate-500">Keep income and expense reporting organized.</p></header>
      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="h-fit p-5"><h2 className="mb-4 text-sm font-semibold text-slate-900">New category</h2><RecordForm action={saveCategoryAction} fields={fields} submitLabel="Add category" /></Card>
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-slate-900">Your categories</h2></div>
          {!categories?.length ? <EmptyState title="No categories yet" description="Create categories to classify financial activity." /> : <div className="divide-y divide-slate-100">
            {categories.map((category) => <div key={category.id} className="grid gap-4 p-5 sm:grid-cols-[minmax(150px,1fr)_120px_minmax(240px,1.4fr)] sm:items-center">
              <p className="flex items-center gap-2 font-medium text-slate-900"><span className="size-3 rounded-full" style={{ backgroundColor: category.color }} />{category.name}</p>
              <span className="text-sm capitalize text-slate-500">{category.type}</span>
              <details><summary className="cursor-pointer text-sm font-medium text-indigo-700">Edit</summary><div className="mt-4"><RecordForm action={saveCategoryAction} initial={{ id: category.id, name: category.name, type: category.type, color: category.color }} fields={fields} submitLabel="Save category" /></div></details>
            </div>)}
          </div>}
        </Card>
      </div>
    </div>
  );
}
