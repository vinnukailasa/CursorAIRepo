"""Iteration 3 backend tests: Public share links, tokenized public endpoints, and WhatsApp share link append."""
import os
import uuid
import pytest
import requests

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "").rstrip("/")
assert BASE_URL, "REACT_APP_BACKEND_URL must be set"


# ---------- helpers ----------
def _register_new_studio(name_prefix: str = "ShareStudio"):
    email = f"test_{uuid.uuid4().hex[:10]}@example.com"
    payload = {
        "studio_name": f"{name_prefix} {uuid.uuid4().hex[:6]}",
        "owner_name": "Share Owner",
        "email": email,
        "password": "testpass123",
    }
    r = requests.post(f"{BASE_URL}/api/auth/register", json=payload, timeout=30)
    assert r.status_code == 200, r.text
    d = r.json()
    return d["token"], d["user"], email


def _h(token):
    return {"Authorization": f"Bearer {token}"}


def _hj(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def _tiny_png_bytes() -> bytes:
    import base64
    return base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
    )


def _make_invoice(token: str, studio_name: str = "Share Test Studio"):
    """Create a studio profile + customer + invoice and return (headers, inv, cust_id)."""
    h = _hj(token)
    # Set studio profile
    requests.put(f"{BASE_URL}/api/studio", headers=h, json={
        "name": studio_name, "phone": "9812345670", "email": "studio@example.com",
        "address": "12 MG Road", "gstin": "29ABCDE1234F1Z5",
        "website": "https://studio.example.com", "footer_note": "Thanks",
    }, timeout=15)
    # customer
    c = requests.post(f"{BASE_URL}/api/customers", headers=h,
                      json={"name": "TEST_ShareCust", "phone": "9812345671"},
                      timeout=15).json()
    inv = requests.post(f"{BASE_URL}/api/invoices", headers=h, json={
        "customer_id": c["id"],
        "main_event_name": "Share Wedding",
        "event_date": "2026-06-15",
        "sub_events": [{"name": "Reception", "date": "2026-06-15", "venue": "Palace"}],
        "services": [{"name": "Package", "quantity": 1, "unit_price": 10000}],
        "discount": 0, "tax_percent": 0,
    }, timeout=15).json()
    return h, inv, c["id"]


# ============================================================
# InvoiceOut share fields present
# ============================================================
class TestInvoiceOutShareFields:
    def test_new_invoice_has_share_fields(self):
        tok, _, _ = _register_new_studio()
        h, inv, _ = _make_invoice(tok)
        # share_enabled/token/expires_at present on invoice
        assert "share_enabled" in inv, inv
        assert "share_token" in inv
        assert "share_expires_at" in inv
        assert inv["share_enabled"] is False
        assert inv["share_token"] == ""
        assert inv["share_expires_at"] == ""

        # GET returns them too
        r = requests.get(f"{BASE_URL}/api/invoices/{inv['id']}", headers=_h(tok), timeout=15)
        assert r.status_code == 200
        d = r.json()
        for k in ("share_enabled", "share_token", "share_expires_at"):
            assert k in d


# ============================================================
# PUT /api/invoices/{iid}/share
# ============================================================
class TestShareToggle:
    def test_enable_generates_token(self):
        tok, _, _ = _register_new_studio()
        h, inv, _ = _make_invoice(tok)
        r = requests.put(
            f"{BASE_URL}/api/invoices/{inv['id']}/share",
            headers=h, json={"share_enabled": True, "share_expires_at": ""},
            timeout=15,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["share_enabled"] is True
        assert d["share_token"] and len(d["share_token"]) > 10
        assert d["share_expires_at"] == ""

    def test_toggle_off_keeps_token(self):
        tok, _, _ = _register_new_studio()
        h, inv, _ = _make_invoice(tok)
        r1 = requests.put(
            f"{BASE_URL}/api/invoices/{inv['id']}/share",
            headers=h, json={"share_enabled": True, "share_expires_at": ""}, timeout=15,
        )
        token1 = r1.json()["share_token"]
        # Toggle OFF
        r2 = requests.put(
            f"{BASE_URL}/api/invoices/{inv['id']}/share",
            headers=h, json={"share_enabled": False, "share_expires_at": ""}, timeout=15,
        )
        assert r2.status_code == 200
        d2 = r2.json()
        assert d2["share_enabled"] is False
        assert d2["share_token"] == token1, "token should be preserved when toggled off"
        # Toggle ON again — same token reused
        r3 = requests.put(
            f"{BASE_URL}/api/invoices/{inv['id']}/share",
            headers=h, json={"share_enabled": True, "share_expires_at": ""}, timeout=15,
        )
        d3 = r3.json()
        assert d3["share_enabled"] is True
        assert d3["share_token"] == token1

    def test_set_expiry_date_persists(self):
        tok, _, _ = _register_new_studio()
        h, inv, _ = _make_invoice(tok)
        r = requests.put(
            f"{BASE_URL}/api/invoices/{inv['id']}/share",
            headers=h, json={"share_enabled": True, "share_expires_at": "2099-12-31"},
            timeout=15,
        )
        assert r.status_code == 200
        assert r.json()["share_expires_at"] == "2099-12-31"
        # Persist via GET
        g = requests.get(f"{BASE_URL}/api/invoices/{inv['id']}", headers=h, timeout=15).json()
        assert g["share_expires_at"] == "2099-12-31"
        assert g["share_enabled"] is True

    def test_share_tenant_isolation(self):
        tok_a, _, _ = _register_new_studio("ShareA")
        tok_b, _, _ = _register_new_studio("ShareB")
        h_a, inv_a, _ = _make_invoice(tok_a)
        # B tries to toggle A's share
        r = requests.put(
            f"{BASE_URL}/api/invoices/{inv_a['id']}/share",
            headers=_hj(tok_b), json={"share_enabled": True, "share_expires_at": ""},
            timeout=15,
        )
        assert r.status_code == 404


# ============================================================
# Public endpoints (no auth)
# ============================================================
class TestPublicEndpoints:
    @pytest.fixture(scope="class")
    def ctx(self):
        tok, _, _ = _register_new_studio("PubShare")
        h, inv, cust_id = _make_invoice(tok, studio_name="Pub Share Studio")
        # Upload a logo
        files = {"file": ("logo.png", _tiny_png_bytes(), "image/png")}
        requests.post(f"{BASE_URL}/api/studio/logo", headers=_h(tok), files=files, timeout=60)
        # Add a payment for status coverage
        requests.post(f"{BASE_URL}/api/invoices/{inv['id']}/payments",
                      headers=h, json={"amount": 2500, "date": "2026-01-15", "mode": "UPI"},
                      timeout=15)
        # Enable share
        r = requests.put(f"{BASE_URL}/api/invoices/{inv['id']}/share",
                         headers=h, json={"share_enabled": True, "share_expires_at": ""}, timeout=15)
        share_token = r.json()["share_token"]
        return {"token": tok, "headers": h, "invoice_id": inv["id"],
                "invoice_number": inv["invoice_number"], "share_token": share_token}

    def test_public_get_no_auth(self, ctx):
        # Explicitly send NO Authorization header
        r = requests.get(f"{BASE_URL}/api/public/invoices/{ctx['share_token']}", timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["invoice_number"] == ctx["invoice_number"]
        assert d["main_event_name"] == "Share Wedding"
        assert d["customer_name"] == "TEST_ShareCust"
        assert len(d["services"]) == 1
        assert len(d["sub_events"]) == 1
        assert d["total"] == 10000
        assert d["paid"] == 2500
        assert d["balance"] == 7500
        assert d["status"] == "Partial"
        assert len(d["payments"]) == 1
        assert "studio" in d
        st = d["studio"]
        assert st["name"] == "Pub Share Studio"
        for k in ("phone", "email", "address", "gstin", "website", "logo_url"):
            assert k in st
        assert st["logo_url"].endswith(f"/api/public/invoices/{ctx['share_token']}/logo")
        assert d["pdf_url"].endswith(f"/api/public/invoices/{ctx['share_token']}/pdf")

    def test_public_pdf_no_auth(self, ctx):
        r = requests.get(f"{BASE_URL}/api/public/invoices/{ctx['share_token']}/pdf", timeout=30)
        assert r.status_code == 200, r.text
        assert r.headers.get("content-type", "").startswith("application/pdf")
        assert r.content[:4] == b"%PDF"
        assert len(r.content) > 1000

    def test_public_logo_no_auth(self, ctx):
        r = requests.get(f"{BASE_URL}/api/public/invoices/{ctx['share_token']}/logo", timeout=30)
        assert r.status_code == 200, r.text
        assert r.headers.get("content-type", "").startswith("image/")
        assert len(r.content) > 10

    def test_public_invalid_token_404(self, ctx):
        r = requests.get(f"{BASE_URL}/api/public/invoices/not-a-real-token-xyz", timeout=15)
        assert r.status_code == 404
        r2 = requests.get(f"{BASE_URL}/api/public/invoices/not-a-real-token-xyz/pdf", timeout=15)
        assert r2.status_code == 404

    def test_public_disabled_returns_404(self, ctx):
        # Disable share
        requests.put(f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/share",
                     headers=ctx["headers"],
                     json={"share_enabled": False, "share_expires_at": ""}, timeout=15)
        r = requests.get(f"{BASE_URL}/api/public/invoices/{ctx['share_token']}", timeout=15)
        assert r.status_code == 404
        r2 = requests.get(f"{BASE_URL}/api/public/invoices/{ctx['share_token']}/pdf", timeout=15)
        assert r2.status_code == 404
        # Re-enable for next tests
        requests.put(f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/share",
                     headers=ctx["headers"],
                     json={"share_enabled": True, "share_expires_at": ""}, timeout=15)

    def test_public_expired_returns_410(self, ctx):
        # Set expiry in the past
        requests.put(f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/share",
                     headers=ctx["headers"],
                     json={"share_enabled": True, "share_expires_at": "2000-01-01"}, timeout=15)
        r = requests.get(f"{BASE_URL}/api/public/invoices/{ctx['share_token']}", timeout=15)
        assert r.status_code == 410, r.text
        rpdf = requests.get(f"{BASE_URL}/api/public/invoices/{ctx['share_token']}/pdf", timeout=15)
        assert rpdf.status_code == 410
        # Reset to no expiry
        requests.put(f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/share",
                     headers=ctx["headers"],
                     json={"share_enabled": True, "share_expires_at": ""}, timeout=15)

    def test_public_future_expiry_ok(self, ctx):
        requests.put(f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/share",
                     headers=ctx["headers"],
                     json={"share_enabled": True, "share_expires_at": "2099-12-31"}, timeout=15)
        r = requests.get(f"{BASE_URL}/api/public/invoices/{ctx['share_token']}", timeout=15)
        assert r.status_code == 200
        # Reset
        requests.put(f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/share",
                     headers=ctx["headers"],
                     json={"share_enabled": True, "share_expires_at": ""}, timeout=15)


# ============================================================
# WhatsApp message now appends /i/<token> when share enabled
# ============================================================
class TestWhatsappSharesLink:
    def test_share_message_appends_link_when_enabled(self):
        tok, _, _ = _register_new_studio("WAShareLink")
        h, inv, _ = _make_invoice(tok)
        # Enable share
        r_share = requests.put(f"{BASE_URL}/api/invoices/{inv['id']}/share",
                               headers=h, json={"share_enabled": True, "share_expires_at": ""},
                               timeout=15)
        share_token = r_share.json()["share_token"]

        # kind=share
        r = requests.get(
            f"{BASE_URL}/api/invoices/{inv['id']}/whatsapp?kind=share",
            headers=_h(tok), timeout=15,
        )
        assert r.status_code == 200
        msg = r.json()["message"]
        assert f"/i/{share_token}" in msg, f"expected share link in message; got {msg!r}"

        # kind=reminder
        r2 = requests.get(
            f"{BASE_URL}/api/invoices/{inv['id']}/whatsapp?kind=reminder",
            headers=_h(tok), timeout=15,
        )
        assert r2.status_code == 200
        msg2 = r2.json()["message"]
        assert f"/i/{share_token}" in msg2

    def test_share_message_omits_link_when_disabled(self):
        tok, _, _ = _register_new_studio("WAShareOff")
        h, inv, _ = _make_invoice(tok)
        # share not enabled by default
        r = requests.get(
            f"{BASE_URL}/api/invoices/{inv['id']}/whatsapp?kind=share",
            headers=_h(tok), timeout=15,
        )
        assert r.status_code == 200
        msg = r.json()["message"]
        assert "/i/" not in msg, f"link should not be present when share disabled; got {msg!r}"

    def test_share_message_omits_link_after_toggle_off(self):
        tok, _, _ = _register_new_studio("WAShareToggle")
        h, inv, _ = _make_invoice(tok)
        # Enable, then disable
        requests.put(f"{BASE_URL}/api/invoices/{inv['id']}/share", headers=h,
                     json={"share_enabled": True, "share_expires_at": ""}, timeout=15)
        requests.put(f"{BASE_URL}/api/invoices/{inv['id']}/share", headers=h,
                     json={"share_enabled": False, "share_expires_at": ""}, timeout=15)
        r = requests.get(
            f"{BASE_URL}/api/invoices/{inv['id']}/whatsapp?kind=share",
            headers=_h(tok), timeout=15,
        )
        assert r.status_code == 200
        assert "/i/" not in r.json()["message"]
