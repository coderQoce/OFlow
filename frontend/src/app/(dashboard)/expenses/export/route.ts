import { exportTransactionsCsv } from "@/features/finance/csv-export";

export async function GET(request: Request) {
  return exportTransactionsCsv("expense", request);
}
