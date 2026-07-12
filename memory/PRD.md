# Aperture — Photographer Invoice & Event Manager

## Original problem statement
> I got an opportunity from a friend to create an Invoice Management application for a local
> Photographer in Tier 2 town in Telangana. He needs the ability to enter event details:
> customer name, main event name, sub-events, dates, descriptions, services availed with custom
> package pricing (modifiable if events/services change), assigned friend-photographers, and
> multi-part payments (advance + part payments) with balance tracking. I should be able to
> build this as a standalone SaaS I can resell and maintain with zero infrastructure at my end.

## Architecture (v1 shipped)
- **Backend:** FastAPI + Motor + MongoDB. JWT (Bearer) auth. All routes prefixed `/api`.
  Files: `server.py`, `auth.py`, `models.py`, `routes.py`.
- **Frontend:** React 19 + React Router 7, Tailwind + Shadcn UI, axios, sonner toasts.
- **PDF:** reportlab (server-side, branded per studio).
- **Multi-tenancy:** every collection scoped by `studio_id`; each new studio gets 8 seeded default services.

## Personas
- **Studio Owner** (primary): creates studio, manages customers, invoices, team, payments.
- **Reseller (you)**: sign multiple studios up on one deployment; each isolated automatically.

## Core requirements (static)
- Customer management (name, phone, email, address, notes)
- Invoice with main event + N sub-events (Haldi, Sangeet, Reception…) each with own date/time/venue/photographer assignments
- Custom services with per-invoice quantity + rate; catalog for reuse
- Discount + tax % + auto-computed subtotal/total
- Part-payment ledger with mode (Cash/UPI/Bank/…); auto balance & status (Pending → Partial → Paid)
- Branded PDF invoice with studio name
- Multi-studio SaaS (register a studio, isolated data)
- INR (₹), DD/MM/YYYY

## What's shipped (12 Feb 2026)
- ✅ JWT registration + login + `/auth/me`
- ✅ Studio-scoped Customers / Photographers / Services CRUD
- ✅ Auto-seeded default services on new studio signup
- ✅ Invoices: create/edit with sub-events, photographer chip assignment, custom + catalog services, discount/tax
- ✅ Payment ledger (add / delete payments, mode, reference)
- ✅ Auto status Pending/Partial/Paid
- ✅ Dashboard: outstanding, revenue, invoice count, customer count, monthly bar chart (6 months), upcoming events, recent invoices
- ✅ PDF invoice download (reportlab, terracotta branded, itemized services + payment history)
- ✅ Landing page + auth screens
- ✅ 25/25 backend regression tests passing, all UI flows E2E-verified

## What's shipped (iter 2 — 12 Feb 2026)
- ✅ Studio profile: name, phone, email, address, GSTIN, website, PDF footer note
- ✅ Logo upload via Emergent object storage; sidebar + PDF header render the logo
- ✅ Branded invoice PDF (logo + full studio contact block + GSTIN + custom footer)
- ✅ WhatsApp "Share" deep-link on every invoice (`wa.me/91XXXXXXXXXX?text=…`)
- ✅ WhatsApp "Send reminder" deep-link (conditional on balance > 0)
- ✅ Auto +91 prefix for 10-digit Indian phone numbers
- ✅ 41/41 backend tests pass (16 new + 25 regression)

## Prioritized backlog
### P0 — near-term polish (deferred from v1)
- WhatsApp invoice share (deep link with pre-filled message + PDF URL)
- SMS / email reminders for pending balances (Twilio or SendGrid)
- Editable studio profile (logo upload + address + GSTIN for PDF header)

### P1 — retention / revenue
- Stripe / Razorpay subscription billing so you can charge studios ₹499–999/month
- Multi-user per studio (invite editors / admin roles)
- Expense tracking against each event (net profit per booking)
- Google Calendar sync of sub-events

### P2 — nice to have
- Public invoice link (customer-facing view + pay online)
- Photographer availability calendar (avoid double-booking)
- Downloadable CSV reports for GST filing
- Dark mode

## Next Action Items
1. Add WhatsApp share (opens `wa.me/<phone>?text=…` with PDF link) — highest-impact for Indian studios.
2. Turn on Razorpay subscriptions to start collecting ₹499/month per studio.
3. Studio profile upload (logo + GST) so PDFs feel fully branded.
