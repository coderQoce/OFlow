import { InvoiceDetailPage } from "@/features/finance/invoice-pages";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return <InvoiceDetailPage invoiceId={(await params).id} />;
}
