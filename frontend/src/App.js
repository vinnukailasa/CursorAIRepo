import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";

import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ProtectedRoute from "@/components/ProtectedRoute";
import AppShell from "@/components/AppShell";
import Dashboard from "@/pages/Dashboard";
import Customers from "@/pages/Customers";
import Photographers from "@/pages/Photographers";
import Services from "@/pages/Services";
import Invoices from "@/pages/Invoices";
import InvoiceForm from "@/pages/InvoiceForm";
import InvoiceDetail from "@/pages/InvoiceDetail";
import StudioSettings from "@/pages/StudioSettings";
import PublicInvoice from "@/pages/PublicInvoice";

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/app" replace />;
  return children;
}

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/i/:token" element={<PublicInvoice />} />
            <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />

            <Route path="/app" element={<ProtectedRoute><AppShell><Dashboard /></AppShell></ProtectedRoute>} />
            <Route path="/app/customers" element={<ProtectedRoute><AppShell><Customers /></AppShell></ProtectedRoute>} />
            <Route path="/app/photographers" element={<ProtectedRoute><AppShell><Photographers /></AppShell></ProtectedRoute>} />
            <Route path="/app/services" element={<ProtectedRoute><AppShell><Services /></AppShell></ProtectedRoute>} />
            <Route path="/app/invoices" element={<ProtectedRoute><AppShell><Invoices /></AppShell></ProtectedRoute>} />
            <Route path="/app/invoices/new" element={<ProtectedRoute><AppShell><InvoiceForm /></AppShell></ProtectedRoute>} />
            <Route path="/app/invoices/:id" element={<ProtectedRoute><AppShell><InvoiceDetail /></AppShell></ProtectedRoute>} />
            <Route path="/app/invoices/:id/edit" element={<ProtectedRoute><AppShell><InvoiceForm /></AppShell></ProtectedRoute>} />
            <Route path="/app/settings" element={<ProtectedRoute><AppShell><StudioSettings /></AppShell></ProtectedRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </div>
  );
}

export default App;
