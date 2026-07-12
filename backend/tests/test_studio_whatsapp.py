"""Iteration 2 backend tests: Studio profile CRUD + logo upload + WhatsApp deep-links + branded PDF."""
import io
import os
import uuid
import pytest
import requests

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "").rstrip("/")
assert BASE_URL, "REACT_APP_BACKEND_URL must be set"


# ---------- helpers ----------
def _register_new_studio(name_prefix: str = "IterStudio"):
    email = f"test_{uuid.uuid4().hex[:10]}@example.com"
    payload = {
        "studio_name": f"{name_prefix} {uuid.uuid4().hex[:6]}",
        "owner_name": "Iter Owner",
        "email": email,
        "password": "testpass123",
    }
    r = requests.post(f"{BASE_URL}/api/auth/register", json=payload, timeout=30)
    assert r.status_code == 200, r.text
    d = r.json()
    return d["token"], d["user"], email, payload


def _h(token):
    return {"Authorization": f"Bearer {token}"}


def _hj(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def _tiny_png_bytes() -> bytes:
    # 1x1 transparent PNG
    import base64
    return base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
    )


# ============================================================
# STUDIO PROFILE  GET / PUT
# ============================================================
class TestStudioProfile:
    def test_get_studio_empty_defaults(self):
        tok, user, _, _ = _register_new_studio()
        r = requests.get(f"{BASE_URL}/api/studio", headers=_h(tok), timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["id"] == user["studio_id"]
        assert d["name"] == user["studio_name"]
        for k in ("phone", "email", "address", "gstin", "website", "footer_note", "logo_path"):
            assert d.get(k, "") == "", f"expected empty {k}, got {d.get(k)!r}"

    def test_put_studio_updates_and_persists(self):
        tok, user, _, _ = _register_new_studio()
        new_name = f"Updated Studio {uuid.uuid4().hex[:4]}"
        payload = {
            "name": new_name,
            "phone": "9812345670",
            "email": "studio@example.com",
            "address": "12 MG Road\nBengaluru 560001",
            "gstin": "29ABCDE1234F1Z5",
            "website": "https://studio.example.com",
            "footer_note": "All payments to be made within 15 days.",
        }
        r = requests.put(f"{BASE_URL}/api/studio", headers=_hj(tok), json=payload, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        for k, v in payload.items():
            assert d[k] == v, f"{k}: expected {v!r}, got {d[k]!r}"

        # verify persistence via GET
        r2 = requests.get(f"{BASE_URL}/api/studio", headers=_h(tok), timeout=15)
        assert r2.status_code == 200
        d2 = r2.json()
        for k, v in payload.items():
            assert d2[k] == v

        # denormalized user.studio_name updated
        rme = requests.get(f"{BASE_URL}/api/auth/me", headers=_h(tok), timeout=15)
        assert rme.status_code == 200
        assert rme.json()["studio_name"] == new_name

    def test_studio_requires_auth(self):
        r = requests.get(f"{BASE_URL}/api/studio", timeout=15)
        assert r.status_code == 401
        r2 = requests.put(f"{BASE_URL}/api/studio", json={"name": "X"}, timeout=15)
        assert r2.status_code == 401


# ============================================================
# STUDIO LOGO upload / view / delete
# ============================================================
class TestStudioLogo:
    @pytest.fixture(scope="class")
    def ctx(self):
        tok, user, _, _ = _register_new_studio("LogoStudio")
        return {"token": tok, "studio_id": user["studio_id"]}

    def test_upload_png(self, ctx):
        files = {"file": ("logo.png", _tiny_png_bytes(), "image/png")}
        r = requests.post(f"{BASE_URL}/api/studio/logo",
                          headers=_h(ctx["token"]), files=files, timeout=60)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["logo_path"] and d["logo_path"] != ""
        assert d["logo_updated_at"]
        ctx["logo_path"] = d["logo_path"]

    def test_reject_non_image(self, ctx):
        files = {"file": ("notes.txt", b"hello world", "text/plain")}
        r = requests.post(f"{BASE_URL}/api/studio/logo",
                          headers=_h(ctx["token"]), files=files, timeout=30)
        assert r.status_code == 400, r.text

    def test_view_logo_with_bearer_header(self, ctx):
        r = requests.get(f"{BASE_URL}/api/studio/logo/view",
                         headers=_h(ctx["token"]), timeout=30)
        assert r.status_code == 200, r.text
        assert r.headers.get("content-type", "").startswith("image/")
        assert len(r.content) > 10

    def test_view_logo_with_query_auth(self, ctx):
        r = requests.get(f"{BASE_URL}/api/studio/logo/view?auth={ctx['token']}", timeout=30)
        assert r.status_code == 200, r.text
        assert r.headers.get("content-type", "").startswith("image/")

    def test_view_logo_no_token_401(self, ctx):
        r = requests.get(f"{BASE_URL}/api/studio/logo/view", timeout=15)
        assert r.status_code == 401

    def test_view_logo_invalid_token_401(self, ctx):
        r = requests.get(f"{BASE_URL}/api/studio/logo/view?auth=notatoken", timeout=15)
        assert r.status_code == 401

    def test_delete_logo(self, ctx):
        r = requests.delete(f"{BASE_URL}/api/studio/logo", headers=_h(ctx["token"]), timeout=15)
        assert r.status_code == 200
        assert r.json()["logo_path"] == ""
        # subsequent view returns 404 No logo
        r2 = requests.get(f"{BASE_URL}/api/studio/logo/view",
                          headers=_h(ctx["token"]), timeout=15)
        assert r2.status_code == 404


# ============================================================
# STUDIO TENANT ISOLATION
# ============================================================
class TestStudioIsolation:
    def test_studios_only_see_own(self):
        tok_a, ua, _, _ = _register_new_studio("StA")
        tok_b, ub, _, _ = _register_new_studio("StB")

        # Each GET /api/studio returns own studio only
        ra = requests.get(f"{BASE_URL}/api/studio", headers=_h(tok_a), timeout=15).json()
        rb = requests.get(f"{BASE_URL}/api/studio", headers=_h(tok_b), timeout=15).json()
        assert ra["id"] == ua["studio_id"]
        assert rb["id"] == ub["studio_id"]
        assert ra["id"] != rb["id"]

        # A uploads a logo; B's studio should still have no logo
        files = {"file": ("a.png", _tiny_png_bytes(), "image/png")}
        r = requests.post(f"{BASE_URL}/api/studio/logo",
                          headers=_h(tok_a), files=files, timeout=60)
        assert r.status_code == 200

        rb2 = requests.get(f"{BASE_URL}/api/studio", headers=_h(tok_b), timeout=15).json()
        assert rb2.get("logo_path", "") == ""

        # B cannot view A's logo via B's token (B has no logo -> 404)
        r_bv = requests.get(f"{BASE_URL}/api/studio/logo/view",
                            headers=_h(tok_b), timeout=15)
        assert r_bv.status_code == 404

        # A's PUT does not touch B
        upd = {"name": "A Studio Updated", "phone": "1", "email": "", "address": "",
               "gstin": "", "website": "", "footer_note": ""}
        requests.put(f"{BASE_URL}/api/studio", headers=_hj(tok_a), json=upd, timeout=15)
        rb3 = requests.get(f"{BASE_URL}/api/studio", headers=_h(tok_b), timeout=15).json()
        assert rb3["name"] == ub["studio_name"]


# ============================================================
# WHATSAPP MESSAGE ENDPOINT
# ============================================================
class TestWhatsapp:
    @pytest.fixture(scope="class")
    def ctx(self):
        tok, user, _, _ = _register_new_studio("WAStudio")
        h = _hj(tok)
        # Set studio name
        studio_name = f"WA Studio {uuid.uuid4().hex[:4]}"
        requests.put(f"{BASE_URL}/api/studio", headers=h, json={
            "name": studio_name, "phone": "", "email": "", "address": "",
            "gstin": "", "website": "", "footer_note": "",
        }, timeout=15)
        # customer with 10-digit phone (no country code)
        c = requests.post(f"{BASE_URL}/api/customers", headers=h,
                          json={"name": "TEST_WACust Priya", "phone": "9812345670"},
                          timeout=15).json()
        # invoice with services totalling 10000, no payments -> balance > 0
        inv = requests.post(f"{BASE_URL}/api/invoices", headers=h, json={
            "customer_id": c["id"],
            "main_event_name": "Karthik-Priya Wedding",
            "event_date": "2026-06-15",
            "sub_events": [],
            "services": [{"name": "Package", "quantity": 1, "unit_price": 10000}],
            "discount": 0, "tax_percent": 0,
        }, timeout=15).json()
        return {"token": tok, "headers": h, "studio_name": studio_name,
                "invoice_id": inv["id"], "invoice_number": inv["invoice_number"]}

    def test_whatsapp_share(self, ctx):
        r = requests.get(
            f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/whatsapp?kind=share",
            headers=_h(ctx["token"]), timeout=15,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["wa_url"].startswith("https://wa.me/")
        # 10-digit -> prefixed with 91
        assert d["phone"] == "919812345670"
        # message mentions studio, invoice number, and event
        assert ctx["studio_name"] in d["message"]
        assert ctx["invoice_number"] in d["message"]
        assert "Karthik-Priya Wedding" in d["message"]

    def test_whatsapp_reminder(self, ctx):
        r = requests.get(
            f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/whatsapp?kind=reminder",
            headers=_h(ctx["token"]), timeout=15,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        msg = d["message"].lower()
        assert ("reminder" in msg) or ("pending" in msg)
        # balance ₹10,000 mentioned
        assert "10,000" in d["message"] or "10000" in d["message"]
        assert "₹" in d["message"]

    def test_whatsapp_isolation_404_for_other_studio(self, ctx):
        tok_other, _, _, _ = _register_new_studio("WAOther")
        r = requests.get(
            f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/whatsapp?kind=share",
            headers=_h(tok_other), timeout=15,
        )
        assert r.status_code == 404

    def test_whatsapp_invalid_kind(self, ctx):
        r = requests.get(
            f"{BASE_URL}/api/invoices/{ctx['invoice_id']}/whatsapp?kind=bogus",
            headers=_h(ctx["token"]), timeout=15,
        )
        # FastAPI Query pattern -> 422 validation
        assert r.status_code in (400, 422)


# ============================================================
# BRANDED PDF grows after adding logo + branding
# ============================================================
class TestBrandedPDF:
    def test_pdf_size_grows_after_branding(self):
        tok, user, _, _ = _register_new_studio("PDFStudio")
        h = _hj(tok)
        # customer + invoice first
        c = requests.post(f"{BASE_URL}/api/customers", headers=h,
                          json={"name": "TEST_PDFCust", "phone": "9812345670"},
                          timeout=15).json()
        inv = requests.post(f"{BASE_URL}/api/invoices", headers=h, json={
            "customer_id": c["id"],
            "main_event_name": "Wedding",
            "event_date": "2026-06-15",
            "sub_events": [],
            "services": [{"name": "Package", "quantity": 1, "unit_price": 10000}],
            "discount": 0, "tax_percent": 0,
        }, timeout=15).json()

        # Pre-branding PDF
        r1 = requests.get(f"{BASE_URL}/api/invoices/{inv['id']}/pdf",
                          headers=_h(tok), timeout=30)
        assert r1.status_code == 200
        assert r1.headers.get("content-type", "").startswith("application/pdf")
        assert r1.content[:4] == b"%PDF"
        size_before = len(r1.content)

        # Add branding: profile fields + logo
        requests.put(f"{BASE_URL}/api/studio", headers=h, json={
            "name": "Branded Studio",
            "phone": "9812345670",
            "email": "hi@studio.com",
            "address": "12 MG Road, Bengaluru 560001",
            "gstin": "29ABCDE1234F1Z5",
            "website": "https://studio.example.com",
            "footer_note": "Thank you for choosing us. Payments due in 15 days.",
        }, timeout=15)
        files = {"file": ("logo.png", _tiny_png_bytes(), "image/png")}
        rup = requests.post(f"{BASE_URL}/api/studio/logo",
                            headers=_h(tok), files=files, timeout=60)
        assert rup.status_code == 200, rup.text

        # Post-branding PDF
        r2 = requests.get(f"{BASE_URL}/api/invoices/{inv['id']}/pdf",
                          headers=_h(tok), timeout=30)
        assert r2.status_code == 200
        assert r2.content[:4] == b"%PDF"
        size_after = len(r2.content)
        assert size_after > size_before, f"expected PDF to grow; before={size_before} after={size_after}"
