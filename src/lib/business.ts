import { z } from "zod";
import type { RateItem } from "./garage";

export const STORAGE_KEY = "bolmistri.transactions";
export const money = (value: number) => Math.round(value * 100) / 100;
export type Period = "Daily" | "Weekly" | "Monthly";
export type PaymentStatus = "Paid" | "Pending" | "Partially Paid";
const timestamp = z.string().refine((value) => Number.isFinite(Date.parse(value)));
const amount = z.number().finite().nonnegative();
const itemSchema = z.object({
  id: z.string(), name: z.string(), type: z.enum(["Part", "Labor"]),
  price: amount, quantity: z.number().int().positive().default(1),
});
const paymentSchema = z.object({ id: z.string(), amount: amount.refine((value) => value > 0), createdAt: timestamp });
const billSchema = z.object({
  id: z.string(), customer: z.string(), phone: z.string(), vehicle: z.string(),
  createdAt: timestamp, items: z.array(itemSchema), subtotal: amount, grandTotal: amount,
  payments: z.array(paymentSchema).default([]),
  shareStatus: z.enum(["Saved", "WhatsApp Opened", "WhatsApp Blocked"]).default("Saved"),
});
export type BillItem = z.infer<typeof itemSchema>;
export type Payment = z.infer<typeof paymentSchema>;
export type Transaction = z.infer<typeof billSchema>;
export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
export const paidAmount = (bill: Transaction) => money(bill.payments.reduce((sum, p) => sum + p.amount, 0));
export const balance = (bill: Transaction) => money(bill.grandTotal - paidAmount(bill));
export function paymentStatus(bill: Transaction): PaymentStatus {
  if (balance(bill) === 0) return "Paid";
  return paidAmount(bill) > 0 ? "Partially Paid" : "Pending";
}
export function createBill(id: string, customer: string, phone: string, vehicle: string, items: RateItem[], now = new Date().toISOString()): Transaction {
  const snapshot = items.map(({ id, name, type, price }) => ({ id, name, type, price: money(price), quantity: 1 }));
  const total = money(snapshot.reduce((sum, item) => sum + item.price * item.quantity, 0));
  return { id, customer, phone, vehicle, createdAt: now, items: snapshot, subtotal: total, grandTotal: total, payments: [], shareStatus: "Saved" };
}
export function paymentError(bill: Transaction, value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "Enter an amount greater than ₹0.";
  if (money(value) !== value) return "Use no more than two decimal places.";
  if (value > balance(bill)) return "Payment cannot exceed the outstanding balance.";
  return "";
}
export function addPayment(bill: Transaction, value: number, id: string, now = new Date().toISOString()): Transaction {
  if (bill.payments.some((payment) => payment.id === id)) return bill;
  const error = paymentError(bill, value);
  if (error) throw new Error(error);
  return { ...bill, payments: [...bill.payments, { id, amount: money(value), createdAt: now }] };
}
export function decodeRecords(raw: string | null): Transaction[] {
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  const envelope = z.object({ version: z.number().int(), transactions: z.array(z.unknown()) }).safeParse(parsed);
  if (envelope.success && envelope.data.version > 1) throw new Error("This history was saved by a newer version. Update BolMistri before editing it.");
  const rows = envelope.success ? envelope.data.transactions : parsed;
  const bills = z.array(billSchema).parse(rows);
  const ids = new Set<string>();
  for (const bill of bills) {
    if (ids.has(bill.id)) throw new Error("Duplicate bill IDs in saved history. History has not been changed.");
    ids.add(bill.id);
    const paymentIds = new Set(bill.payments.map((p) => p.id));
    if (paymentIds.size !== bill.payments.length || paidAmount(bill) > bill.grandTotal) throw new Error("Saved payments need review. History has not been changed.");
  }
  return bills;
}
export const encodeRecords = (transactions: Transaction[]) => JSON.stringify({ version: 1, transactions });
export function indianDate(value: string | Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export const indianTime = (value: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
export function periodRange(period: Period, selected: string) {
  const date = new Date(`${selected}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) throw new Error("Select a valid date.");
  const key = (d: Date) => d.toISOString().slice(0, 10);
  if (period === "Monthly") {
    return { start: key(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))), end: key(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0))) };
  }
  if (period === "Weekly") {
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    const start = key(date);
    date.setUTCDate(date.getUTCDate() + 6);
    return { start, end: key(date) };
  }
  return { start: selected, end: selected };
}
export function inPeriod(timestamp: string, period: Period, selected: string) {
  const { start, end } = periodRange(period, selected);
  const day = indianDate(timestamp);
  return day >= start && day <= end;
}
export function summarize(transactions: Transaction[], period: Period, selected: string) {
  const bills = transactions.filter((bill) => inPeriod(bill.createdAt, period, selected));
  return {
    bills, billing: money(bills.reduce((sum, bill) => sum + bill.grandTotal, 0)),
    collected: money(transactions.reduce((sum, bill) => sum + bill.payments.filter((p) => inPeriod(p.createdAt, period, selected)).reduce((n, p) => n + p.amount, 0), 0)),
    outstanding: money(bills.reduce((sum, bill) => sum + balance(bill), 0)),
    paid: bills.filter((bill) => paymentStatus(bill) === "Paid").length,
    pending: bills.filter((bill) => paymentStatus(bill) === "Pending").length,
    partial: bills.filter((bill) => paymentStatus(bill) === "Partially Paid").length,
  };
}
export function searchBills(bills: Transaction[], query: string, status: "All Transactions" | PaymentStatus) {
  const q = query.trim().toLowerCase();
  return bills.filter((bill) => (bill.customer.toLowerCase().includes(q) || bill.phone.replace(/\D/g, "").includes(q.replace(/[\s()+-]/g, ""))) && (status === "All Transactions" || paymentStatus(bill) === status));
}