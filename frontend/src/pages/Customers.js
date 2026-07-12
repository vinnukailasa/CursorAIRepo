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
import { Pencil, Trash2, UserPlus } from "lucide-react";
import { fmtDate } from "@/lib/format";

const empty = { name: "", phone: "", email: "", address: "", notes: "" };

export default function Customers() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);

  const load = async () => {
    try {
      const { data } = await api.get("/customers");
      setItems(data);
    } catch (e) { toast.error(apiErr(e)); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (c) => { setEditing(c); setForm({ ...empty, ...c }); setOpen(true); };
  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    try {
      if (editing) {
        await api.put(`/customers/${editing.id}`, form);
        toast.success("Customer updated");
      } else {
        await api.post("/customers", form);
        toast.success("Customer added");
      }
      setOpen(false);
      load();
    } catch (e) { toast.error(apiErr(e)); }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/customers/${id}`);
      toast.success("Customer deleted");
      load();
    } catch (e) { toast.error(apiErr(e)); }
  };

  return (
    <div>
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="overline text-primary mb-2">Contacts</div>
          <h1 className="font-serif text-4xl font-semibold">Customers</h1>
          <p className="text-sm text-muted-foreground mt-2">Everyone you have booked — with notes and event history.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="bg-primary hover:bg-primary/90" data-testid="add-customer-btn">
              <UserPlus size={14} className="mr-2" /> Add customer
            </Button>
          </DialogTrigger>
          <DialogContent data-testid="customer-dialog">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit customer" : "Add customer"}</DialogTitle>
              <DialogDescription>Contact details used on invoices and receipts.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-2">
              <div className="col-span-2">
                <Label>Name</Label>
                <Input value={form.name} onChange={upd("name")} data-testid="cust-name-input" className="mt-2" />
              </div>
              <div>
                <Label>Phone</Label>
                <Input value={form.phone} onChange={upd("phone")} data-testid="cust-phone-input" className="mt-2" />
              </div>
              <div>
                <Label>Email</Label>
                <Input value={form.email} onChange={upd("email")} data-testid="cust-email-input" className="mt-2" />
              </div>
              <div className="col-span-2">
                <Label>Address</Label>
                <Textarea value={form.address} onChange={upd("address")} data-testid="cust-address-input" className="mt-2" rows={2} />
              </div>
              <div className="col-span-2">
                <Label>Notes</Label>
                <Textarea value={form.notes} onChange={upd("notes")} data-testid="cust-notes-input" className="mt-2" rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)} data-testid="cust-cancel-btn">Cancel</Button>
              <Button onClick={save} disabled={!form.name.trim()} className="bg-primary hover:bg-primary/90" data-testid="cust-save-btn">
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
          <div className="p-12 text-center text-muted-foreground">
            No customers yet. Add your first customer to start creating invoices.
          </div>
        ) : (
          <table className="w-full text-sm" data-testid="customers-table">
            <thead>
              <tr className="text-left border-b border-border text-muted-foreground">
                <th className="py-3 px-6 font-medium">Name</th>
                <th className="py-3 px-6 font-medium">Phone</th>
                <th className="py-3 px-6 font-medium">Email</th>
                <th className="py-3 px-6 font-medium">Added</th>
                <th className="py-3 px-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id} className="border-b border-border/60 hover:bg-secondary/40">
                  <td className="py-3 px-6 font-medium">{c.name}</td>
                  <td className="py-3 px-6">{c.phone || "—"}</td>
                  <td className="py-3 px-6">{c.email || "—"}</td>
                  <td className="py-3 px-6 text-muted-foreground">{fmtDate(c.created_at)}</td>
                  <td className="py-3 px-6 text-right">
                    <div className="inline-flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(c)} data-testid={`cust-edit-${c.id}`}>
                        <Pencil size={14} />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" data-testid={`cust-del-${c.id}`}>
                            <Trash2 size={14} />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete {c.name}?</AlertDialogTitle>
                            <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => remove(c.id)} data-testid={`cust-confirm-del-${c.id}`}>
                              Delete
                            </AlertDialogAction>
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
