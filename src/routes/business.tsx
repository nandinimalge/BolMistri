import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, ChartNoAxesCombined, Clock3, ReceiptText, Search, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GarageHeader } from "@/components/garage-header";
import { useBusiness } from "@/components/business-provider";
import { StatusBadge, TransactionDetail } from "@/components/transaction-detail";
import { balance, indianDate, indianTime, paidAmount, paymentStatus, periodRange, searchBills, summarize, type PaymentStatus, type Period } from "@/lib/business";
import { rupees } from "@/lib/garage";

export const Route = createFileRoute("/business")({
  head: () => ({ meta: [
    { title: "BolMistri — My Business & Payments" },
    { name: "description", content: "Track garage billing, actual collections, outstanding payments and original repair bills with BolMistri." },
    { property: "og:title", content: "BolMistri — My Business & Payments" },
    { property: "og:description", content: "Daily, weekly and monthly garage business records, payment history and customer billing." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: BusinessPage,
});

function BusinessPage() {
  const { transactions, ready, storageError } = useBusiness();
  const [period, setPeriod] = useState<Period>("Daily");
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"All Transactions" | PaymentStatus>("All Transactions");
  const [historyScope, setHistoryScope] = useState<"period" | "all">("period");
  const [openId, setOpenId] = useState<string | null>(null);
  const day = selected || indianDate();
  const stats = summarize(transactions, period, day);
  const range = periodRange(period, day);
  const visible = searchBills(historyScope === "all" ? transactions : stats.bills, query, status);
  function moveDate(direction: number) {
    const d = new Date(`${day}T00:00:00Z`);
    if (period === "Monthly") { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + direction); }
    else d.setUTCDate(d.getUTCDate() + direction * (period === "Weekly" ? 7 : 1));
    setSelected(d.toISOString().slice(0, 10));
  }
  const summary = [
    { label: "Total Billing", value: rupees(stats.billing), icon: ReceiptText, color: "text-foreground", note: "Estimates generated" },
    { label: "Total Collected", value: rupees(stats.collected), icon: ArrowDownLeft, color: "text-success", note: "Payments received in period" },
    { label: "Pending Payments", value: rupees(stats.outstanding), icon: Clock3, color: "text-primary", note: "Balance on period’s bills" },
    { label: "Total Transactions", value: String(stats.bills.length), icon: ChartNoAxesCombined, color: "text-foreground", note: "Bills generated in period" },
  ];
  return <div className="app-shell">
    <GarageHeader />
    <main className="workspace pb-12 pt-8 sm:pt-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div><div className="mb-2 flex items-center gap-2 text-[10px] text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-success" />GARAGE LEDGER</div><h1 className="font-display text-3xl font-semibold">My Business</h1><p className="mt-2 text-sm text-muted-foreground">Billing. Collections. Every rupee accounted for.</p></div>
        <span className="flex items-center gap-2 text-xs text-muted-foreground"><Wallet size={15} className="text-success" />{transactions.length} lifetime transactions</span>
      </div>
      {storageError && <p role="alert" className="mb-5 rounded-md border border-destructive/30 bg-card p-3 text-sm text-destructive">{storageError}</p>}
      {!ready && !storageError && <p role="status" className="mb-5 text-sm text-muted-foreground">Loading saved history…</p>}
      <section className="mb-6 flex flex-wrap items-center justify-between gap-3 border-y border-border py-4" aria-label="Business period">
        <div role="group" aria-label="Time filter" className="flex rounded-md border border-border p-1">{(["Daily", "Weekly", "Monthly"] as const).map((value) => <Button key={value} size="sm" variant={period === value ? "secondary" : "ghost"} aria-pressed={period === value} onClick={() => setPeriod(value)}>{value}</Button>)}</div>
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous period" title="Previous period" onClick={() => moveDate(-1)}><ChevronLeft /></Button>
          <label className="relative min-w-0"><CalendarDays size={15} className="pointer-events-none absolute left-3 top-3 text-muted-foreground" /><span className="sr-only">Selected {period === "Monthly" ? "month" : "date"}</span><Input type={period === "Monthly" ? "month" : "date"} className="w-44 pl-9 text-xs" value={period === "Monthly" ? day.slice(0, 7) : day} onChange={(e) => { if (e.target.value) setSelected(period === "Monthly" ? `${e.target.value}-01` : e.target.value); }} /></label>
          <Button variant="outline" size="icon" aria-label="Next period" title="Next period" onClick={() => moveDate(1)}><ChevronRight /></Button>
        </div>
      </section>
      <div className="mb-4 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>{range.start}{range.start !== range.end ? ` — ${range.end}` : ""}</span><span>Indian Standard Time</span></div>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Business summary">
        {summary.map(({ label, value, icon: Icon, color, note }) => <article key={label} className="min-w-0 rounded-md border border-border bg-card p-4 sm:p-5"><div className="flex items-start justify-between gap-2"><h2 className="text-xs text-muted-foreground">{label}</h2><Icon size={17} className={color} /></div><p className={`mt-4 break-all font-display text-2xl font-semibold sm:text-3xl ${color}`} data-testid={label}>{value}</p><p className="mt-2 text-[10px] text-muted-foreground">{note}</p></article>)}
      </section>
      <section className="mt-8 grid gap-6 border-y border-border py-6 sm:grid-cols-[1fr_1fr]" aria-label="Business breakdown">
        <div><h2 className="mb-4 font-display text-base font-semibold">Estimate breakdown</h2><div className="space-y-3">{([{ label: "Paid transactions", count: stats.paid, color: "bg-success" }, { label: "Pending transactions", count: stats.pending, color: "bg-primary" }, { label: "Partially paid transactions", count: stats.partial, color: "bg-warning" }]).map(({ label, count, color }) => <div key={label}><div className="mb-1.5 flex justify-between text-xs"><span className="text-muted-foreground">{label}</span><strong>{count}</strong></div><div className="h-1.5 overflow-hidden rounded-sm bg-secondary"><div className={`h-full ${color}`} style={{ width: `${stats.bills.length ? count / stats.bills.length * 100 : 0}%` }} /></div></div>)}</div></div>
        <dl className="space-y-3 sm:border-l sm:border-border sm:pl-6"><div className="flex justify-between text-sm"><dt className="text-muted-foreground">Total estimates generated</dt><dd>{stats.bills.length}</dd></div><div className="flex justify-between text-sm"><dt className="text-muted-foreground">Total amount collected</dt><dd className="font-mono text-success">{rupees(stats.collected)}</dd></div><div className="flex justify-between text-sm"><dt className="text-muted-foreground">Total outstanding amount</dt><dd className="font-mono text-primary">{rupees(stats.outstanding)}</dd></div></dl>
      </section>
      <section className="mt-8" aria-label="Transaction history">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-display text-lg font-semibold"><ReceiptText size={18} className="text-primary" />Billing history <span className="text-sm font-normal text-muted-foreground">({visible.length})</span></h2><div className="flex gap-1" role="group" aria-label="History scope"><Button variant={historyScope === "period" ? "secondary" : "ghost"} size="sm" onClick={() => setHistoryScope("period")} aria-pressed={historyScope === "period"}>Selected period</Button><Button variant={historyScope === "all" ? "secondary" : "ghost"} size="sm" onClick={() => setHistoryScope("all")} aria-pressed={historyScope === "all"}>All history</Button></div></div>
        <div className="mb-4 flex flex-wrap gap-3"><label className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-3 text-muted-foreground" /><span className="sr-only">Search customer name or phone</span><Input placeholder="Customer name or phone" className="min-w-52 pl-9" value={query} onChange={(e) => setQuery(e.target.value)} /></label><label className="sr-only" htmlFor="payment-filter">Payment status filter</label><select id="payment-filter" className="h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground" value={status} onChange={(e) => { const value = e.target.value; if (value === "All Transactions" || value === "Paid" || value === "Pending" || value === "Partially Paid") setStatus(value); }}>{["All Transactions", "Paid", "Pending", "Partially Paid"].map((value) => <option key={value}>{value}</option>)}</select></div>
        {!visible.length ? <div className="flex min-h-48 flex-col items-center justify-center border-y border-border text-center"><ReceiptText size={32} className="mb-3 text-muted-foreground" /><h3 className="text-sm font-medium">{transactions.length ? "No matching transactions" : "No bills yet"}</h3><p className="mt-2 text-xs text-muted-foreground">{transactions.length ? "No records for this selection." : "Your saved estimates will appear here."}</p></div> : <div className="overflow-hidden border-y border-border">
          <div className="hidden grid-cols-[2fr_1.2fr_1fr_1fr_1fr_36px] gap-4 bg-background py-3 text-[10px] uppercase text-muted-foreground md:grid"><span>Customer / vehicle</span><span>Date</span><span className="text-right">Bill amount</span><span className="text-right">Collected / balance</span><span>Status</span><span /></div>
          {visible.map((bill) => <article key={bill.id} className="grid gap-3 border-t border-border py-4 md:grid-cols-[2fr_1.2fr_1fr_1fr_1fr_36px] md:items-center md:gap-4" data-testid="transaction-row"><div className="min-w-0"><Button variant="ghost" className="h-auto max-w-full justify-start p-0 text-left text-sm font-semibold hover:bg-transparent hover:text-primary" onClick={() => setOpenId(bill.id)}><span className="truncate">{bill.customer}</span></Button><p className="mt-1 text-xs text-muted-foreground">{bill.vehicle} · {bill.phone}</p><p className="mt-1 truncate font-mono text-[9px] text-muted-foreground" title={bill.id}>{bill.id}</p></div><p className="text-[11px] text-muted-foreground">{indianTime(bill.createdAt)} IST</p><p className="font-mono text-sm md:text-right"><span className="mr-2 font-sans text-xs text-muted-foreground md:hidden">Bill</span>{rupees(bill.grandTotal)}</p><div className="text-xs md:text-right"><span className="font-mono text-success">{rupees(paidAmount(bill))}</span><p className="mt-1 font-mono text-primary">{rupees(balance(bill))}<span className="ml-1 font-sans text-[10px] text-muted-foreground">due</span></p></div><div><StatusBadge status={paymentStatus(bill)} /></div><Button variant="outline" size="icon" aria-label={`Open bill for ${bill.customer}`} title="View original bill and payments" onClick={() => setOpenId(bill.id)}><ArrowUpRight /></Button></article>)}
        </div>}
      </section>
    </main>
    <TransactionDetail id={openId} onClose={() => setOpenId(null)} />
  </div>;
}