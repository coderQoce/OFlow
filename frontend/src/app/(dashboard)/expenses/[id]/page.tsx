import { TransactionEditorPage } from "@/features/finance/transactions-page";

export default async function EditExpensePage({ params }: { params: Promise<{ id: string }> }) {
  return <TransactionEditorPage type="expense" id={(await params).id} />;
}
