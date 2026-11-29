import { describe, expect, it } from "vitest";
import { addPayment, balance, createBill, decodeRecords, encodeRecords, indianDate, inPeriod, paidAmount, paymentError, paymentStatus, periodRange, searchBills, summarize } from "@/lib/business";
import type { RateItem } from "@/lib/garage";

const repair: RateItem = { id: "repair", name: "Repair", type: "Labor", price: 1200, keywords: ["repair"] };
const bill = () => createBill("BM-1", "Rahul Sharma", "9876543210", "Honda Activa 6G", [repair], "2026-11-28T04:30:00Z");

describe("Original bills and payment rules", () => {
  it("saves original ₹1,200 prices even when the garage rate changes", () => {
    const rates = [{ ...repair }];
    const saved = createBill("original", "Rahul", "9876543210", "Activa", rates);
    const rate = rates[0];
    if (!rate) throw new Error("Missing test repair");
    rate.price = 500;
    expect(saved.items[0]?.price).toBe(1200);
    expect(saved.subtotal).toBe(1200);
    expect(saved.grandTotal).toBe(1200);
    expect(saved.items[0]?.quantity).toBe(1);
  });
  it("starts a shared estimate pending, not collected", () => {
    const saved = { ...bill(), shareStatus: "WhatsApp Opened" as const };
    expect(paidAmount(saved)).toBe(0);
    expect(balance(saved)).toBe(1200);
    expect(paymentStatus(saved)).toBe("Pending");
    expect(summarize([saved], "Daily", "2026-11-28").collected).toBe(0);
  });
  it("records ₹500 received against ₹1,200 as Partially Paid with ₹700 due", () => {
    const updated = addPayment(bill(), 500, "PAY-1", "2026-11-28T05:00:00Z");
    expect(paidAmount(updated)).toBe(500);
    expect(balance(updated)).toBe(700);
    expect(paymentStatus(updated)).toBe("Partially Paid");
    expect(updated.id).toBe("BM-1");
    expect(updated.payments[0]?.createdAt).toBe("2026-11-28T05:00:00Z");
  });
  it("adds another ₹700 to the same bill and marks it Paid", () => {
    const updated = addPayment(addPayment(bill(), 500, "PAY-1"), 700, "PAY-2");
    expect(paidAmount(updated)).toBe(1200);
    expect(balance(updated)).toBe(0);
    expect(paymentStatus(updated)).toBe("Paid");
    expect(updated.id).toBe("BM-1");
    expect(updated.payments.map((p) => p.id)).toEqual(["PAY-1", "PAY-2"]);
  });
  it("Mark as Paid receives the full ₹1,200 balance", () => {
    const updated = addPayment(bill(), balance(bill()), "PAY-FULL");
    expect(updated.payments[0]?.amount).toBe(1200);
    expect(paymentStatus(updated)).toBe("Paid");
    expect(balance(updated)).toBe(0);
  });
  it("rejects a negative amount", () => expect(() => addPayment(bill(), -1, "negative")).toThrow("greater than ₹0"));
  it("rejects a zero payment", () => expect(() => addPayment(bill(), 0, "zero")).toThrow("greater than ₹0"));
  it("rejects overpayment of the ₹700 outstanding balance", () => {
    const partial = addPayment(bill(), 500, "partial");
    expect(() => addPayment(partial, 701, "over")).toThrow("outstanding balance");
    expect(balance(partial)).toBe(700);
  });
  it("rejects nonfinite payments", () => expect(paymentError(bill(), NaN)).toBe("Enter an amount greater than ₹0."));
  it("rejects fractional paise", () => expect(() => addPayment(bill(), 0.001, "small")).toThrow("two decimal places"));
  it("makes a repeated payment ID idempotent", () => {
    const paid = addPayment(bill(), 500, "PAY-1");
    const repeated = addPayment(paid, 500, "PAY-1");
    expect(repeated.payments).toHaveLength(1);
    expect(paidAmount(repeated)).toBe(500);
  });
  it("does not mutate original bill or prior payment history", () => {
    const original = bill();
    const partial = addPayment(original, 500, "PAY-1");
    addPayment(partial, 700, "PAY-2");
    expect(original.payments).toHaveLength(0);
    expect(partial.payments).toHaveLength(1);
    expect(partial.grandTotal).toBe(1200);
  });
  it("uses paise-safe payment arithmetic", () => {
    const small = { ...bill(), grandTotal: 0.3, subtotal: 0.3 };
    const paid = addPayment(addPayment(small, 0.1, "a"), 0.2, "b");
    expect(paidAmount(paid)).toBe(0.3);
    expect(balance(paid)).toBe(0);
  });
});

describe("Persistent history migration", () => {
  it("preserves payments and IDs after serialization and refresh", () => {
    const saved = addPayment(bill(), 500, "PAY-1");
    const restored = decodeRecords(encodeRecords([saved]));
    expect(restored).toEqual([saved]);
    const first = restored[0];
    if (!first) throw new Error("Missing restored bill");
    expect(paymentStatus(first)).toBe("Partially Paid");
  });
  it("migrates old bills without payments to Pending with ₹0 received and ₹1,200 due", () => {
    const { payments, shareStatus, ...legacy } = bill();
    const saved = decodeRecords(JSON.stringify([legacy]))[0];
    if (!saved) throw new Error("Missing migrated bill");
    expect(saved.payments).toEqual([]);
    expect(paidAmount(saved)).toBe(0);
    expect(balance(saved)).toBe(1200);
    expect(paymentStatus(saved)).toBe("Pending");
  });
  it("refuses malformed history rather than overwriting it", () => expect(() => decodeRecords("broken-json")).toThrow());
  it("refuses a newer storage version", () => expect(() => decodeRecords(JSON.stringify({ version: 2, transactions: [] }))).toThrow("newer version"));
  it("rejects duplicate transaction IDs", () => expect(() => decodeRecords(encodeRecords([bill(), bill()]))).toThrow("Duplicate bill IDs"));
  it("rejects stored payments exceeding the original total", () => expect(() => decodeRecords(encodeRecords([{ ...bill(), payments: [{ id: "over", amount: 1201, createdAt: bill().createdAt }] }]))).toThrow("review"));
});

describe("Indian business periods", () => {
  it("uses IST at the 18:30 UTC midnight boundary", () => {
    expect(indianDate("2026-11-27T18:29:59Z")).toBe("2026-11-27");
    expect(indianDate("2026-11-27T18:30:00Z")).toBe("2026-11-28");
  });
  it("daily includes only transactions on the selected Indian day", () => {
    const before = { ...bill(), id: "before", createdAt: "2026-11-27T18:29:59Z" };
    const today = { ...bill(), id: "today", createdAt: "2026-11-27T18:30:00Z" };
    const next = { ...bill(), id: "next", createdAt: "2026-11-28T18:30:00Z" };
    const stats = summarize([before, today, next], "Daily", "2026-11-28");
    expect(stats.bills.map((b) => b.id)).toEqual(["today"]);
    expect(stats.billing).toBe(1200);
    expect(stats.outstanding).toBe(1200);
  });
  it("weekly runs Monday to Sunday for a Saturday selection", () => expect(periodRange("Weekly", "2026-11-28")).toEqual({ start: "2026-11-23", end: "2026-11-29" }));
  it("Sunday belongs to the preceding Monday's week", () => expect(periodRange("Weekly", "2026-11-29")).toEqual({ start: "2026-11-23", end: "2026-11-29" }));
  it("weekly billing excludes the next Monday", () => {
    const monday = { ...bill(), id: "mon", createdAt: "2026-11-23T00:00:00Z" };
    const sunday = { ...bill(), id: "sun", createdAt: "2026-11-29T00:00:00Z" };
    const next = { ...bill(), id: "next", createdAt: "2026-11-30T00:00:00Z" };
    expect(summarize([monday, sunday, next], "Weekly", "2026-11-28").billing).toBe(2400);
  });
  it("monthly runs first to last day of November", () => expect(periodRange("Monthly", "2026-11-28")).toEqual({ start: "2026-11-01", end: "2026-11-30" }));
  it("supports previous months and leap-year February", () => {
    expect(periodRange("Monthly", "2024-02-15")).toEqual({ start: "2024-02-01", end: "2024-02-29" });
    expect(inPeriod("2026-10-15T12:00:00Z", "Monthly", "2026-10-01")).toBe(true);
    expect(inPeriod("2026-11-01T12:00:00Z", "Monthly", "2026-10-01")).toBe(false);
  });
  it("monthly sums actual bills and payments, not samples", () => {
    const pending = bill();
    const partial = addPayment({ ...bill(), id: "partial" }, 500, "PAY-1", "2026-11-28T10:00:00Z");
    const paid = addPayment({ ...bill(), id: "paid" }, 1200, "PAY-2", "2026-11-28T10:00:00Z");
    const stats = summarize([pending, partial, paid], "Monthly", "2026-11-01");
    expect(stats.billing).toBe(3600);
    expect(stats.collected).toBe(1700);
    expect(stats.outstanding).toBe(1900);
    expect([stats.paid, stats.pending, stats.partial]).toEqual([1, 1, 1]);
  });
  it("collects payment in receipt period even if bill was generated earlier", () => {
    const old = { ...bill(), createdAt: "2026-10-20T10:00:00Z" };
    const paid = addPayment(old, 500, "PAY-1", "2026-11-28T10:00:00Z");
    const today = summarize([paid], "Daily", "2026-11-28");
    expect(today.billing).toBe(0);
    expect(today.collected).toBe(500);
    expect(summarize([paid], "Monthly", "2026-10-01").collected).toBe(0);
  });
});

describe("Customer history search and filters", () => {
  it("searches name case-insensitively and formatted phone", () => {
    expect(searchBills([bill()], "RAHUL", "All Transactions")).toHaveLength(1);
    expect(searchBills([bill()], "98765 43210", "All Transactions")).toHaveLength(1);
    expect(searchBills([bill()], "Nandini", "All Transactions")).toHaveLength(0);
  });
  it("filters paid, pending and partial records separately", () => {
    const pending = bill();
    const partial = addPayment({ ...bill(), id: "partial" }, 500, "a");
    const paid = addPayment({ ...bill(), id: "paid" }, 1200, "b");
    const rows = [pending, partial, paid];
    expect(searchBills(rows, "", "Paid").map((b) => b.id)).toEqual(["paid"]);
    expect(searchBills(rows, "", "Pending").map((b) => b.id)).toEqual(["BM-1"]);
    expect(searchBills(rows, "", "Partially Paid").map((b) => b.id)).toEqual(["partial"]);
  });
});