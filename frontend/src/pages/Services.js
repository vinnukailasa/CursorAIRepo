import { useEffect, useState } from "react";
import { toast } from "sonner";
import api, { apiErr } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Pencil, Trash2, Plus } from "lucide-react";
import { INR } from "@/lib/format";

const empty = { name: "", category: "", default_price: 0, description: "" };

export default function Services() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);

  const load = async () => {
    try {
      const { data } = await api.get("/services");
      setItems(data);
    } catch (e) { toast.error(apiErr(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (s) => { setEditing(s); setForm({ ...empty, ...s }); setOpen(true); };
  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    try {
      const payload = { ...form, default_price: Number(form.default_price) || 0 };
      if (editing) await api.put(`/services/${editing.id}`, payload);
      else await api.post("/services", payload);
      toast.success(editing ? "Service updated" : "Service added");
      setOpen(false); load();
    } catch (e) { toast.error(apiErr(e)); }
  };

  const remove = async (id) => {
    try { await api.delete(`/services/${id}`); toast.success("Removed"); load(); }
    catch (e) { toast.error(apiErr(e)); }
  };

  return (
    <div>
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="overline text-primary mb-2">Catalog</div>
          <h1 className="font-serif text-4xl font-semibold">Services</h1>
          <p className="text-sm text-muted-foreground mt-2">Default services with rates — you can still override the price on each invoice.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="bg-primary hover:bg-primary/90" data-testid="add-service-btn">
              <Plus size={14} className="mr-2" /> Add service
            </Button>
          </DialogTrigger>
          <DialogContent data-testid="service-dialog">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit service" : "Add service"}</DialogTitle>
              <DialogDescription>Reusable line item — price can still be overridden per invoice.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-2">
              <div className="col-span-2"><Label>Name</Label>
                <Input value={form.name} onChange={upd("name")} data-testid="svc-name-input" className="mt-2" />
              </div>
              <div><Label>Category</Label>
                <Input value={form.category} onChange={upd("category")} placeholder="photography, drone…" data-testid="svc-category-input" className="mt-2" />
              </div>
              <div><Label>Default price (₹)</Label>
                <Input type="number" value={form.default_price} onChange={upd("default_price")} data-testid="svc-price-input" className="mt-2" />
              </div>
              <div className="col-span-2"><Label>Description</Label>
                <Textarea value={form.description} onChange={upd("description")} data-testid="svc-desc-input" className="mt-2" rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)} data-testid="svc-cancel-btn">Cancel</Button>
              <Button onClick={save} disabled={!form.name.trim()} className="bg-primary hover:bg-primary/90" data-testid="svc-save-btn">
                {editing ? "Update" : "Add"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border border-border bg-card">
        {loading ? (
          <div className="p-8 text-muted-foreground">Loading…</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">No services yet.</div>
        ) : (
          <table className="w-full text-sm" data-testid="services-table">
            <thead>
              <tr className="text-left border-b border-border text-muted-foreground">
                <th className="py-3 px-6 font-medium">Service</th>
                <th className="py-3 px-6 font-medium">Category</th>
                <th className="py-3 px-6 font-medium text-right">Default price</th>
                <th className="py-3 px-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id} className="border-b border-border/60 hover:bg-secondary/40">
                  <td className="py-3 px-6">
                    <div className="font-medium">{s.name}</div>
                    {s.description && <div className="text-xs text-muted-foreground mt-1">{s.description}</div>}
                  </td>
                  <td className="py-3 px-6 text-muted-foreground">{s.category || "—"}</td>
                  <td className="py-3 px-6 text-right font-mono">{INR(s.default_price)}</td>
                  <td className="py-3 px-6 text-right">
                    <div className="inline-flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(s)} data-testid={`svc-edit-${s.id}`}><Pencil size={14} /></Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" data-testid={`svc-del-${s.id}`}><Trash2 size={14} /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete {s.name}?</AlertDialogTitle>
                            <AlertDialogDescription>This will not affect invoices already using it.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => remove(s.id)} data-testid={`svc-confirm-del-${s.id}`}>Delete</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
