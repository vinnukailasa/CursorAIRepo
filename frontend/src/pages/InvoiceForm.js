import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { toast } from "sonner";
import api, { apiErr } from "@/lib/api";
import { INR, todayISO } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Save, ArrowLeft } from "lucide-react";

const SUB_EVENT_PRESETS = ["Haldi", "Mehendi", "Sangeet", "Wedding", "Reception", "Engagement", "Pre-Wedding Shoot", "Birthday", "Naming Ceremony"];

export default function InvoiceForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const nav = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);
  const [photographers, setPhotographers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    customer_id: "",
    main_event_name: "",
    event_date: "",
    description: "",
    sub_events: [],
    services: [],
    discount: 0,
    tax_percent: 0,
    notes: "",
  });

  useEffect(() => {
    (async () => {
      try {
        const [c, s, p] = await Promise.all([
          api.get("/customers"),
          api.get("/services"),
          api.get("/photographers"),
        ]);
        setCustomers(c.data);
        setServices(s.data);
        setPhotographers(p.data);
        if (isEdit) {
          const inv = await api.get(`/invoices/${id}`);
          const d = inv.data;
          setForm({
            customer_id: d.customer_id,
            main_event_name: d.main_event_name,
            event_date: d.event_date || "",
            description: d.description || "",
            sub_events: d.sub_events || [],
            services: d.services || [],
            discount: d.discount || 0,
            tax_percent: d.tax_percent || 0,
            notes: d.notes || "",
          });
        }
      } catch (e) { toast.error(apiErr(e)); }
      finally { setLoading(false); }
    })();
  }, [id, isEdit]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Sub-events
  const addSubEvent = (preset = "") => set("sub_events", [
    ...form.sub_events,
    { name: preset, date: "", start_time: "", venue: "", description: "", assigned_photographer_ids: [] },
  ]);
  const updSubEvent = (idx, k, v) => set("sub_events", form.sub_events.map((se, i) => i === idx ? { ...se, [k]: v } : se));
  const removeSubEvent = (idx) => set("sub_events", form.sub_events.filter((_, i) => i !== idx));
  const togglePhotog = (idx, pid) => updSubEvent(idx, "assigned_photographer_ids",
    form.sub_events[idx].assigned_photographer_ids.includes(pid)
      ? form.sub_events[idx].assigned_photographer_ids.filter((x) => x !== pid)
      : [...form.sub_events[idx].assigned_photographer_ids, pid]
  );

  // Services
  const addService = (svcId = "") => {
    const svc = services.find((s) => s.id === svcId);
    set("services", [
      ...form.services,
      {
        name: svc ? svc.name : "",
        description: svc ? svc.description : "",
        quantity: 1,
        unit_price: svc ? svc.default_price : 0,
      },
    ]);
  };
  const updService = (idx, k, v) => set("services", form.services.map((s, i) => i === idx ? { ...s, [k]: v } : s));
  const removeService = (idx) => set("services", form.services.filter((_, i) => i !== idx));

  const totals = useMemo(() => {
    const subtotal = form.services.reduce((a, s) => a + (Number(s.quantity) || 0) * (Number(s.unit_price) || 0), 0);
    const disc = Number(form.discount) || 0;
    const tax = Math.max(subtotal - disc, 0) * (Number(form.tax_percent) || 0) / 100;
    const total = Math.max(subtotal - disc, 0) + tax;
    return { subtotal, tax, total };
  }, [form.services, form.discount, form.tax_percent]);

  const save = async () => {
    if (!form.customer_id) return toast.error("Please select a customer");
    if (!form.main_event_name.trim()) return toast.error("Please enter the main event name");
    setSaving(true);
    try {
      const payload = {
        ...form,
        discount: Number(form.discount) || 0,
        tax_percent: Number(form.tax_percent) || 0,
        services: form.services.map((s) => ({
          ...s, quantity: Number(s.quantity) || 0, unit_price: Number(s.unit_price) || 0,
        })),
      };
      const res = isEdit
        ? await api.put(`/invoices/${id}`, payload)
        : await api.post("/invoices", payload);
      toast.success(isEdit ? "Invoice updated" : "Invoice created");
      nav(`/app/invoices/${res.data.id}`);
    } catch (e) { toast.error(apiErr(e)); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="text-muted-foreground">Loading…</div>;

  return (
    <div>
      <div className="flex items-center gap-3 mb-2">
        <Link to="/app/invoices" className="text-sm text-muted-foreground flex items-center gap-1 hover:text-foreground transition-colors duration-150" data-testid="back-to-invoices-link">
          <ArrowLeft size={14} /> Invoices
        </Link>
      </div>
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="overline text-primary mb-2">{isEdit ? "Edit" : "New"}</div>
          <h1 className="font-serif text-4xl font-semibold">{isEdit ? "Edit invoice" : "Create invoice"}</h1>
        </div>
        <Button onClick={save} disabled={saving} className="bg-primary hover:bg-primary/90" data-testid="save-invoice-btn">
          <Save size={14} className="mr-2" /> {saving ? "Saving…" : isEdit ? "Update invoice" : "Create invoice"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main */}
        <div className="lg:col-span-2 space-y-6">
          {/* Customer + Event */}
          <div className="border border-border bg-card p-8">
            <div className="overline text-muted-foreground mb-4">Customer & event</div>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 md:col-span-1">
                <Label>Customer</Label>
                <Select value={form.customer_id} onValueChange={(v) => set("customer_id", v)}>
                  <SelectTrigger className="mt-2" data-testid="inv-customer-select"><SelectValue placeholder="Choose customer" /></SelectTrigger>
                  <SelectContent>
                    {customers.length === 0 && <div className="p-4 text-sm text-muted-foreground">
                      No customers yet. <Link className="text-primary underline" to="/app/customers">Add one</Link>.
                    </div>}
                    {customers.map((c) => <SelectItem key={c.id} value={c.id} data-testid={`inv-customer-opt-${c.id}`}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 md:col-span-1">
                <Label>Primary event date</Label>
                <Input type="date" value={form.event_date} onChange={(e) => set("event_date", e.target.value)}
                  data-testid="inv-event-date-input" className="mt-2" />
              </div>
              <div className="col-span-2">
                <Label>Main event name</Label>
                <Input value={form.main_event_name} onChange={(e) => set("main_event_name", e.target.value)}
                  placeholder="Wedding of Priya & Karthik" data-testid="inv-main-event-input" className="mt-2" />
              </div>
              <div className="col-span-2">
                <Label>Notes / description</Label>
                <Textarea value={form.description} onChange={(e) => set("description", e.target.value)}
                  rows={2} data-testid="inv-description-input" className="mt-2" />
              </div>
            </div>
          </div>

          {/* Sub-events */}
          <div className="border border-border bg-card p-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="overline text-muted-foreground">Functions</div>
                <div className="font-serif text-2xl font-semibold mt-1">Sub-events</div>
              </div>
              <div className="flex gap-2">
                <Select onValueChange={(v) => addSubEvent(v)}>
                  <SelectTrigger className="w-56" data-testid="add-preset-subevent-select">
                    <SelectValue placeholder="Add preset…" />
                  </SelectTrigger>
                  <SelectContent>
                    {SUB_EVENT_PRESETS.map((p) => <SelectItem key={p} value={p} data-testid={`preset-${p}`}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={() => addSubEvent()} data-testid="add-subevent-btn">
                  <Plus size={14} className="mr-1" /> Blank
                </Button>
              </div>
            </div>
            {form.sub_events.length === 0 ? (
              <div className="text-sm text-muted-foreground py-6 text-center border border-dashed border-border">
                Add sub-events like Haldi, Sangeet, Reception with their own dates & photographers.
              </div>
            ) : (
              <div className="space-y-4">
                {form.sub_events.map((se, i) => (
                  <div key={i} className="border border-border p-5 bg-background" data-testid={`subevent-${i}`}>
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                      <div className="col-span-2 md:col-span-2">
                        <Label>Name</Label>
                        <Input value={se.name} onChange={(e) => updSubEvent(i, "name", e.target.value)} data-testid={`sub-name-${i}`} className="mt-2" />
                      </div>
                      <div className="col-span-1">
                        <Label>Date</Label>
                        <Input type="date" value={se.date} onChange={(e) => updSubEvent(i, "date", e.target.value)} data-testid={`sub-date-${i}`} className="mt-2" />
                      </div>
                      <div className="col-span-1">
                        <Label>Time</Label>
                        <Input type="time" value={se.start_time} onChange={(e) => updSubEvent(i, "start_time", e.target.value)} data-testid={`sub-time-${i}`} className="mt-2" />
                      </div>
                      <div className="col-span-2">
                        <Label>Venue</Label>
                        <Input value={se.venue} onChange={(e) => updSubEvent(i, "venue", e.target.value)} data-testid={`sub-venue-${i}`} className="mt-2" />
                      </div>
                      <div className="col-span-2 md:col-span-6">
                        <Label>Description</Label>
                        <Input value={se.description} onChange={(e) => updSubEvent(i, "description", e.target.value)} data-testid={`sub-desc-${i}`} className="mt-2" />
                      </div>
                      <div className="col-span-2 md:col-span-6">
                        <Label>Assigned photographers</Label>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {photographers.length === 0 && <div className="text-xs text-muted-foreground">
                            No team yet — <Link className="text-primary underline" to="/app/photographers">add photographers</Link>.
                          </div>}
                          {photographers.map((p) => {
                            const active = se.assigned_photographer_ids.includes(p.id);
                            return (
                              <span
                                role="button"
                                tabIndex={0}
                                key={p.id}
                                onClick={() => togglePhotog(i, p.id)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    togglePhotog(i, p.id);
                                  }
                                }}
                                data-testid={`sub-photog-${i}-${p.id}`}
                                className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-full border cursor-pointer select-none transition-colors duration-150 ${
                                  active ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-secondary"
                                }`}
                              >
                                <span className={`h-3 w-3 rounded-sm border ${active ? "bg-primary-foreground/90 border-primary-foreground" : "border-border"}`} />
                                {p.name}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                    <div className="text-right mt-3">
                      <Button variant="ghost" size="sm" onClick={() => removeSubEvent(i)} data-testid={`remove-subevent-${i}`}>
                        <Trash2 size={14} className="mr-1" /> Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Services */}
          <div className="border border-border bg-card p-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="overline text-muted-foreground">Line items</div>
                <div className="font-serif text-2xl font-semibold mt-1">Services & pricing</div>
              </div>
              <div className="flex gap-2">
                <Select onValueChange={(v) => addService(v)}>
                  <SelectTrigger className="w-56" data-testid="add-service-select">
                    <SelectValue placeholder="Add from catalog…" />
                  </SelectTrigger>
                  <SelectContent>
                    {services.map((s) => (
                      <SelectItem key={s.id} value={s.id} data-testid={`svc-opt-${s.id}`}>
                        {s.name} · {INR(s.default_price)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={() => addService()} data-testid="add-blank-service-btn">
                  <Plus size={14} className="mr-1" /> Custom
                </Button>
              </div>
            </div>
            {form.services.length === 0 ? (
              <div className="text-sm text-muted-foreground py-6 text-center border border-dashed border-border">
                Add at least one service to price this event.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-border text-muted-foreground">
                    <th className="pb-2 font-medium">Service</th>
                    <th className="pb-2 font-medium">Description</th>
                    <th className="pb-2 font-medium text-right w-20">Qty</th>
                    <th className="pb-2 font-medium text-right w-32">Rate (₹)</th>
                    <th className="pb-2 font-medium text-right w-32">Amount</th>
                    <th className="pb-2 w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {form.services.map((s, i) => (
                    <tr key={i} className="border-b border-border/50 align-top" data-testid={`svc-row-${i}`}>
                      <td className="py-2 pr-2">
                        <Input value={s.name} onChange={(e) => updService(i, "name", e.target.value)} data-testid={`svc-name-${i}`} />
                      </td>
                      <td className="py-2 pr-2">
                        <Input value={s.description} onChange={(e) => updService(i, "description", e.target.value)} data-testid={`svc-desc-${i}`} />
                      </td>
                      <td className="py-2 pr-2">
                        <Input type="number" step="0.5" value={s.quantity} onChange={(e) => updService(i, "quantity", e.target.value)} className="text-right" data-testid={`svc-qty-${i}`} />
                      </td>
                      <td className="py-2 pr-2">
                        <Input type="number" value={s.unit_price} onChange={(e) => updService(i, "unit_price", e.target.value)} className="text-right" data-testid={`svc-rate-${i}`} />
                      </td>
                      <td className="py-2 pr-2 text-right font-mono">
                        {INR((Number(s.quantity) || 0) * (Number(s.unit_price) || 0))}
                      </td>
                      <td className="py-2">
                        <Button variant="ghost" size="icon" onClick={() => removeService(i)} data-testid={`remove-svc-${i}`}>
                          <Trash2 size={14} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Sidebar totals */}
        <div className="lg:col-span-1">
          <div className="border border-border bg-card p-8 lg:sticky lg:top-6">
            <div className="overline text-muted-foreground mb-4">Summary</div>
            <div className="space-y-3 text-sm">
              <Row label="Subtotal" value={INR(totals.subtotal)} />
              <div>
                <Label>Discount (₹)</Label>
                <Input type="number" value={form.discount} onChange={(e) => set("discount", e.target.value)} className="mt-2" data-testid="inv-discount-input" />
              </div>
              <div>
                <Label>Tax %</Label>
                <Input type="number" value={form.tax_percent} onChange={(e) => set("tax_percent", e.target.value)} className="mt-2" data-testid="inv-tax-input" />
              </div>
              <Row label="Tax" value={INR(totals.tax)} />
              <div className="pt-3 mt-3 border-t border-border">
                <div className="flex justify-between items-center">
                  <span className="overline text-muted-foreground">Grand total</span>
                  <span className="font-serif text-2xl font-semibold text-primary" data-testid="inv-grand-total">{INR(totals.total)}</span>
                </div>
              </div>
            </div>
            <div className="mt-6">
              <Label>Invoice notes</Label>
              <Textarea rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} className="mt-2" data-testid="inv-notes-input" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  );
}
