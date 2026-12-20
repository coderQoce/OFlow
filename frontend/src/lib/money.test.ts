import { describe, expect, it } from "vitest";
import {
  formatUsdMinor,
  moneyInputSchema,
  parseMoneyInput,
  positiveMoneyInputSchema,
  toMinorNumber,
} from "./money";

describe("money helpers", () => {
  it("parses grouped USD form values exactly into cents", () => {
    expect(parseMoneyInput("$1,234.56")).toBe(123456n);
    expect(parseMoneyInput("8")).toBe(800n);
    expect(parseMoneyInput("0.4")).toBe(40n);
  });

  it("rejects malformed, over-precision, and unsafe values", () => {
    expect(moneyInputSchema.safeParse("1.234").success).toBe(false);
    expect(moneyInputSchema.safeParse("1,23.00").success).toBe(false);
    expect(moneyInputSchema.safeParse("90071992547409.92").success).toBe(false);
    expect(positiveMoneyInputSchema.safeParse("0.00").success).toBe(false);
  });

  it("formats minor units without floating-point arithmetic", () => {
    expect(formatUsdMinor(123456n)).toBe("$1,234.56");
    expect(formatUsdMinor(-7n)).toBe("-$0.07");
    expect(toMinorNumber(123456n)).toBe(123456);
  });
});
