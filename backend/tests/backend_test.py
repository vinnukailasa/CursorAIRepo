"""Backend API tests for Photographer Invoice Manager (multi-tenant SaaS)."""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL") or "https://invoice-snap-25.preview.emergentagent.com"
BASE_URL = BASE_URL.rstrip("/")

DEMO_EMAIL = "demo@studio.com"
DEMO_PASSWORD = "demo1234"


# ---------- helpers ----------
def _register_new_studio(name_prefix: str = "TESTStudio"):
    """Create a fresh studio+owner and return (token, user, email)."""
    email = f"test_{uuid.uuid4().hex[:10]}@example.com"
    payload = {
        "studio_name": f"{name_prefix} {uuid.uuid4().hex[:6]}",
        "owner_name": "Test Owner",
        "email": email,
        "password": "testpass123",
    }
    r = requests.post(f"{BASE_URL}/api/auth/register", json=payload, timeout=30)
    assert r.status_code == 200, f"Register failed: {r.status_code} {r.text}"
    data = r.json()
    return data["token"], data["user"], email, payload


def _auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# ============================================================
# HEALTH
# ============================================================
class TestHealth:
    def test_root(self):
        r = requests.get(f"{BASE_URL}/api", timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d.get("status") == "ok"


# ============================================================
# AUTH
# ============================================================
class TestAuth:
    def test_register_creates_studio_and_user(self):
        token, user, email, _ = _register_new_studio()
        assert token and isinstance(token, str)
        assert user["email"] == email
        assert user["role"] == "owner"
        assert user["studio_id"]
        assert user["studio_name"].startswith("TESTStudio")

    def test_register_duplicate_email_returns_400(self):
        token, user, email, payload = _register_new_studio()
        # Re-register with same email
        r = requests.post(f"{BASE_URL}/api/auth/register", json=payload, timeout=15)
        assert r.status_code == 400

    def test_login_demo_success(self):
        r = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD},
            timeout=15,
        )
        assert r.status_code == 200
        d = r.json()
        assert "token" in d and len(d["token"]) > 10
        assert d["user"]["email"] == DEMO_EMAIL

    def test_login_wrong_password_returns_401(self):
        r = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": DEMO_EMAIL, "password": "wrong-password"},
            timeout=15,
        )
        assert r.status_code == 401

    def test_me_requires_token(self):
        r = requests.get(f"{BASE_URL}/api/auth/me", timeout=15)
        assert r.status_code == 401

    def test_me_returns_current_user(self):
        token, user, email, _ = _register_new_studio()
        r = requests.get(f"{BASE_URL}/api/auth/me", headers=_auth_headers(token), timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["email"] == email
        assert d["studio_id"] == user["studio_id"]


# ============================================================
# DEFAULT SERVICES SEEDED ON REGISTRATION
# ============================================================
class TestServicesSeed:
    def test_new_studio_has_default_services(self):
        token, _, _, _ = _register_new_studio()
        r = requests.get(f"{BASE_URL}/api/services", headers=_auth_headers(token), timeout=15)
        assert r.status_code == 200
        services = r.json()
        assert len(services) >= 8
        names = {s["name"] for s in services}
        assert "Candid Photography" in names
        assert "Cinematography" in names


# ============================================================
# CUSTOMERS CRUD
# ============================================================
class TestCustomerCRUD:
    @pytest.fixture(scope="class")
    def studio(self):
        token, user, email, _ = _register_new_studio()
        return {"token": token, "user": user}

    def test_create_customer(self, studio):
        h = _auth_headers(studio["token"])
        r = requests.post(
            f"{BASE_URL}/api/customers",
            headers=h,
            json={"name": "TEST_Priya", "phone": "+911234567890", "email": "priya@example.com"},
            timeout=15,
        )
        assert r.status_code == 200
        d = r.json()
        assert d["name"] == "TEST_Priya"
        assert d["phone"] == "+911234567890"
        assert "id" in d
        studio["customer_id"] = d["id"]

    def test_list_customers_includes_created(self, studio):
        r = requests.get(f"{BASE_URL}/api/customers", headers=_auth_headers(studio["token"]), timeout=15)
        assert r.status_code == 200
        arr = r.json()
        ids = [c["id"] for c in arr]
        assert studio["customer_id"] in ids

    def test_update_customer(self, studio):
        h = _auth_headers(studio["token"])
        cid = studio["customer_id"]
        r = requests.put(
            f"{BASE_URL}/api/customers/{cid}",
            headers=h,
            json={"name": "TEST_Priya Updated", "phone": "+919999999999", "email": "priya@example.com"},
            timeout=15,
        )
        assert r.status_code == 200
        assert r.json()["name"] == "TEST_Priya Updated"

    def test_delete_customer(self, studio):
        h = _auth_headers(studio["token"])
        cid = studio["customer_id"]
        r = requests.delete(f"{BASE_URL}/api/customers/{cid}", headers=h, timeout=15)
        assert r.status_code == 200


# ============================================================
# PHOTOGRAPHERS CRUD
# ============================================================
class TestPhotographerCRUD:
    @pytest.fixture(scope="class")
    def studio(self):
        token, user, email, _ = _register_new_studio()
        return {"token": token}

    def test_create_photog(self, studio):
        h = _auth_headers(studio["token"])
        r = requests.post(
            f"{BASE_URL}/api/photographers",
            headers=h,
            json={"name": "TEST_Ravi", "specialty": "candid", "default_rate": 5000},
            timeout=15,
        )
        assert r.status_code == 200
        d = r.json()
        studio["pid"] = d["id"]
        assert d["name"] == "TEST_Ravi"
        assert d["default_rate"] == 5000

    def test_list_and_update(self, studio):
        h = _auth_headers(studio["token"])
        r = requests.get(f"{BASE_URL}/api/photographers", headers=h, timeout=15)
        assert r.status_code == 200
        assert any(p["id"] == studio["pid"] for p in r.json())
        r2 = requests.put(
            f"{BASE_URL}/api/photographers/{studio['pid']}",
            headers=h,
            json={"name": "TEST_Ravi Updated", "specialty": "cinematography", "default_rate": 6000},
            timeout=15,
        )
        assert r2.status_code == 200
        assert r2.json()["name"] == "TEST_Ravi Updated"

    def test_delete(self, studio):
        h = _auth_headers(studio["token"])
        r = requests.delete(f"{BASE_URL}/api/photographers/{studio['pid']}", headers=h, timeout=15)
        assert r.status_code == 200


# ============================================================
# TENANT ISOLATION
# ============================================================
class TestTenantIsolation:
    def test_studio_a_cannot_access_studio_b_data(self):
        # Studio A
        tok_a, _, _, _ = _register_new_studio("StudioA")
        # Create a customer in A
        ra = requests.post(
            f"{BASE_URL}/api/customers",
            headers=_auth_headers(tok_a),
            json={"name": "TEST_Iso_A_Cust"},
            timeout=15,
        )
        assert ra.status_code == 200
        cust_a_id = ra.json()["id"]

        # Studio B
        tok_b, _, _, _ = _register_new_studio("StudioB")

        # B lists customers -> should not include A's
        rb_list = requests.get(f"{BASE_URL}/api/customers", headers=_auth_headers(tok_b), timeout=15)
        assert rb_list.status_code == 200
        assert cust_a_id not in [c["id"] for c in rb_list.json()]

        # B tries to update A's customer -> 404
        rb_upd = requests.put(
            f"{BASE_URL}/api/customers/{cust_a_id}",
            headers=_auth_headers(tok_b),
            json={"name": "hacked"},
            timeout=15,
        )
        assert rb_upd.status_code == 404

        # B tries to delete A's customer -> 404
        rb_del = requests.delete(f"{BASE_URL}/api/customers/{cust_a_id}", headers=_auth_headers(tok_b), timeout=15)
        assert rb_del.status_code == 404

        # A can still get the customer (list contains it)
        ra_list = requests.get(f"{BASE_URL}/api/customers", headers=_auth_headers(tok_a), timeout=15)
        assert cust_a_id in [c["id"] for c in ra_list.json()]


# ============================================================
# INVOICE END-TO-END: create, totals, payments, status, PDF, isolation
# ============================================================
class TestInvoiceFlow:
    @pytest.fixture(scope="class")
    def setup_ctx(self):
        tok, user, email, _ = _register_new_studio("InvFlow")
        h = _auth_headers(tok)
        # customer
        c = requests.post(f"{BASE_URL}/api/customers", headers=h,
                          json={"name": "TEST_InvCust", "phone": "9999999999"}, timeout=15).json()
        # photographer
        p = requests.post(f"{BASE_URL}/api/photographers", headers=h,
                          json={"name": "TEST_InvPhotog", "specialty": "candid"}, timeout=15).json()
        return {"token": tok, "headers": h, "customer_id": c["id"], "photog_id": p["id"]}

    def test_create_invoice_with_subevents_and_totals(self, setup_ctx):
        body = {
            "customer_id": setup_ctx["customer_id"],
            "main_event_name": "TEST_Wedding of Priya & Karthik",
            "event_date": "2026-06-15",
            "description": "Full wedding coverage",
            "sub_events": [
                {"name": "Haldi", "date": "2026-06-13", "start_time": "10:00", "venue": "Home",
                 "assigned_photographer_ids": [setup_ctx["photog_id"]]},
                {"name": "Sangeet", "date": "2026-06-14", "venue": "Hotel Grand",
                 "assigned_photographer_ids": []},
                {"name": "Reception", "date": "2026-06-15", "venue": "Palace Hall",
                 "assigned_photographer_ids": [setup_ctx["photog_id"]]},
            ],
            "services": [
                {"name": "Candid Photography", "quantity": 1, "unit_price": 25000},
                {"name": "Cinematography", "quantity": 1, "unit_price": 35000},
                {"name": "Custom Extra", "quantity": 2, "unit_price": 2500},
            ],
            "discount": 500,
            "tax_percent": 5,
            "notes": "Test invoice",
        }
        r = requests.post(f"{BASE_URL}/api/invoices", headers=setup_ctx["headers"], json=body, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()

        # subtotal 25000+35000+5000 = 65000
        assert d["subtotal"] == 65000
        # (65000-500) * 5% = 3225
        assert d["tax_amount"] == 3225
        # total = 64500 + 3225 = 67725
        assert d["total"] == 67725
        assert d["paid"] == 0
        assert d["balance"] == 67725
        assert d["status"] == "Pending"
        # invoice number format
        assert d["invoice_number"].startswith("INV-")
        parts = d["invoice_number"].split("-")
        assert len(parts) == 3 and len(parts[2]) == 4
        assert d["customer_name"] == "TEST_InvCust"
        assert len(d["sub_events"]) == 3
        setup_ctx["invoice_id"] = d["id"]

    def test_get_invoice_after_create(self, setup_ctx):
        iid = setup_ctx["invoice_id"]
        r = requests.get(f"{BASE_URL}/api/invoices/{iid}", headers=setup_ctx["headers"], timeout=15)
        assert r.status_code == 200
        assert r.json()["id"] == iid

    def test_update_invoice_recalculates(self, setup_ctx):
        iid = setup_ctx["invoice_id"]
        body = {
            "customer_id": setup_ctx["customer_id"],
            "main_event_name": "TEST_Wedding of Priya & Karthik",
            "event_date": "2026-06-15",
            "sub_events": [],
            "services": [
                {"name": "Photo Package", "quantity": 1, "unit_price": 10000},
            ],
            "discount": 0,
            "tax_percent": 10,
        }
        r = requests.put(f"{BASE_URL}/api/invoices/{iid}", headers=setup_ctx["headers"], json=body, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["subtotal"] == 10000
        assert d["tax_amount"] == 1000
        assert d["total"] == 11000
        assert d["status"] == "Pending"

    def test_add_partial_payment_status_partial(self, setup_ctx):
        iid = setup_ctx["invoice_id"]
        r = requests.post(
            f"{BASE_URL}/api/invoices/{iid}/payments",
            headers=setup_ctx["headers"],
            json={"amount": 4000, "date": "2026-01-10", "mode": "UPI", "reference": "TXN1"},
            timeout=15,
        )
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["paid"] == 4000
        assert d["balance"] == 7000
        assert d["status"] == "Partial"
        assert len(d["payments"]) == 1
        assert d["payments"][0].get("id")
        setup_ctx["first_pid"] = d["payments"][0]["id"]

    def test_add_final_payment_status_paid(self, setup_ctx):
        iid = setup_ctx["invoice_id"]
        r = requests.post(
            f"{BASE_URL}/api/invoices/{iid}/payments",
            headers=setup_ctx["headers"],
            json={"amount": 7000, "date": "2026-01-15", "mode": "Cash"},
            timeout=15,
        )
        assert r.status_code == 200
        d = r.json()
        assert d["paid"] == 11000
        assert d["balance"] == 0
        assert d["status"] == "Paid"

    def test_delete_payment_reverses(self, setup_ctx):
        iid = setup_ctx["invoice_id"]
        pid = setup_ctx["first_pid"]
        r = requests.delete(
            f"{BASE_URL}/api/invoices/{iid}/payments/{pid}",
            headers=setup_ctx["headers"], timeout=15,
        )
        assert r.status_code == 200
        d = r.json()
        # After removing first (4000), paid should be 7000
        assert d["paid"] == 7000
        assert d["balance"] == 4000
        assert d["status"] == "Partial"

    def test_pdf_returns_application_pdf(self, setup_ctx):
        iid = setup_ctx["invoice_id"]
        r = requests.get(f"{BASE_URL}/api/invoices/{iid}/pdf", headers=setup_ctx["headers"], timeout=30)
        assert r.status_code == 200
        assert r.headers.get("content-type", "").startswith("application/pdf")
        assert len(r.content) > 1000
        assert r.content[:4] == b"%PDF"

    def test_invoice_isolation(self, setup_ctx):
        # Another studio should not see this invoice
        tok_b, _, _, _ = _register_new_studio("InvFlowIsoB")
        r = requests.get(
            f"{BASE_URL}/api/invoices/{setup_ctx['invoice_id']}",
            headers=_auth_headers(tok_b), timeout=15,
        )
        assert r.status_code == 404
        rlist = requests.get(f"{BASE_URL}/api/invoices", headers=_auth_headers(tok_b), timeout=15)
        assert rlist.status_code == 200
        assert setup_ctx["invoice_id"] not in [i["id"] for i in rlist.json()]


# ============================================================
# DASHBOARD STATS
# ============================================================
class TestDashboard:
    def test_dashboard_shape(self):
        # Use demo studio (may or may not have data)
        r = requests.post(f"{BASE_URL}/api/auth/login",
                          json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}, timeout=15)
        assert r.status_code == 200
        token = r.json()["token"]
        r2 = requests.get(f"{BASE_URL}/api/dashboard/stats", headers=_auth_headers(token), timeout=15)
        assert r2.status_code == 200
        d = r2.json()
        for k in ("total_revenue", "total_outstanding", "total_invoices",
                  "total_customers", "upcoming_events", "recent_invoices", "monthly_revenue"):
            assert k in d
        assert isinstance(d["monthly_revenue"], list)
        assert len(d["monthly_revenue"]) == 6
        for m in d["monthly_revenue"]:
            assert "month" in m and "revenue" in m
