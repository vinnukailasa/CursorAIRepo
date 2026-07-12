import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Camera, ArrowRight, Check, IndianRupee, Users, FileText, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Landing() {
  const nav = useNavigate();
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <header className="border-b border-border bg-card/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2" data-testid="brand-home-link">
            <div className="h-8 w-8 grid place-items-center bg-primary text-primary-foreground rounded-sm">
              <Camera size={18} />
            </div>
            <span className="font-serif text-xl font-semibold">Aperture</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="ghost" size="sm" data-testid="nav-login-btn">Sign in</Button>
            </Link>
            <Link to="/register">
              <Button size="sm" data-testid="nav-signup-btn" className="bg-primary hover:bg-primary/90">
                Start free <ArrowRight size={14} className="ml-1" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="max-w-[1200px] mx-auto px-6 pt-20 pb-24 grid md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-7">
            <div className="overline text-primary mb-6">For Indian photography studios</div>
            <h1 className="font-serif text-5xl sm:text-6xl lg:text-7xl font-semibold leading-[1.02] tracking-tight">
              Every event booked.<br/>
              <span className="text-primary italic">Every rupee</span> tracked.
            </h1>
            <p className="mt-8 text-lg text-muted-foreground max-w-xl leading-relaxed">
              Aperture replaces messy notebooks and WhatsApp threads with one calm workspace for
              customer bookings, sub-event schedules, team assignments and part-payments — built for
              the way Indian studios actually work.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Button
                size="lg"
                className="bg-primary hover:bg-primary/90 rounded-full px-8"
                onClick={() => nav("/register")}
                data-testid="hero-signup-btn"
              >
                Create your studio <ArrowRight size={16} className="ml-2" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="rounded-full px-8"
                onClick={() => nav("/login")}
                data-testid="hero-demo-btn"
              >
                Try demo login
              </Button>
            </div>
            <div className="mt-6 text-sm text-muted-foreground">
              Demo credentials: <span className="font-mono">demo@studio.com</span> / <span className="font-mono">demo1234</span>
            </div>
          </div>
          <div className="md:col-span-5">
            <div className="relative">
              <img
                src="https://images.unsplash.com/photo-1665960213508-48f07086d49c?w=900&q=80"
                alt="Indian wedding photography"
                className="w-full h-[540px] object-cover rounded-sm border border-border"
              />
              <div className="absolute -bottom-6 -left-6 bg-card border border-border p-5 w-64 shadow-sm">
                <div className="overline text-muted-foreground">Outstanding balance</div>
                <div className="font-serif text-3xl font-semibold text-primary mt-1">₹ 1,84,500</div>
                <div className="mt-2 text-xs text-muted-foreground">Across 12 events this month</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-border bg-secondary/40">
        <div className="max-w-[1200px] mx-auto px-6 py-24">
          <div className="overline text-primary">Purpose-built</div>
          <h2 className="font-serif text-4xl sm:text-5xl font-semibold mt-3 max-w-2xl leading-tight">
            The tools a wedding photographer actually needs.
          </h2>
          <div className="mt-14 grid md:grid-cols-12 gap-6">
            <Feature icon={Calendar} title="Sub-events, done right" span={5}
              text="Model Haldi, Sangeet, Reception with individual dates, venues, and lead photographers assigned per function." />
            <Feature icon={IndianRupee} title="Part-payments tracked" span={7}
              text="Advance, part payment, balance — every entry timestamped with mode (Cash / UPI / Bank), auto-calculated remaining balance." />
            <Feature icon={Users} title="Assign your team" span={7}
              text="Add freelance photographers as a private roster and tag them to specific sub-events on each booking." />
            <Feature icon={FileText} title="Branded invoice PDFs" span={5}
              text="Download printable invoice PDFs with your studio name, itemized services, and complete payment history." />
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="border-t border-border">
        <div className="max-w-[1000px] mx-auto px-6 py-24 text-center">
          <div className="overline text-primary">One plan, everything included</div>
          <h2 className="font-serif text-4xl sm:text-5xl font-semibold mt-3">
            Free while you set up your studio.
          </h2>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
            Multi-studio SaaS built to be resold. Each studio gets its own isolated workspace,
            customers, invoices and photographer roster.
          </p>
          <div className="mt-12 border border-border bg-card p-10 max-w-md mx-auto text-left">
            <div className="overline text-muted-foreground">Studio plan</div>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="font-serif text-5xl font-semibold">₹ 0</span>
              <span className="text-muted-foreground">/ studio / month</span>
            </div>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Unlimited invoices & customers",
                "Assign unlimited team photographers",
                "Downloadable PDF invoices",
                "Multi-event with sub-event scheduling",
                "Full part-payment ledger",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <Check size={16} className="text-primary" /> {f}
                </li>
              ))}
            </ul>
            <Button
              className="mt-8 w-full bg-primary hover:bg-primary/90"
              onClick={() => nav("/register")}
              data-testid="pricing-signup-btn"
            >
              Create your studio
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8">
        <div className="max-w-[1200px] mx-auto px-6 text-sm text-muted-foreground">
          © {new Date().getFullYear()} Aperture — For studios who take photographs, not paperwork.
        </div>
      </footer>
    </div>
  );
}

function Feature({ icon: Icon, title, text, span }) {
  return (
    <div className={`md:col-span-${span} border border-border bg-card p-8 hover:-translate-y-0.5 transition-transform duration-200`}>
      <div className="h-9 w-9 grid place-items-center bg-primary/10 text-primary rounded-sm mb-6">
        <Icon size={18} />
      </div>
      <div className="font-serif text-2xl font-semibold mb-2">{title}</div>
      <p className="text-muted-foreground text-sm leading-relaxed">{text}</p>
    </div>
  );
}
