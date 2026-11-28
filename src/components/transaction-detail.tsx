import { useEffect, useRef, useState } from "react";
import { CheckCheck, CreditCard, IndianRupee, ReceiptText, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useBusiness } from "@/components/business-provider";
import { balance, indianTime, money, newId, paidAmount, paymentError, paymentStatus } from "@/lib/business";
import { rupees } from "@/lib/garage";

export function StatusBadge({ status }: { status: string }) {
  const color = status === "Paid" ? "bg-success-muted text-success" : status === "Partially Paid" ? "bg-warning-muted text-warning" : "bg-primary-muted text-primary";
  return <span className={`inline-flex whitespace-nowrap rounded px-2 py-1 text-[11px] font-medium ${color}`}>{status}</span>;
}

export function TransactionDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { transactions, receivePayment } = useBusiness();
  const bill = transactions.find((row) => row.id === id);
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");
  const [confirmation, setConfirmation] = useState<{ amount: number; id: string } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const saving = useRef(false);
  useEffect(() => { setEditing(false); setAmount(""); setConfirmation(null); setError(""); setNotice(""); }, [id]);
  function requestPayment(value: number) {
    if (!bill) return;
    const message = paymentError(bill, value);
    setError(message);
    if (!message) setConfirmation({ amount: value, id: newId("PAY") });
  }
  function confirmPayment() {
    if (!bill || !confirmation || saving.current) return;
    saving.current = true;
    try {
      receivePayment(bill.id, confirmation.amount, confirmation.id);
      setConfirmation(null); setEditing(false); setAmount(""); setError("");
      setNotice("Payment saved");
    } catch (e) { setError(e instanceof Error ? e.message : "Payment could not be saved."); }
    finally { saving.current = false; }
  }
  let received = 0;
  return <Dialog open={Boolean(id)} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 font-display"><ReceiptText className="text-primary" />Original bill</DialogTitle>
        <DialogDescription className="break-all font-mono text-[10px]">{bill?.id ?? "Bill unavailable"}</DialogDescription>
      </DialogHeader>
      {bill && <>
        <div className="flex flex-wrap items-start justify-between gap-3 border-y border-border py-4">
          <div><p className="font-display text-xl font-semibold">{bill.customer}</p><p className="mt-1 text-sm text-muted-foreground">{bill.vehicle}</p><p className="text-sm text-muted-foreground">{bill.phone}</p><p className="mt-2 text-xs text-muted-foreground">{indianTime(bill.createdAt)} IST</p></div>
          <div className="text-right"><StatusBadge status={paymentStatus(bill)} /><p className="mt-2 text-[11px] text-muted-foreground">{bill.shareStatus}</p></div>
        </div>
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left text-[11px] text-muted-foreground"><th className="py-2 font-medium">Part / service</th><th className="px-2 font-medium">Qty</th><th className="px-2 text-right font-medium">Unit price</th><th className="text-right font-medium">Amount</th></tr></thead>
          <tbody>{bill.items.map((item, index) => <tr key={`${item.id}-${index}`} className="border-b border-border"><td className="py-3">{item.name}<span className="block text-[10px] text-muted-foreground">{item.type}</span></td><td className="px-2">{item.quantity}</td><td className="px-2 text-right font-mono">{rupees(item.price)}</td><td className="text-right font-mono">{rupees(money(item.price * item.quantity))}</td></tr>)}</tbody>
        </table></div>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between text-muted-foreground"><dt>Subtotal</dt><dd className="font-mono">{rupees(bill.subtotal)}</dd></div>
          <div className="flex justify-between font-semibold"><dt>Grand total</dt><dd className="font-mono">{rupees(bill.grandTotal)}</dd></div>
          <div className="flex justify-between text-success"><dt>Amount paid</dt><dd className="font-mono">{rupees(paidAmount(bill))}</dd></div>
          <div className="flex justify-between text-primary"><dt>Remaining balance</dt><dd className="font-mono">{rupees(balance(bill))}</dd></div>
        </dl>
        <section className="border-t border-border pt-4">
          <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold"><Wallet size={16} className="text-success" />Payments</h3>
          {notice && <p role="status" className="mb-3 text-sm text-success">{notice}</p>}
          {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
          {confirmation ? <div className="space-y-3">
            <p className="text-sm">Confirm receiving <strong>{rupees(confirmation.amount)}</strong> from {bill.customer}?</p>
            <p className="text-xs text-muted-foreground">Remaining after payment: {rupees(money(balance(bill) - confirmation.amount))}</p>
            <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { setConfirmation(null); setError(""); }}>Cancel</Button><Button variant="whatsapp" onClick={confirmPayment}><CheckCheck />Confirm Payment</Button></div>
          </div> : balance(bill) === 0 ? <p className="flex items-center gap-2 text-sm font-semibold text-success"><CheckCheck size={18} />Paid in Full</p> : <>
            <div className="flex flex-wrap gap-2"><Button variant="whatsapp" onClick={() => requestPayment(balance(bill))}><CheckCheck />Mark as Paid</Button><Button variant="outline" onClick={() => { setEditing(true); setError(""); setNotice(""); }}><CreditCard />Update Payment</Button></div>
            {editing && <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); requestPayment(Number(amount)); }}>
              <label className="block text-xs text-muted-foreground" htmlFor="payment-amount">Additional amount received</label>
              <div className="flex gap-2"><div className="relative min-w-0 flex-1"><IndianRupee size={14} className="absolute left-3 top-3 text-muted-foreground" /><Input id="payment-amount" type="number" step="any" className="pl-8" value={amount} onChange={(e) => setAmount(e.target.value)} /></div><Button type="submit">Review Payment</Button></div>
            </form>}
          </>}
        </section>
        <section className="border-t border-border pt-4">
          <h3 className="font-display text-sm font-semibold">Payment history</h3>
          <ol className="ml-2 mt-4 border-l border-border pl-5">
            <li className="relative pb-5"><span className="timeline-dot bg-primary" /><div className="flex justify-between gap-2 text-sm"><span>Initial bill</span><strong className="font-mono">{rupees(bill.grandTotal)}</strong></div><p className="mt-1 text-[11px] text-muted-foreground">{indianTime(bill.createdAt)} IST · Balance {rupees(bill.grandTotal)}</p></li>
            {bill.payments.map((payment) => {
              received = money(received + payment.amount);
              return <li key={payment.id} className="relative pb-5"><span className="timeline-dot bg-success" /><div className="flex justify-between gap-2 text-sm"><span>Payment received</span><strong className="font-mono text-success">{rupees(payment.amount)}</strong></div><p className="mt-1 text-[11px] text-muted-foreground">{indianTime(payment.createdAt)} IST · Balance {rupees(money(bill.grandTotal - received))}</p><p className="mt-1 break-all font-mono text-[9px] text-muted-foreground">{payment.id}</p></li>;
            })}
          </ol>
        </section>
      </>}
    </DialogContent>
  </Dialog>;
}