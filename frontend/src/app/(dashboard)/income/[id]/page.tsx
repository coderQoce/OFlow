import { TransactionEditorPage } from "@/features/finance/transactions-page";

export default async function EditIncomePage({ params }: { params: Promise<{ id: string }> }) {
  return <TransactionEditorPage type="income" id={(await params).id} />;
}
