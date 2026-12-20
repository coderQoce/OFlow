import { TransactionsPage } from "@/features/finance/transactions-page";

export default function IncomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <TransactionsPage type="income" searchParams={searchParams} />;
}
