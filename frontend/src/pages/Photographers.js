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

const empty = { name: "", phone: "", email: "", specialty: "", default_rate: 0, notes: "" };

export default function Photographers() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);

  const load = async () => {
    try {
      const { data } = await api.get("/photographers");
      setItems(data);
    } catch (e) { toast.error(apiErr(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (p) => { setEditing(p); setForm({ ...empty, ...p }); setOpen(true); };
  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    try {
      const payload = { ...form, default_rate: Number(form.default_rate) || 0 };
      if (editing) await api.put(`/photographers/${editing.id}`, payload);
      else await api.post("/photographers", payload);
      toast.success(editing ? "Team member updated" : "Team member added");
      setOpen(false);
      load();
    } catch (e) { toast.error(apiErr(e)); }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/photographers/${id}`);
      toast.success("Removed");
      load();
    } catch (e) { toast.error(apiErr(e)); }
  };

  return (
    <div>
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="overline text-primary mb-2">Team</div>
          <h1 className="font-serif text-4xl font-semibold">Photographers</h1>
          <p className="text-sm text-muted-foreground mt-2">Your roster of friend / freelance photographers to assign to events.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="bg-primary hover:bg-primary/90" data-testid="add-photographer-btn">
              <Plus size={14} className="mr-2" /> Add photographer
            </Button>
          </DialogTrigger>
          <DialogContent data-testid="photog-dialog">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit photographer" : "Add photographer"}</DialogTitle>
              <DialogDescription>Team members you can assign to sub-events on any invoice.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-2">
              <div className="col-span-2"><Label>Name</Label>
                <Input value={form.name} onChange={upd("name")} data-testid="ph-name-input" className="mt-2" />
              </div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={upd("phone")} data-testid="ph-phone-input" className="mt-2" /></div>
              <div><Label>Email</Label><Input value={form.email} onChange={upd("email")} data-testid="ph-email-input" className="mt-2" /></div>
              <div><Label>Specialty</Label><Input value={form.specialty} onChange={upd("specialty")} placeholder="Candid, Drone…" data-testid="ph-specialty-input" className="mt-2" /></div>
              <div><Label>Default day rate (₹)</Label>
                <Input type="number" value={form.default_rate} onChange={upd("default_rate")} data-testid="ph-rate-input" className="mt-2" />
              </div>
              <div className="col-span-2"><Label>Notes</Label>
                <Textarea value={form.notes} onChange={upd("notes")} data-testid="ph-notes-input" className="mt-2" rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)} data-testid="ph-cancel-btn">Cancel</Button>
              <Button onClick={save} disabled={!form.name.trim()} className="bg-primary hover:bg-primary/90" data-testid="ph-save-btn">
                {editing ? "Update" : "Add"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="text-muted-foreground">Loading…</div>
        ) : items.length === 0 ? (
          <div className="col-span-full p-12 border border-dashed border-border text-center text-muted-foreground bg-card">
            No photographers yet. Add your first team member.
          </div>
        ) : items.map((p) => (
          <div key={p.id} className="border border-border bg-card p-6" data-testid={`photog-card-${p.id}`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="font-serif text-xl font-semibold">{p.name}</div>
                <div className="text-xs text-muted-foreground mt-1 overline">{p.specialty || "General"}</div>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" onClick={() => openEdit(p)} data-testid={`ph-edit-${p.id}`}><Pencil size={14} /></Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" data-testid={`ph-del-${p.id}`}><Trash2 size={14} /></Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Remove {p.name}?</AlertDialogTitle>
                      <AlertDialogDescription>They will no longer appear in assignment lists.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => remove(p.id)} data-testid={`ph-confirm-del-${p.id}`}>Remove</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
            <div className="mt-5 space-y-1 text-sm">
              <div className="text-muted-foreground">{p.phone || "—"}</div>
              <div className="text-muted-foreground">{p.email || "—"}</div>
            </div>
            <div className="mt-4 pt-4 border-t border-border text-sm">
              <span className="text-muted-foreground">Day rate</span>
              <span className="ml-2 font-mono">{INR(p.default_rate)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
