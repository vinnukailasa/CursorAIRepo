import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import api, { apiErr, API_BASE } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Upload, Save, Trash2, Camera } from "lucide-react";
import { useAuth } from "@/lib/auth";

const empty = { name: "", phone: "", email: "", address: "", gstin: "", website: "", footer_note: "" };

export default function StudioSettings() {
  const { refreshUser } = useAuth();
  const [form, setForm] = useState(empty);
  const [logoUrl, setLogoUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const loadLogo = async (path) => {
    setLogoUrl(null);
    if (!path) return;
    try {
      const token = localStorage.getItem("aperture_token");
      const res = await fetch(`${API_BASE}/studio/logo/view`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      setLogoUrl(URL.createObjectURL(blob));
    } catch { /* ignore */ }
  };

  const load = async () => {
    try {
      const { data } = await api.get("/studio");
      setForm({
        name: data.name || "", phone: data.phone || "", email: data.email || "",
        address: data.address || "", gstin: data.gstin || "", website: data.website || "",
        footer_note: data.footer_note || "",
      });
      await loadLogo(data.logo_path);
    } catch (e) { toast.error(apiErr(e)); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    return () => { if (logoUrl) URL.revokeObjectURL(logoUrl); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    if (!form.name.trim()) return toast.error("Studio name is required");
    setSaving(true);
    try {
      await api.put("/studio", form);
      toast.success("Studio profile saved");
      if (refreshUser) await refreshUser();
    } catch (e) { toast.error(apiErr(e)); }
    finally { setSaving(false); }
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return toast.error("Logo must be under 2 MB");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await api.post("/studio/logo", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Logo uploaded");
      await loadLogo(data.logo_path);
      if (refreshUser) await refreshUser();
    } catch (err) { toast.error(apiErr(err)); }
    finally { setUploading(false); }
  };

  const removeLogo = async () => {
    try {
      await api.delete("/studio/logo");
      setLogoUrl(null);
      toast.success("Logo removed");
      if (refreshUser) await refreshUser();
    } catch (e) { toast.error(apiErr(e)); }
  };

  if (loading) return <div className="text-muted-foreground">Loading…</div>;

  return (
    <div>
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="overline text-primary mb-2">Branding</div>
          <h1 className="font-serif text-4xl font-semibold">Studio profile</h1>
          <p className="text-sm text-muted-foreground mt-2">These details appear on every invoice PDF you download or share.</p>
        </div>
        <Button onClick={save} disabled={saving} className="bg-primary hover:bg-primary/90" data-testid="save-studio-btn">
          <Save size={14} className="mr-2" /> {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Logo */}
        <div className="border border-border bg-card p-8">
          <div className="overline text-muted-foreground mb-4">Logo</div>
          <div className="aspect-square bg-secondary/50 border border-border rounded-sm grid place-items-center overflow-hidden" data-testid="logo-preview">
            {logoUrl ? (
              <img src={logoUrl} alt="Studio logo" className="max-h-full max-w-full object-contain p-4" />
            ) : (
              <Camera size={32} className="text-muted-foreground/70" />
            )}
          </div>
          <div className="mt-4 flex gap-2">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onFile} data-testid="logo-file-input" />
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading} data-testid="upload-logo-btn" className="flex-1">
              <Upload size={14} className="mr-2" /> {uploading ? "Uploading…" : logoUrl ? "Replace" : "Upload"}
            </Button>
            {logoUrl && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="icon" data-testid="remove-logo-btn"><Trash2 size={14} /></Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove logo?</AlertDialogTitle>
                    <AlertDialogDescription>New invoice PDFs will fall back to the studio name only.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={removeLogo} data-testid="confirm-remove-logo-btn">Remove</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
          <div className="mt-3 text-xs text-muted-foreground">PNG, JPG or WEBP. Under 2 MB. Square works best.</div>
        </div>

        {/* Fields */}
        <div className="lg:col-span-2 border border-border bg-card p-8 grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <Label>Studio name</Label>
            <Input value={form.name} onChange={upd("name")} data-testid="studio-name-input" className="mt-2" />
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={form.phone} onChange={upd("phone")} placeholder="+91 …" data-testid="studio-phone-input" className="mt-2" />
          </div>
          <div>
            <Label>Email</Label>
            <Input value={form.email} onChange={upd("email")} data-testid="studio-email-input" className="mt-2" />
          </div>
          <div className="col-span-2">
            <Label>Address</Label>
            <Textarea value={form.address} onChange={upd("address")} rows={3} data-testid="studio-address-input" className="mt-2" />
          </div>
          <div>
            <Label>GSTIN</Label>
            <Input value={form.gstin} onChange={upd("gstin")} placeholder="15-digit GSTIN" data-testid="studio-gstin-input" className="mt-2" />
          </div>
          <div>
            <Label>Website</Label>
            <Input value={form.website} onChange={upd("website")} placeholder="studio.co.in" data-testid="studio-website-input" className="mt-2" />
          </div>
          <div className="col-span-2">
            <Label>PDF footer note</Label>
            <Textarea value={form.footer_note} onChange={upd("footer_note")} rows={2}
              placeholder="Payment terms, cancellation policy, etc." data-testid="studio-footer-input" className="mt-2" />
          </div>
        </div>
      </div>
    </div>
  );
}
