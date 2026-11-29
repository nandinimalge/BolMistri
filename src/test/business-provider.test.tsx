import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BusinessProvider, useBusiness } from "@/components/business-provider";
import { STORAGE_KEY, createBill, decodeRecords, encodeRecords, paidAmount } from "@/lib/business";
import { defaultRates, totalPrice } from "@/lib/garage";

let state: ReturnType<typeof useBusiness> | null = null;
function Probe() { state = useBusiness(); return null; }
function current() { if (!state) throw new Error("Missing provider state"); return state; }
const original = createBill("BM-original", "Rahul", "9876543210", "Activa", defaultRates.slice(0, 1), "2026-11-28T10:00:00Z");
beforeEach(() => { localStorage.clear(); state = null; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
async function mount() { render(<BusinessProvider><Probe /></BusinessProvider>); await waitFor(() => expect(current().ready).toBe(true)); }

describe("History storage and draft separation", () => {
  it("saving an identical bill ID twice creates exactly one transaction", async () => {
    await mount();
    act(() => { current().saveBill(original); current().saveBill(original); });
    expect(current().transactions).toHaveLength(1);
    expect(decodeRecords(localStorage.getItem(STORAGE_KEY))).toHaveLength(1);
  });
  it("clearing a draft resets subtotal and total to zero but preserves rates, bills and payments", async () => {
    await mount();
    const rate = defaultRates[0];
    if (!rate) throw new Error("Missing rate");
    act(() => {
      current().saveBill(original);
      current().receivePayment(original.id, 100, "PAY-kept");
      current().setRates([{ ...rate, price: 500 }]);
      current().setItems([{ ...rate, lineId: 1 }]);
    });
    expect(totalPrice(current().items)).toBe(350);
    act(() => current().setItems([]));
    expect(current().items).toEqual([]);
    expect(totalPrice(current().items)).toBe(0);
    expect(current().rates[0]?.price).toBe(500);
    const saved = current().transactions[0];
    if (!saved) throw new Error("Missing history");
    expect(saved.grandTotal).toBe(350);
    expect(paidAmount(saved)).toBe(100);
    expect(decodeRecords(localStorage.getItem(STORAGE_KEY))[0]?.payments[0]?.id).toBe("PAY-kept");
  });
  it("storage write failure does not pretend a bill was saved", async () => {
    await mount();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Browser storage full"); });
    act(() => expect(() => current().saveBill(original)).toThrow("Browser storage full"));
    expect(current().transactions).toEqual([]);
    expect(current().storageError).toBe("Browser storage full");
  });
  it("preserves already stored bills when adding another transaction", async () => {
    await mount();
    localStorage.setItem(STORAGE_KEY, encodeRecords([original]));
    act(() => current().saveBill({ ...original, id: "BM-new" }));
    expect(current().transactions.map((bill) => bill.id)).toEqual(["BM-new", "BM-original"]);
  });
  it("loads payment state from storage after provider remount", async () => {
    await mount();
    act(() => { current().saveBill(original); current().receivePayment(original.id, 350, "PAY-full"); });
    cleanup();
    await mount();
    const restored = current().transactions[0];
    if (!restored) throw new Error("Missing restored bill");
    expect(paidAmount(restored)).toBe(350);
    expect(restored.payments[0]?.id).toBe("PAY-full");
  });
  it("does not replace unreadable history with empty records", async () => {
    localStorage.setItem(STORAGE_KEY, "malformed-history");
    render(<BusinessProvider><Probe /></BusinessProvider>);
    await waitFor(() => expect(current().storageError).not.toBe(""));
    expect(current().ready).toBe(false);
    expect(() => current().saveBill(original)).toThrow("unavailable");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("malformed-history");
  });
});