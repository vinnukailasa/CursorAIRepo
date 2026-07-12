import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { apiErr } from "@/lib/api";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("demo@studio.com");
  const [password, setPassword] = useState("demo1234");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(email.trim(), password);
      toast.success("Welcome back");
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
          src="https://images.unsplash.com/photo-1665960211264-5e0a7112bacd?w=1200&q=80"
          alt="Indian wedding candid"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-black/25" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <div className="font-serif text-4xl font-semibold leading-tight max-w-md">
            &ldquo;Bookings, part-payments and photographer schedules — finally in one place.&rdquo;
          </div>
          <div className="mt-4 text-white/80 text-sm">Ravi Studios · Warangal</div>
        </div>
      </div>

      <div className="flex items-center justify-center p-8">
        <form onSubmit={submit} className="w-full max-w-sm" data-testid="login-form">
          <Link to="/" className="flex items-center gap-2 mb-10" data-testid="login-brand-link">
            <div className="h-8 w-8 grid place-items-center bg-primary text-primary-foreground rounded-sm">
              <Camera size={18} />
            </div>
            <span className="font-serif text-xl font-semibold">Aperture</span>
          </Link>
          <h1 className="font-serif text-3xl font-semibold">Welcome back</h1>
          <p className="text-muted-foreground text-sm mt-2">Sign in to your studio workspace.</p>

          <div className="mt-8 space-y-5">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                required data-testid="login-email-input" className="mt-2" />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                required data-testid="login-password-input" className="mt-2" />
            </div>
            <Button type="submit" className="w-full bg-primary hover:bg-primary/90" disabled={busy}
              data-testid="login-submit-btn">
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </div>

          <div className="mt-6 text-sm text-muted-foreground">
            New here?{" "}
            <Link to="/register" className="text-primary underline underline-offset-4" data-testid="login-to-register-link">
              Create a studio account
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
