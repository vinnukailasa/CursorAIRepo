import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { apiErr } from "@/lib/api";
import { INR, fmtDate, monthLabel } from "@/lib/format";
import { toast } from "sonner";
import { ArrowUpRight, Calendar, IndianRupee, FileText, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/dashboard/stats");
        setStats(data);
      } catch (e) {
        toast.error(apiErr(e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="text-muted-foreground">Loading dashboard…</div>;
  if (!stats) return null;

  const maxRev = Math.max(1, ...stats.monthly_revenue.map((m) => m.revenue));

  return (
    <div>
      <div className="flex items-end justify-between mb-10">
        <div>
          <div className="overline text-primary mb-2">Dashboard</div>
          <h1 className="font-serif text-4xl font-semibold" data-testid="dashboard-title">Studio overview</h1>
        </div>
        <Link to="/app/invoices/new">
          <Button className="bg-primary hover:bg-primary/90" data-testid="dashboard-new-invoice-btn">
            + New invoice
          </Button>
        </Link>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-10">
        <StatCard icon={IndianRupee} label="Outstanding balance" value={INR(stats.total_outstanding)}
          accent testId="stat-outstanding" />
        <StatCard icon={IndianRupee} label="Revenue collected" value={INR(stats.total_revenue)} testId="stat-revenue" />
        <StatCard icon={FileText} label="Invoices" value={stats.total_invoices} testId="stat-invoices" />
        <StatCard icon={Calendar} label="Customers" value={stats.total_customers} testId="stat-customers" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly revenue chart */}
        <div className="lg:col-span-2 border border-border bg-card p-8" data-testid="monthly-revenue-card">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="overline text-muted-foreground">Last 6 months</div>
              <div className="font-serif text-2xl font-semibold mt-1">Payments received</div>
            </div>
          </div>
          <div className="flex items-end gap-3 h-48">
            {stats.monthly_revenue.map((m) => (
              <div key={m.month} className="flex-1 flex flex-col items-center gap-2" data-testid={`bar-${m.month}`}>
                <div className="flex-1 w-full flex items-end">
                  <div
                    className="w-full bg-primary/90 rounded-t-sm transition-all duration-500"
                    style={{ height: `${(m.revenue / maxRev) * 100}%`, minHeight: m.revenue > 0 ? "6px" : "2px" }}
                    title={INR(m.revenue)}
                  />
                </div>
                <div className="text-xs text-muted-foreground">{monthLabel(m.month)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming events */}
        <div className="border border-border bg-card p-8" data-testid="upcoming-events-card">
          <div className="overline text-muted-foreground">Upcoming</div>
          <div className="font-serif text-2xl font-semibold mt-1 mb-6">Sub-events</div>
          {stats.upcoming_events.length === 0 ? (
            <div className="text-sm text-muted-foreground flex items-center gap-2">
              <AlertCircle size={14} /> No upcoming events.
            </div>
          ) : (
            <ul className="space-y-4">
              {stats.upcoming_events.map((e, i) => (
                <li key={i} className="flex items-start gap-3 pb-4 border-b border-border last:border-0 last:pb-0" data-testid={`upcoming-${i}`}>
                  <div className="w-14 shrink-0 text-center">
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      {fmtDate(e.date).slice(3, 5)}
                    </div>
                    <div className="font-serif text-xl font-semibold text-primary leading-none">{fmtDate(e.date).slice(0, 2)}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">{e.sub_event} · {e.customer_name}</div>
                    <div className="text-xs text-muted-foreground truncate">{e.main_event} — {e.venue || "Venue TBA"}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent invoices */}
      <div className="mt-6 border border-border bg-card p-8" data-testid="recent-invoices-card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="overline text-muted-foreground">Recent</div>
            <div className="font-serif text-2xl font-semibold mt-1">Invoices</div>
          </div>
          <Link to="/app/invoices" className="text-sm text-primary flex items-center gap-1" data-testid="view-all-invoices-link">
            View all <ArrowUpRight size={14} />
          </Link>
        </div>
        {stats.recent_invoices.length === 0 ? (
          <div className="text-sm text-muted-foreground">No invoices yet. Create your first one to get started.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b border-border">
                  <th className="py-3 font-medium">Invoice</th>
                  <th className="py-3 font-medium">Customer</th>
                  <th className="py-3 font-medium">Event</th>
                  <th className="py-3 font-medium text-right">Total</th>
                  <th className="py-3 font-medium text-right">Balance</th>
                  <th className="py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {stats.recent_invoices.map((r) => (
                  <tr key={r.id} className="border-b border-border/60 hover:bg-secondary/50">
                    <td className="py-3">
                      <Link to={`/app/invoices/${r.id}`} className="text-primary font-mono" data-testid={`recent-inv-${r.id}`}>{r.invoice_number}</Link>
                    </td>
                    <td className="py-3">{r.customer_name}</td>
                    <td className="py-3 truncate max-w-[200px]">{r.main_event}</td>
                    <td className="py-3 text-right font-mono">{INR(r.total)}</td>
                    <td className="py-3 text-right font-mono">{INR(r.balance)}</td>
                    <td className="py-3"><StatusPill status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent, testId }) {
  return (
    <div className={`border border-border p-6 ${accent ? "bg-primary text-primary-foreground" : "bg-card"}`} data-testid={testId}>
      <div className="flex items-center justify-between mb-4">
        <div className={`h-8 w-8 grid place-items-center rounded-sm ${accent ? "bg-white/15" : "bg-primary/10 text-primary"}`}>
          <Icon size={16} />
        </div>
      </div>
      <div className={`overline ${accent ? "text-white/70" : "text-muted-foreground"}`}>{label}</div>
      <div className="font-serif text-3xl font-semibold mt-1 tabular-nums">{value}</div>
    </div>
  );
}

export function StatusPill({ status }) {
  const map = {
    Paid: "bg-emerald-100 text-emerald-800 border-emerald-200",
    Partial: "bg-amber-100 text-amber-900 border-amber-200",
    Pending: "bg-secondary text-foreground border-border",
    Draft: "bg-muted text-muted-foreground border-border",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium ${map[status] || map.Pending}`}>
      {status}
    </span>
  );
}
