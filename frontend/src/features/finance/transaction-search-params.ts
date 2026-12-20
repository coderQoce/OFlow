import type { TransactionQuery } from "./transactions-query";

export function transactionSearchParams(filters: TransactionQuery, page: number) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, page })) {
    if (value !== "" && value !== undefined && value !== null) params.set(key, String(value));
  }
  return params.toString();
}
