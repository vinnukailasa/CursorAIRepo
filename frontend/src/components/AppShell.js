import { NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { Camera, LayoutDashboard, Users, FileText, UserRound, Wrench, LogOut, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { API_BASE } from "@/lib/api";

const items = [
  { to: "/app", end: true, icon: LayoutDashboard, label: "Dashboard", tid: "nav-dashboard" },
  { to: "/app/invoices", icon: FileText, label: "Invoices", tid: "nav-invoices" },
  { to: "/app/customers", icon: Users, label: "Customers", tid: "nav-customers" },
  { to: "/app/photographers", icon: UserRound, label: "Team", tid: "nav-photographers" },
  { to: "/app/services", icon: Wrench, label: "Services", tid: "nav-services" },
  { to: "/app/settings", icon: Settings, label: "Studio", tid: "nav-settings" },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [logoUrl, setLogoUrl] = useState(null);

  useEffect(() => {
    let objectUrl;
    (async () => {
      try {
        const token = localStorage.getItem("aperture_token");
        const res = await fetch(`${API_BASE}/studio/logo/view`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        setLogoUrl(objectUrl);
      } catch { /* ignore */ }
    })();
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [user?.studio_id]);

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-[240px_1fr]">
      {/* Sidebar */}
      <aside className="border-r border-border bg-card md:min-h-screen md:sticky md:top-0" data-testid="app-sidebar">
        <div className="p-6 border-b border-border">
          <div className="flex items-center gap-2">
            {logoUrl ? (
              <div className="h-9 w-9 rounded-sm overflow-hidden border border-border bg-background grid place-items-center">
                <img src={logoUrl} alt="Studio logo" className="max-h-full max-w-full object-contain" />
              </div>
            ) : (
              <div className="h-8 w-8 grid place-items-center bg-primary text-primary-foreground rounded-sm">
                <Camera size={18} />
              </div>
            )}
            <div className="leading-tight">
              <div className="font-serif text-lg font-semibold">Aperture</div>
              <div className="text-[11px] text-muted-foreground truncate max-w-[160px]" data-testid="studio-name">
                {user?.studio_name}
              </div>
            </div>
          </div>
        </div>
        <nav className="p-3 flex flex-col gap-1">
          {items.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.end}
              data-testid={it.tid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-sm text-sm transition-colors duration-150 ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-muted hover:text-foreground"
                }`
              }
            >
              <it.icon size={16} />
              {it.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto p-4 border-t border-border md:absolute md:bottom-0 md:w-[239px] bg-card">
          <div className="text-xs text-muted-foreground mb-2 truncate" data-testid="current-user-email">
            {user?.email}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => {
              logout();
              nav("/login");
            }}
            data-testid="logout-btn"
          >
            <LogOut size={14} className="mr-2" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Main */}
      <main className="min-h-screen bg-background">
        <div className="max-w-[1400px] mx-auto p-6 md:p-10">{children}</div>
      </main>
    </div>
  );
}
