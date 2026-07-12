import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import api, { apiErr, API_BASE } from "@/lib/api";
import { INR, fmtDate, todayISO } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { StatusPill } from "@/pages/Dashboard";
import { ArrowLeft, Download, Pencil, Plus, Trash2, MessageCircle, BellRing, Link2, Copy, ExternalLink } from "lucide-react";

const MODES = ["Cash", "UPI", "Bank Transfer", "Cheque", "Card", "Other"];

export default function InvoiceDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [inv, setInv] = useState(null);
  const [photographers, setPhotographers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: "", date: todayISO(), mode: "Cash", reference: "", notes: "" });

  const load = async () => {
    try {
      const [i, p] = await Promise.all([
        api.get(`/invoices/${id}`),
        api.get(`/photographers`),
      ]);
      setInv(i.data);
      setPhotographers(p.data);
    } catch (e) { toast.error(apiErr(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  const photogName = (pid) => photographers.find((p) => p.id === pid)?.name || "—";

  const addPayment = async () => {
    if (!payForm.amount || Number(payForm.amount) <= 0) return toast.error("Enter a valid amount");
    try {
      await api.post(`/invoices/${id}/payments`, {
        ...payForm, amount: Number(payForm.amount),
      });
      toast.success("Payment recorded");
      setPayOpen(false);
      setPayForm({ amount: "", date: todayISO(), mode: "Cash", reference: "", notes: "" });
      load();
    } catch (e) { toast.error(apiErr(e)); }
  };

  const removePayment = async (pid) => {
    try {
      await api.delete(`/invoices/${id}/payments/${pid}`);
      toast.success("Payment removed");
      load();
    } catch (e) { toast.error(apiErr(e)); }
  };

  const removeInvoice = async () => {
    try {
      await api.delete(`/invoices/${id}`);
      toast.success("Invoice deleted");
      nav("/app/invoices");
    } catch (e) { toast.error(apiErr(e)); }
  };

  const openPdf = async () => {
    try {
      const token = localStorage.getItem("aperture_token");
      const res = await fetch(`${API_BASE}/invoices/${id}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("PDF download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { toast.error(e.message); }
  };

  const openWhatsapp = async (kind /* 'share' | 'reminder' */) => {
    try {
      const { data } = await api.get(`/invoices/${id}/whatsapp`, { params: { kind } });
      window.open(data.wa_url, "_blank", "noopener");
      toast.success(data.phone ? "Opening WhatsApp" : "Choose a contact in WhatsApp");
    } catch (e) { toast.error(apiErr(e)); }
  };

  if (loading) return <div className="text-muted-foreground">Loading…</div>;
  if (!inv) return null;

  return (
    <div>
      <div className="flex items-center gap-3 mb-2">
        <Link to="/app/invoices" className="text-sm text-muted-foreground flex items-center gap-1 hover:text-foreground transition-colors duration-150" data-testid="back-to-invoices-link">
          <ArrowLeft size={14} /> Invoices
        </Link>
      </div>
      <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
        <div>
          <div className="overline text-primary mb-2 font-mono">{inv.invoice_number}</div>
          <h1 className="font-serif text-4xl font-semibold" data-testid="invoice-main-event">{inv.main_event_name}</h1>
          <div className="text-sm text-muted-foreground mt-2">
            Booked for <span className="text-foreground">{inv.customer_name}</span> · Event {fmtDate(inv.event_date)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={inv.status} />
          <Button variant="outline" onClick={openPdf} data-testid="download-pdf-btn"><Download size={14} className="mr-2" /> PDF</Button>
          <Button
            variant="outline"
            className="border-emerald-500/40 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
            onClick={() => openWhatsapp("share")}
            data-testid="share-whatsapp-btn"
          >
            <MessageCircle size={14} className="mr-2" /> Share
          </Button>
          {inv.balance > 0 && (
            <Button
              className="bg-primary hover:bg-primary/90"
              onClick={() => openWhatsapp("reminder")}
              data-testid="send-reminder-btn"
            >
              <BellRing size={14} className="mr-2" /> Send reminder
            </Button>
          )}
          <Button variant="outline" onClick={() => nav(`/app/invoices/${id}/edit`)} data-testid="edit-invoice-btn"><Pencil size={14} className="mr-2" /> Edit</Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" data-testid="delete-invoice-btn"><Trash2 size={14} className="mr-2" /> Delete</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this invoice?</AlertDialogTitle>
                <AlertDialogDescription>This will remove the invoice and all its payment history.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={removeInvoice} data-testid="confirm-delete-invoice-btn">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Totals row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <TotalCard label="Grand total" value={INR(inv.total)} testId="total-grand" />
        <TotalCard label="Paid" value={INR(inv.paid)} testId="total-paid" />
        <TotalCard label="Balance due" value={INR(inv.balance)} accent testId="total-balance" />
        <TotalCard label="Subtotal" value={INR(inv.subtotal)} testId="total-subtotal" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Sub-events */}
          <div className="border border-border bg-card p-8">
            <div className="overline text-muted-foreground">Functions</div>
            <div className="font-serif text-2xl font-semibold mt-1 mb-4">Sub-events</div>
            {inv.sub_events.length === 0 ? (
              <div className="text-sm text-muted-foreground">No sub-events added.</div>
            ) : (
              <div className="space-y-3">
                {inv.sub_events.map((se, i) => (
                  <div key={i} className="border border-border p-4 bg-background" data-testid={`detail-sub-${i}`}>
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
                            {photogName(pid)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Services */}
          <div className="border border-border bg-card p-8">
            <div className="overline text-muted-foreground">Line items</div>
            <div className="font-serif text-2xl font-semibold mt-1 mb-4">Services</div>
            {inv.services.length === 0 ? (
              <div className="text-sm text-muted-foreground">No services on this invoice.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-border text-muted-foreground">
                    <th className="py-2 font-medium">Service</th>
                    <th className="py-2 font-medium text-right w-20">Qty</th>
                    <th className="py-2 font-medium text-right w-32">Rate</th>
                    <th className="py-2 font-medium text-right w-32">Amount</th>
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
            )}
          </div>

          {inv.notes && (
            <div className="border border-border bg-card p-8">
              <div className="overline text-muted-foreground mb-2">Notes</div>
              <div className="text-sm whitespace-pre-wrap">{inv.notes}</div>
            </div>
          )}
        </div>

        {/* Payments panel */}
        <div className="lg:col-span-1">
          <div className="border border-border bg-card p-8 lg:sticky lg:top-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="overline text-muted-foreground">Ledger</div>
                <div className="font-serif text-2xl font-semibold mt-1">Payments</div>
              </div>
              <Dialog open={payOpen} onOpenChange={setPayOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-primary hover:bg-primary/90" data-testid="add-payment-btn">
                    <Plus size={14} className="mr-1" /> Record
                  </Button>
                </DialogTrigger>
                <DialogContent data-testid="payment-dialog">
                  <DialogHeader>
                    <DialogTitle>Record payment</DialogTitle>
                    <DialogDescription>Log an advance or part-payment for this invoice.</DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-2 gap-4 py-2">
                    <div>
                      <Label>Amount (₹)</Label>
                      <Input type="number" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                        placeholder={inv.balance > 0 ? String(inv.balance) : "0"} data-testid="pay-amount-input" className="mt-2" />
                      <div className="text-xs text-muted-foreground mt-1">Balance due: {INR(inv.balance)}</div>
                    </div>
                    <div>
                      <Label>Date</Label>
                      <Input type="date" value={payForm.date} onChange={(e) => setPayForm({ ...payForm, date: e.target.value })}
                        data-testid="pay-date-input" className="mt-2" />
                    </div>
                    <div>
                      <Label>Mode</Label>
                      <Select value={payForm.mode} onValueChange={(v) => setPayForm({ ...payForm, mode: v })}>
                        <SelectTrigger className="mt-2" data-testid="pay-mode-select"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {MODES.map((m) => <SelectItem key={m} value={m} data-testid={`pay-mode-opt-${m}`}>{m}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Reference</Label>
                      <Input value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
                        placeholder="UPI txn / Cheque #" data-testid="pay-ref-input" className="mt-2" />
                    </div>
                    <div className="col-span-2">
                      <Label>Notes</Label>
                      <Textarea rows={2} value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                        data-testid="pay-notes-input" className="mt-2" />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setPayOpen(false)} data-testid="pay-cancel-btn">Cancel</Button>
                    <Button onClick={addPayment} className="bg-primary hover:bg-primary/90" data-testid="pay-save-btn">Record payment</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            {inv.payments.length === 0 ? (
              <div className="text-sm text-muted-foreground py-4">No payments recorded yet.</div>
            ) : (
              <ul className="divide-y divide-border">
                {inv.payments.map((p) => (
                  <li key={p.id} className="py-4 flex items-start justify-between gap-3" data-testid={`payment-${p.id}`}>
                    <div className="min-w-0">
                      <div className="font-serif text-lg font-semibold text-primary">{INR(p.amount)}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {fmtDate(p.date)} · {p.mode}{p.reference && ` · ${p.reference}`}
                      </div>
                      {p.notes && <div className="text-xs mt-1">{p.notes}</div>}
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" data-testid={`del-pay-${p.id}`}><Trash2 size={14} /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove this payment?</AlertDialogTitle>
                          <AlertDialogDescription>Balance will recalculate automatically.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => removePayment(p.id)} data-testid={`confirm-del-pay-${p.id}`}>Remove</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-6 pt-4 border-t border-border">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Balance due</span>
                <span className="font-serif text-xl font-semibold text-primary" data-testid="detail-balance">{INR(inv.balance)}</span>
              </div>
            </div>
          </div>

          {/* Public share panel */}
          <SharePanel inv={inv} onChanged={load} />
        </div>
      </div>
    </div>
  );
}

function SharePanel({ inv, onChanged }) {
  const publicUrl = inv.share_token ? `${window.location.origin}/i/${inv.share_token}` : "";
  const [expires, setExpires] = useState(inv.share_expires_at || "");
  const [saving, setSaving] = useState(false);

  const toggle = async (enabled) => {
    setSaving(true);
    try {
      await api.put(`/invoices/${inv.id}/share`, {
        share_enabled: enabled,
        share_expires_at: enabled ? expires : "",
      });
      toast.success(enabled ? "Public link enabled" : "Public link disabled");
      await onChanged();
    } catch (e) { toast.error(apiErr(e)); }
    finally { setSaving(false); }
  };

  const saveExpiry = async (newExp) => {
    setExpires(newExp);
    if (!inv.share_enabled) return;
    setSaving(true);
    try {
      await api.put(`/invoices/${inv.id}/share`, {
        share_enabled: true,
        share_expires_at: newExp || "",
      });
      toast.success(newExp ? "Expiry updated" : "Expiry cleared (link never expires)");
      await onChanged();
    } catch (e) { toast.error(apiErr(e)); }
    finally { setSaving(false); }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast.success("Link copied");
    } catch { toast.error("Could not copy — please copy manually"); }
  };

  return (
    <div className="mt-6 border border-border bg-card p-6 lg:sticky lg:top-6" data-testid="share-panel">
      <div className="flex items-center justify-between">
        <div>
          <div className="overline text-muted-foreground">Public link</div>
          <div className="font-serif text-lg font-semibold mt-1 flex items-center gap-2">
            <Link2 size={16} /> Share with customer
          </div>
        </div>
        <Switch
          checked={inv.share_enabled}
          onCheckedChange={toggle}
          disabled={saving}
          data-testid="share-toggle"
        />
      </div>

      {inv.share_enabled ? (
        <>
          <div className="mt-4 flex items-center gap-2">
            <Input value={publicUrl} readOnly className="font-mono text-xs" data-testid="share-url-input" />
            <Button variant="outline" size="icon" onClick={copy} data-testid="share-copy-btn"><Copy size={14} /></Button>
            <a href={publicUrl} target="_blank" rel="noreferrer">
              <Button variant="outline" size="icon" data-testid="share-open-btn"><ExternalLink size={14} /></Button>
            </a>
          </div>
          <div className="mt-4">
            <Label className="text-xs text-muted-foreground">Expires on (leave blank for never)</Label>
            <Input
              type="date"
              value={expires}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => saveExpiry(e.target.value)}
              className="mt-2"
              data-testid="share-expires-input"
            />
            {inv.share_expires_at && (
              <div className="mt-2 text-xs text-muted-foreground">
                Link expires on <span className="font-mono">{fmtDate(inv.share_expires_at)}</span>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="mt-3 text-xs text-muted-foreground">
          Enable to generate a read-only link your customer can open without signing in. The WhatsApp share message will include it automatically.
        </div>
      )}
    </div>
  );
}

function TotalCard({ label, value, accent, testId }) {
  return (
    <div className={`border border-border p-6 ${accent ? "bg-primary text-primary-foreground" : "bg-card"}`} data-testid={testId}>
      <div className={`overline ${accent ? "text-white/70" : "text-muted-foreground"}`}>{label}</div>
      <div className="font-serif text-2xl font-semibold mt-2 tabular-nums">{value}</div>
    </div>
  );
}
