import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import api, { apiErr } from "@/lib/api";
import { INR, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileText, Search, Plus } from "lucide-react";
import { StatusPill } from "@/pages/Dashboard";

export default function Invoices() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/invoices");
        setItems(data);
      } catch (e) { toast.error(apiErr(e)); }
      finally { setLoading(false); }
    })();
  }, []);

  const filtered = items.filter((i) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      i.invoice_number.toLowerCase().includes(s) ||
      i.customer_name.toLowerCase().includes(s) ||
      (i.main_event_name || "").toLowerCase().includes(s)
    );
  });

  return (
    <div>
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="overline text-primary mb-2">All bookings</div>
          <h1 className="font-serif text-4xl font-semibold">Invoices</h1>
          <p className="text-sm text-muted-foreground mt-2">Every event you have booked, with balance and status.</p>
        </div>
        <Link to="/app/invoices/new">
          <Button className="bg-primary hover:bg-primary/90" data-testid="new-invoice-btn">
            <Plus size={14} className="mr-2" /> New invoice
          </Button>
        </Link>
      </div>

      <div className="mb-4 relative max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by customer, event or number…"
          className="pl-9" data-testid="invoice-search-input" />
      </div>

      <div className="border border-border bg-card">
        {loading ? (
          <div className="p-8 text-muted-foreground">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <FileText className="mx-auto mb-4 text-muted-foreground/70" size={28} />
            {items.length === 0 ? "No invoices yet. Create your first one." : "No results for that search."}
          </div>
        ) : (
          <table className="w-full text-sm" data-testid="invoices-table">
            <thead>
              <tr className="text-left border-b border-border text-muted-foreground">
                <th className="py-3 px-6 font-medium">Invoice</th>
                <th className="py-3 px-6 font-medium">Customer</th>
                <th className="py-3 px-6 font-medium">Event</th>
                <th className="py-3 px-6 font-medium">Date</th>
                <th className="py-3 px-6 font-medium text-right">Total</th>
                <th className="py-3 px-6 font-medium text-right">Paid</th>
                <th className="py-3 px-6 font-medium text-right">Balance</th>
                <th className="py-3 px-6 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((i) => (
                <tr key={i.id} className="border-b border-border/60 hover:bg-secondary/40">
                  <td className="py-3 px-6">
                    <Link to={`/app/invoices/${i.id}`} className="text-primary font-mono" data-testid={`inv-link-${i.id}`}>
                      {i.invoice_number}
                    </Link>
                  </td>
                  <td className="py-3 px-6">{i.customer_name}</td>
                  <td className="py-3 px-6 truncate max-w-[240px]">{i.main_event_name}</td>
                  <td className="py-3 px-6 text-muted-foreground">{fmtDate(i.event_date)}</td>
                  <td className="py-3 px-6 text-right font-mono">{INR(i.total)}</td>
                  <td className="py-3 px-6 text-right font-mono">{INR(i.paid)}</td>
                  <td className="py-3 px-6 text-right font-mono">{INR(i.balance)}</td>
                  <td className="py-3 px-6"><StatusPill status={i.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
