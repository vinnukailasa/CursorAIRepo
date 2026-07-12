import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { apiErr } from "@/lib/api";

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({
    studio_name: "",
    owner_name: "",
    email: "",
    password: "",
  });
  const [busy, setBusy] = useState(false);
  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await register({ ...form, email: form.email.trim().toLowerCase() });
      toast.success("Studio created");
      nav("/app");
    } catch (err) {
      toast.error(apiErr(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="hidden md:block relative border-r border-border">
        <img
          src="https://images.unsplash.com/photo-1549981832-2ba2ee913334?w=1200&q=80"
          alt="Studio"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-black/30" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <div className="font-serif text-4xl font-semibold leading-tight max-w-md">
            Set up your studio in under a minute.
          </div>
          <div className="mt-4 text-white/80 text-sm">Your customers, invoices, and team — isolated to your studio.</div>
        </div>
      </div>

      <div className="flex items-center justify-center p-8">
        <form onSubmit={submit} className="w-full max-w-sm" data-testid="register-form">
          <Link to="/" className="flex items-center gap-2 mb-10" data-testid="register-brand-link">
            <div className="h-8 w-8 grid place-items-center bg-primary text-primary-foreground rounded-sm">
              <Camera size={18} />
            </div>
            <span className="font-serif text-xl font-semibold">Aperture</span>
          </Link>
          <h1 className="font-serif text-3xl font-semibold">Create your studio</h1>
          <p className="text-muted-foreground text-sm mt-2">A fresh, isolated workspace for your business.</p>

          <div className="mt-8 space-y-5">
            <div>
              <Label>Studio name</Label>
              <Input value={form.studio_name} onChange={upd("studio_name")} required data-testid="reg-studio-name-input" className="mt-2" />
            </div>
            <div>
              <Label>Your name</Label>
              <Input value={form.owner_name} onChange={upd("owner_name")} required data-testid="reg-owner-name-input" className="mt-2" />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={upd("email")} required data-testid="reg-email-input" className="mt-2" />
            </div>
            <div>
              <Label>Password</Label>
              <Input type="password" value={form.password} onChange={upd("password")} required minLength={6} data-testid="reg-password-input" className="mt-2" />
            </div>
            <Button type="submit" className="w-full bg-primary hover:bg-primary/90" disabled={busy}
              data-testid="register-submit-btn">
              {busy ? "Creating…" : "Create studio"}
            </Button>
          </div>

          <div className="mt-6 text-sm text-muted-foreground">
            Already have a studio?{" "}
            <Link to="/login" className="text-primary underline underline-offset-4" data-testid="register-to-login-link">
              Sign in
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
