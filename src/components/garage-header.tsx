import { Link } from "@tanstack/react-router";
import { Wrench, ClipboardList, ChartNoAxesCombined } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function GarageHeader({ children }: { children?: ReactNode }) {
  return <header className="app-header">
    <div className="workspace flex min-h-20 flex-wrap items-center justify-between gap-4 py-4">
      <Link to="/" className="flex items-center gap-3" aria-label="BolMistri job card">
        <div className="brand-mark"><Wrench size={23} strokeWidth={2.5} /></div>
        <div><div className="font-display text-2xl font-bold">BolMistri<span className="text-primary">.</span></div><div className="mt-0.5 hidden text-[10px] text-muted-foreground sm:block">YOUR VOICE. YOUR GARAGE.</div></div>
      </Link>
      <nav className="flex gap-1" aria-label="Main navigation">
        <Button variant="ghost" size="sm" asChild><Link to="/" activeProps={{ className: "bg-secondary text-foreground" }} activeOptions={{ exact: true }}><ClipboardList />Job card</Link></Button>
        <Button variant="ghost" size="sm" asChild><Link to="/business" activeProps={{ className: "bg-secondary text-foreground" }}><ChartNoAxesCombined />My Business</Link></Button>
      </nav>
      {children}
    </div>
  </header>;
}