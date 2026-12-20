import { z } from "zod";

const maxSafeMinor = BigInt(Number.MAX_SAFE_INTEGER);
const moneyTextPattern = /^\$?(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?$/;

export const moneyInputSchema = z
  .string()
  .trim()
  .max(24, "Amount is too large.")
  .regex(moneyTextPattern, "Enter a USD amount with up to two decimal places.")
  .transform((input) => {
    const normalized = input.replace(/[$,]/g, "");
    const [whole, fraction = ""] = normalized.split(".");
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  })
  .refine((minor) => minor <= maxSafeMinor, "Amount is too large.");

export const positiveMoneyInputSchema = moneyInputSchema.refine(
  (minor) => minor > 0n,
  "Amount must be greater than zero.",
);

export function parseMoneyInput(input: string): bigint {
  return moneyInputSchema.parse(input);
}

export function toMinorNumber(minor: bigint): number {
  if (minor > maxSafeMinor || minor < -maxSafeMinor) {
    throw new RangeError("Amount exceeds the safe integer range.");
  }
  return Number(minor);
}

export function formatUsdMinor(value: bigint | number | string): string {
  let minor: bigint;

  if (typeof value === "bigint") {
    minor = value;
  } else if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new RangeError("Minor currency units must be a safe integer.");
    }
    minor = BigInt(value);
  } else if (/^-?\d+$/.test(value)) {
    minor = BigInt(value);
  } else {
    throw new TypeError("Minor currency units must be an integer.");
  }

  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  const whole = absolute / 100n;
  const cents = String(absolute % 100n).padStart(2, "0");
  const formattedWhole = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(whole);

  return `${negative ? "-$" : "$"}${formattedWhole}.${cents}`;
}
