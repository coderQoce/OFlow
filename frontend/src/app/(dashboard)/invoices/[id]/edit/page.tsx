import { InvoiceEditorPage } from "@/features/finance/invoice-pages";

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return <InvoiceEditorPage invoiceId={(await params).id} />;
}
