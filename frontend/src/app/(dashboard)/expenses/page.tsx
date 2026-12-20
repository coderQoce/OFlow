import { TransactionsPage } from "@/features/finance/transactions-page";

export default function ExpensesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <TransactionsPage type="expense" searchParams={searchParams} />;
}
