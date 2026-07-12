import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { INR, fmtDate } from "@/lib/format";
import { Camera, Download, AlertCircle, MapPin, Phone, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";

const API_BASE = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function PublicInvoice() {
  const { token } = useParams();
  const [inv, setInv] = useState(null);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data } = await axios.get(`${API_BASE}/public/invoices/${token}`);
        setInv(data);
        setState("ready");
      } catch (e) {
        const status = e?.response?.status;
        setError(
          status === 410 ? "This invoice link has expired."
          : status === 404 ? "This invoice link is invalid or was disabled."
          : (e?.response?.data?.detail || "Failed to load invoice.")
        );
        setState("error");
      }
    })();
  }, [token]);

  if (state === "loading") {
    return (
      <div className="min-h-screen grid place-items-center bg-background text-muted-foreground text-sm">
        Loading invoice…
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="min-h-screen grid place-items-center bg-background p-6">
        <div className="max-w-md text-center border border-border bg-card p-10">
          <AlertCircle size={32} className="mx-auto text-primary mb-4" />
          <div className="font-serif text-2xl font-semibold">Invoice unavailable</div>
          <div className="text-sm text-muted-foreground mt-3">{error}</div>
          <div className="mt-6 text-xs text-muted-foreground">
            Please ask your photographer to re-share the link.
          </div>
        </div>
      </div>
    );
  }

  const statusColor = {
    Paid: "bg-emerald-100 text-emerald-800 border-emerald-200",
    Partial: "bg-amber-100 text-amber-900 border-amber-200",
    Pending: "bg-secondary text-foreground border-border",
    Draft: "bg-muted text-muted-foreground border-border",
  }[inv.status] || "bg-secondary text-foreground border-border";

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Studio header */}
      <header className="border-b border-border bg-card">
        <div className="max-w-[900px] mx-auto px-6 py-6 flex items-center gap-4">
          {inv.studio.logo_url ? (
            <img src={inv.studio.logo_url} alt={inv.studio.name} className="h-12 w-12 object-contain border border-border rounded-sm bg-background" />
          ) : (
            <div className="h-12 w-12 grid place-items-center bg-primary text-primary-foreground rounded-sm">
              <Camera size={20} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="font-serif text-xl font-semibold truncate" data-testid="public-studio-name">{inv.studio.name}</div>
            <div className="text-xs text-muted-foreground truncate">
              {[inv.studio.phone, inv.studio.email, inv.studio.website].filter(Boolean).join(" · ")}
            </div>
          </div>
          <a href={inv.pdf_url} target="_blank" rel="noreferrer">
            <Button className="bg-primary hover:bg-primary/90" data-testid="public-download-pdf-btn">
              <Download size={14} className="mr-2" /> Download PDF
            </Button>
          </a>
        </div>
      </header>

      <main className="max-w-[900px] mx-auto px-6 py-10">
        <div className="flex items-end justify-between flex-wrap gap-4 mb-10">
          <div>
            <div className="overline text-primary mb-2 font-mono" data-testid="public-invoice-number">{inv.invoice_number}</div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold" data-testid="public-main-event">{inv.main_event_name}</h1>
            <div className="text-sm text-muted-foreground mt-2">
              Prepared for <span className="text-foreground">{inv.customer_name}</span> · Event {fmtDate(inv.event_date)}
            </div>
          </div>
          <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-medium ${statusColor}`} data-testid="public-status">
            {inv.status}
          </span>
        </div>

        {/* Totals */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
          <TotalCard label="Grand total" value={INR(inv.total)} testId="public-total" />
          <TotalCard label="Paid" value={INR(inv.paid)} testId="public-paid" />
          <TotalCard label="Balance due" value={INR(inv.balance)} accent testId="public-balance" />
          <TotalCard label="Subtotal" value={INR(inv.subtotal)} testId="public-subtotal" />
        </div>

        {/* Sub-events */}
        {inv.sub_events.length > 0 && (
          <section className="border border-border bg-card p-6 sm:p-8 mb-6">
            <div className="overline text-muted-foreground">Functions</div>
            <div className="font-serif text-2xl font-semibold mt-1 mb-4">Sub-events</div>
            <div className="space-y-3">
              {inv.sub_events.map((se, i) => (
                <div key={i} className="border border-border p-4 bg-background">
                  <div className="flex items-baseline justify-between flex-wrap gap-2">
                    <div className="font-serif text-lg font-semibold">{se.name}</div>
                    <div className="text-sm text-muted-foreground font-mono">
                      {fmtDate(se.date)} {se.start_time && `· ${se.start_time}`}
                    </div>
                  </div>
                  {se.venue && <div className="text-sm text-muted-foreground mt-1">Venue · {se.venue}</div>}
                  {se.description && <div className="text-sm mt-2">{se.description}</div>}
                  {se.assigned_photographer_ids?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {se.assigned_photographer_ids.map((pid) => (
                        <span key={pid} className="text-xs px-2.5 py-1 rounded-full bg-accent text-accent-foreground border border-primary/20">
                          {inv.photographers[pid] || "Photographer"}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Services */}
        <section className="border border-border bg-card p-6 sm:p-8 mb-6">
          <div className="overline text-muted-foreground">Line items</div>
          <div className="font-serif text-2xl font-semibold mt-1 mb-4">Services</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-border text-muted-foreground">
                  <th className="py-2 font-medium">Service</th>
                  <th className="py-2 font-medium text-right w-16">Qty</th>
                  <th className="py-2 font-medium text-right w-28">Rate</th>
                  <th className="py-2 font-medium text-right w-28">Amount</th>
                </tr>
              </thead>
              <tbody>
                {inv.services.map((s, i) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="py-3">
                      <div className="font-medium">{s.name}</div>
                      {s.description && <div className="text-xs text-muted-foreground">{s.description}</div>}
                    </td>
                    <td className="py-3 text-right font-mono">{s.quantity}</td>
                    <td className="py-3 text-right font-mono">{INR(s.unit_price)}</td>
                    <td className="py-3 text-right font-mono">{INR(s.quantity * s.unit_price)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="py-3 text-right text-muted-foreground">Discount</td>
                  <td className="py-3 text-right font-mono">- {INR(inv.discount)}</td>
                </tr>
                <tr>
                  <td colSpan={3} className="py-3 text-right text-muted-foreground">Tax ({inv.tax_percent}%)</td>
                  <td className="py-3 text-right font-mono">{INR(inv.tax_amount)}</td>
                </tr>
                <tr className="border-t border-border">
                  <td colSpan={3} className="py-3 text-right overline">Total</td>
                  <td className="py-3 text-right font-serif text-xl font-semibold text-primary">{INR(inv.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Payment history */}
        {inv.payments.length > 0 && (
          <section className="border border-border bg-card p-6 sm:p-8 mb-6">
            <div className="overline text-muted-foreground">Ledger</div>
            <div className="font-serif text-2xl font-semibold mt-1 mb-4">Payment history</div>
            <ul className="divide-y divide-border">
              {inv.payments.map((p) => (
                <li key={p.id} className="py-3 flex justify-between items-baseline flex-wrap gap-2">
                  <div>
                    <div className="font-serif text-lg font-semibold text-primary">{INR(p.amount)}</div>
                    <div className="text-xs text-muted-foreground">{fmtDate(p.date)} · {p.mode}{p.reference && ` · ${p.reference}`}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Studio contact */}
        <section className="mt-10 pt-6 border-t border-border text-sm text-muted-foreground">
          <div className="font-medium text-foreground font-serif text-lg mb-2">{inv.studio.name}</div>
          <div className="space-y-1">
            {inv.studio.address && <div className="flex items-start gap-2"><MapPin size={13} className="mt-1 shrink-0" /> {inv.studio.address}</div>}
            {inv.studio.phone && <div className="flex items-center gap-2"><Phone size={13} /> {inv.studio.phone}</div>}
            {inv.studio.email && <div className="flex items-center gap-2"><Mail size={13} /> {inv.studio.email}</div>}
            {inv.studio.gstin && <div className="text-xs">GSTIN {inv.studio.gstin}</div>}
          </div>
        </section>

        <footer className="mt-12 text-center text-xs text-muted-foreground">
          Shared securely via <span className="font-serif italic">Aperture</span>
        </footer>
      </main>
    </div>
  );
}

function TotalCard({ label, value, accent, testId }) {
  return (
    <div className={`border border-border p-5 ${accent ? "bg-primary text-primary-foreground" : "bg-card"}`} data-testid={testId}>
      <div className={`overline ${accent ? "text-white/70" : "text-muted-foreground"}`}>{label}</div>
      <div className="font-serif text-xl font-semibold mt-1 tabular-nums">{value}</div>
    </div>
  );
}
