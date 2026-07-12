"""All API routes: auth, customers, photographers, services, invoices, payments, dashboard, pdf."""
import io
import uuid
from datetime import datetime, timezone, date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from bson import ObjectId

from auth import (
    hash_password,
    verify_password,
    create_access_token,
    CurrentUser,
)
from models import (
    RegisterRequest, LoginRequest, AuthResponse, UserOut,
    CustomerCreate, CustomerOut,
    PhotographerCreate, PhotographerOut,
    ServiceCreate, ServiceOut,
    InvoiceCreate, InvoiceOut, PaymentCreate,
    DashboardStats,
)

router = APIRouter(prefix="/api")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ============================================================
# AUTH
# ============================================================
@router.post("/auth/register", response_model=AuthResponse)
async def register(request: Request, body: RegisterRequest):
    db = request.app.state.db
    email = body.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")

    studio_doc = {
        "name": body.studio_name.strip(),
        "created_at": now_iso(),
    }
    studio_res = await db.studios.insert_one(studio_doc)
    studio_id = str(studio_res.inserted_id)

    user_doc = {
        "email": email,
        "name": body.owner_name.strip(),
        "password_hash": hash_password(body.password),
        "studio_id": studio_id,
        "studio_name": studio_doc["name"],
        "role": "owner",
        "created_at": now_iso(),
    }
    user_res = await db.users.insert_one(user_doc)
    user_id = str(user_res.inserted_id)

    # Seed default services for the new studio
    await _seed_default_services(db, studio_id)

    token = create_access_token(user_id, studio_id, email)
    return AuthResponse(
        token=token,
        user=UserOut(
            id=user_id, email=email, name=user_doc["name"],
            studio_id=studio_id, studio_name=studio_doc["name"], role="owner",
        ),
    )


@router.post("/auth/login", response_model=AuthResponse)
async def login(request: Request, body: LoginRequest):
    db = request.app.state.db
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user_id = str(user["_id"])
    token = create_access_token(user_id, user["studio_id"], email)
    return AuthResponse(
        token=token,
        user=UserOut(
            id=user_id, email=email, name=user["name"],
            studio_id=user["studio_id"], studio_name=user.get("studio_name", ""),
            role=user.get("role", "owner"),
        ),
    )


@router.get("/auth/me", response_model=UserOut)
async def me(current: CurrentUser):
    u = current["user"]
    return UserOut(
        id=u["id"], email=u["email"], name=u["name"],
        studio_id=u["studio_id"], studio_name=u.get("studio_name", ""),
        role=u.get("role", "owner"),
    )


# ============================================================
# CUSTOMERS
# ============================================================
def _customer_out(doc: dict) -> CustomerOut:
    return CustomerOut(
        id=str(doc["_id"]),
        name=doc["name"], phone=doc.get("phone", ""), email=doc.get("email", ""),
        address=doc.get("address", ""), notes=doc.get("notes", ""),
        created_at=doc.get("created_at", ""),
    )


@router.get("/customers", response_model=List[CustomerOut])
async def list_customers(request: Request, current: CurrentUser):
    db = request.app.state.db
    docs = await db.customers.find({"studio_id": current["studio_id"]}).sort("created_at", -1).to_list(1000)
    return [_customer_out(d) for d in docs]


@router.post("/customers", response_model=CustomerOut)
async def create_customer(request: Request, body: CustomerCreate, current: CurrentUser):
    db = request.app.state.db
    doc = {**body.model_dump(), "studio_id": current["studio_id"], "created_at": now_iso()}
    res = await db.customers.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _customer_out(doc)


@router.put("/customers/{cid}", response_model=CustomerOut)
async def update_customer(cid: str, request: Request, body: CustomerCreate, current: CurrentUser):
    db = request.app.state.db
    res = await db.customers.find_one_and_update(
        {"_id": ObjectId(cid), "studio_id": current["studio_id"]},
        {"$set": body.model_dump()},
        return_document=True,
    )
    if not res:
        raise HTTPException(status_code=404, detail="Customer not found")
    return _customer_out(res)


@router.delete("/customers/{cid}")
async def delete_customer(cid: str, request: Request, current: CurrentUser):
    db = request.app.state.db
    r = await db.customers.delete_one({"_id": ObjectId(cid), "studio_id": current["studio_id"]})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"ok": True}


# ============================================================
# PHOTOGRAPHERS (team)
# ============================================================
def _photog_out(doc: dict) -> PhotographerOut:
    return PhotographerOut(
        id=str(doc["_id"]),
        name=doc["name"], phone=doc.get("phone", ""), email=doc.get("email", ""),
        specialty=doc.get("specialty", ""), default_rate=doc.get("default_rate", 0.0),
        notes=doc.get("notes", ""), created_at=doc.get("created_at", ""),
    )


@router.get("/photographers", response_model=List[PhotographerOut])
async def list_photographers(request: Request, current: CurrentUser):
    db = request.app.state.db
    docs = await db.photographers.find({"studio_id": current["studio_id"]}).sort("name", 1).to_list(1000)
    return [_photog_out(d) for d in docs]


@router.post("/photographers", response_model=PhotographerOut)
async def create_photographer(request: Request, body: PhotographerCreate, current: CurrentUser):
    db = request.app.state.db
    doc = {**body.model_dump(), "studio_id": current["studio_id"], "created_at": now_iso()}
    res = await db.photographers.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _photog_out(doc)


@router.put("/photographers/{pid}", response_model=PhotographerOut)
async def update_photographer(pid: str, request: Request, body: PhotographerCreate, current: CurrentUser):
    db = request.app.state.db
    res = await db.photographers.find_one_and_update(
        {"_id": ObjectId(pid), "studio_id": current["studio_id"]},
        {"$set": body.model_dump()},
        return_document=True,
    )
    if not res:
        raise HTTPException(status_code=404, detail="Photographer not found")
    return _photog_out(res)


@router.delete("/photographers/{pid}")
async def delete_photographer(pid: str, request: Request, current: CurrentUser):
    db = request.app.state.db
    r = await db.photographers.delete_one({"_id": ObjectId(pid), "studio_id": current["studio_id"]})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Photographer not found")
    return {"ok": True}


# ============================================================
# SERVICES CATALOG
# ============================================================
DEFAULT_SERVICES = [
    {"name": "Candid Photography",     "category": "photography",    "default_price": 25000},
    {"name": "Traditional Photography","category": "photography",    "default_price": 15000},
    {"name": "Cinematography",         "category": "cinematography", "default_price": 35000},
    {"name": "Traditional Video",      "category": "cinematography", "default_price": 20000},
    {"name": "Drone Coverage",         "category": "drone",          "default_price": 10000},
    {"name": "Pre-Wedding Shoot",      "category": "photography",    "default_price": 18000},
    {"name": "Photo Album (Premium)",  "category": "album",          "default_price": 12000},
    {"name": "Same Day Edit",          "category": "post-production","default_price": 8000},
]


async def _seed_default_services(db, studio_id: str):
    docs = [{**s, "studio_id": studio_id, "created_at": now_iso(), "description": ""} for s in DEFAULT_SERVICES]
    if docs:
        await db.services.insert_many(docs)


def _service_out(doc: dict) -> ServiceOut:
    return ServiceOut(
        id=str(doc["_id"]),
        name=doc["name"], category=doc.get("category", ""),
        default_price=doc.get("default_price", 0.0),
        description=doc.get("description", ""),
        created_at=doc.get("created_at", ""),
    )


@router.get("/services", response_model=List[ServiceOut])
async def list_services(request: Request, current: CurrentUser):
    db = request.app.state.db
    docs = await db.services.find({"studio_id": current["studio_id"]}).sort("name", 1).to_list(1000)
    return [_service_out(d) for d in docs]


@router.post("/services", response_model=ServiceOut)
async def create_service(request: Request, body: ServiceCreate, current: CurrentUser):
    db = request.app.state.db
    doc = {**body.model_dump(), "studio_id": current["studio_id"], "created_at": now_iso()}
    res = await db.services.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _service_out(doc)


@router.put("/services/{sid}", response_model=ServiceOut)
async def update_service(sid: str, request: Request, body: ServiceCreate, current: CurrentUser):
    db = request.app.state.db
    res = await db.services.find_one_and_update(
        {"_id": ObjectId(sid), "studio_id": current["studio_id"]},
        {"$set": body.model_dump()},
        return_document=True,
    )
    if not res:
        raise HTTPException(status_code=404, detail="Service not found")
    return _service_out(res)


@router.delete("/services/{sid}")
async def delete_service(sid: str, request: Request, current: CurrentUser):
    db = request.app.state.db
    r = await db.services.delete_one({"_id": ObjectId(sid), "studio_id": current["studio_id"]})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Service not found")
    return {"ok": True}


# ============================================================
# INVOICES (EVENTS)
# ============================================================
def _compute_totals(doc: dict) -> dict:
    services = doc.get("services", []) or []
    subtotal = sum(round((s.get("quantity", 1) or 0) * (s.get("unit_price", 0) or 0), 2) for s in services)
    discount = float(doc.get("discount", 0) or 0)
    tax_percent = float(doc.get("tax_percent", 0) or 0)
    taxable = max(subtotal - discount, 0)
    tax_amount = round(taxable * tax_percent / 100.0, 2)
    total = round(taxable + tax_amount, 2)
    payments = doc.get("payments", []) or []
    paid = round(sum(float(p.get("amount", 0) or 0) for p in payments), 2)
    balance = round(total - paid, 2)
    if paid <= 0:
        status = "Pending"
    elif paid >= total:
        status = "Paid"
    else:
        status = "Partial"
    return {
        "subtotal": round(subtotal, 2),
        "tax_amount": tax_amount,
        "total": total,
        "paid": paid,
        "balance": balance,
        "status": status,
    }


async def _invoice_out(db, doc: dict) -> InvoiceOut:
    cust = await db.customers.find_one({"_id": ObjectId(doc["customer_id"])})
    customer_name = cust["name"] if cust else "(deleted)"
    totals = _compute_totals(doc)
    return InvoiceOut(
        id=str(doc["_id"]),
        invoice_number=doc["invoice_number"],
        customer_id=doc["customer_id"],
        customer_name=customer_name,
        main_event_name=doc["main_event_name"],
        event_date=doc.get("event_date", ""),
        description=doc.get("description", ""),
        sub_events=doc.get("sub_events", []),
        services=doc.get("services", []),
        discount=doc.get("discount", 0.0),
        tax_percent=doc.get("tax_percent", 0.0),
        notes=doc.get("notes", ""),
        payments=doc.get("payments", []),
        created_at=doc.get("created_at", ""),
        updated_at=doc.get("updated_at", ""),
        **totals,
    )


async def _next_invoice_number(db, studio_id: str) -> str:
    year = datetime.now(timezone.utc).year
    count = await db.invoices.count_documents({"studio_id": studio_id})
    return f"INV-{year}-{count + 1:04d}"


@router.get("/invoices", response_model=List[InvoiceOut])
async def list_invoices(request: Request, current: CurrentUser):
    db = request.app.state.db
    docs = await db.invoices.find({"studio_id": current["studio_id"]}).sort("created_at", -1).to_list(1000)
    return [await _invoice_out(db, d) for d in docs]


@router.get("/invoices/{iid}", response_model=InvoiceOut)
async def get_invoice(iid: str, request: Request, current: CurrentUser):
    db = request.app.state.db
    doc = await db.invoices.find_one({"_id": ObjectId(iid), "studio_id": current["studio_id"]})
    if not doc:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return await _invoice_out(db, doc)


@router.post("/invoices", response_model=InvoiceOut)
async def create_invoice(request: Request, body: InvoiceCreate, current: CurrentUser):
    db = request.app.state.db
    # verify customer belongs to this studio
    cust = await db.customers.find_one({"_id": ObjectId(body.customer_id), "studio_id": current["studio_id"]})
    if not cust:
        raise HTTPException(status_code=400, detail="Customer not found for this studio")
    doc = {
        **body.model_dump(),
        "studio_id": current["studio_id"],
        "invoice_number": await _next_invoice_number(db, current["studio_id"]),
        "payments": [],
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    res = await db.invoices.insert_one(doc)
    doc["_id"] = res.inserted_id
    return await _invoice_out(db, doc)


@router.put("/invoices/{iid}", response_model=InvoiceOut)
async def update_invoice(iid: str, request: Request, body: InvoiceCreate, current: CurrentUser):
    db = request.app.state.db
    update = {**body.model_dump(), "updated_at": now_iso()}
    res = await db.invoices.find_one_and_update(
        {"_id": ObjectId(iid), "studio_id": current["studio_id"]},
        {"$set": update},
        return_document=True,
    )
    if not res:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return await _invoice_out(db, res)


@router.delete("/invoices/{iid}")
async def delete_invoice(iid: str, request: Request, current: CurrentUser):
    db = request.app.state.db
    r = await db.invoices.delete_one({"_id": ObjectId(iid), "studio_id": current["studio_id"]})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return {"ok": True}


# ---------- Payments ----------
@router.post("/invoices/{iid}/payments", response_model=InvoiceOut)
async def add_payment(iid: str, request: Request, body: PaymentCreate, current: CurrentUser):
    db = request.app.state.db
    doc = await db.invoices.find_one({"_id": ObjectId(iid), "studio_id": current["studio_id"]})
    if not doc:
        raise HTTPException(status_code=404, detail="Invoice not found")
    payment = {
        "id": str(uuid.uuid4()),
        "amount": float(body.amount),
        "date": body.date,
        "mode": body.mode,
        "reference": body.reference or "",
        "notes": body.notes or "",
    }
    await db.invoices.update_one(
        {"_id": ObjectId(iid)},
        {"$push": {"payments": payment}, "$set": {"updated_at": now_iso()}},
    )
    doc = await db.invoices.find_one({"_id": ObjectId(iid)})
    return await _invoice_out(db, doc)


@router.delete("/invoices/{iid}/payments/{pid}", response_model=InvoiceOut)
async def delete_payment(iid: str, pid: str, request: Request, current: CurrentUser):
    db = request.app.state.db
    doc = await db.invoices.find_one({"_id": ObjectId(iid), "studio_id": current["studio_id"]})
    if not doc:
        raise HTTPException(status_code=404, detail="Invoice not found")
    await db.invoices.update_one(
        {"_id": ObjectId(iid)},
        {"$pull": {"payments": {"id": pid}}, "$set": {"updated_at": now_iso()}},
    )
    doc = await db.invoices.find_one({"_id": ObjectId(iid)})
    return await _invoice_out(db, doc)


# ============================================================
# DASHBOARD
# ============================================================
@router.get("/dashboard/stats", response_model=DashboardStats)
async def dashboard_stats(request: Request, current: CurrentUser):
    db = request.app.state.db
    sid = current["studio_id"]
    invoices = await db.invoices.find({"studio_id": sid}).to_list(2000)

    total_revenue = 0.0
    total_outstanding = 0.0
    for inv in invoices:
        t = _compute_totals(inv)
        total_revenue += t["paid"]
        total_outstanding += max(t["balance"], 0)

    total_customers = await db.customers.count_documents({"studio_id": sid})

    # Upcoming events: sub_events with date >= today, sorted by date asc, top 6
    today = date.today().isoformat()
    upcoming = []
    for inv in invoices:
        cust = await db.customers.find_one({"_id": ObjectId(inv["customer_id"])}) if inv.get("customer_id") else None
        cust_name = cust["name"] if cust else "-"
        for se in inv.get("sub_events", []) or []:
            if se.get("date") and se["date"] >= today:
                upcoming.append({
                    "invoice_id": str(inv["_id"]),
                    "invoice_number": inv.get("invoice_number", ""),
                    "customer_name": cust_name,
                    "main_event": inv.get("main_event_name", ""),
                    "sub_event": se.get("name", ""),
                    "date": se.get("date", ""),
                    "venue": se.get("venue", ""),
                })
    upcoming.sort(key=lambda x: x["date"])
    upcoming = upcoming[:6]

    # Recent invoices (top 6)
    recent = []
    for inv in sorted(invoices, key=lambda d: d.get("created_at", ""), reverse=True)[:6]:
        cust = await db.customers.find_one({"_id": ObjectId(inv["customer_id"])}) if inv.get("customer_id") else None
        t = _compute_totals(inv)
        recent.append({
            "id": str(inv["_id"]),
            "invoice_number": inv.get("invoice_number", ""),
            "customer_name": cust["name"] if cust else "-",
            "main_event": inv.get("main_event_name", ""),
            "total": t["total"], "paid": t["paid"], "balance": t["balance"], "status": t["status"],
            "created_at": inv.get("created_at", ""),
        })

    # Monthly revenue (last 6 months by payment date)
    from collections import defaultdict
    from datetime import datetime as _dt
    buckets = defaultdict(float)
    now = _dt.now(timezone.utc)
    months = []
    for i in range(5, -1, -1):
        y = now.year
        m = now.month - i
        while m <= 0:
            m += 12
            y -= 1
        months.append(f"{y}-{m:02d}")
    for inv in invoices:
        for p in inv.get("payments", []) or []:
            d = (p.get("date") or "")[:7]
            if d in months:
                buckets[d] += float(p.get("amount", 0) or 0)
    monthly_revenue = [{"month": m, "revenue": round(buckets[m], 2)} for m in months]

    return DashboardStats(
        total_revenue=round(total_revenue, 2),
        total_outstanding=round(total_outstanding, 2),
        total_invoices=len(invoices),
        total_customers=total_customers,
        upcoming_events=upcoming,
        recent_invoices=recent,
        monthly_revenue=monthly_revenue,
    )


# ============================================================
# PDF INVOICE
# ============================================================
@router.get("/invoices/{iid}/pdf")
async def invoice_pdf(iid: str, request: Request, current: CurrentUser):
    db = request.app.state.db
    doc = await db.invoices.find_one({"_id": ObjectId(iid), "studio_id": current["studio_id"]})
    if not doc:
        raise HTTPException(status_code=404, detail="Invoice not found")
    cust = await db.customers.find_one({"_id": ObjectId(doc["customer_id"])}) if doc.get("customer_id") else None
    studio = await db.studios.find_one({"_id": ObjectId(current["studio_id"])})
    photographers = await db.photographers.find({"studio_id": current["studio_id"]}).to_list(1000)
    photog_map = {str(p["_id"]): p["name"] for p in photographers}

    pdf_bytes = _render_invoice_pdf(doc, cust, studio, photog_map)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{doc["invoice_number"]}.pdf"'},
    )


def _render_invoice_pdf(inv: dict, cust: Optional[dict], studio: Optional[dict], photog_map: dict) -> bytes:
    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import (
        SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, HRFlowable
    )

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
                            topMargin=18 * mm, bottomMargin=18 * mm)
    styles = getSampleStyleSheet()
    story = []

    TERRA = colors.HexColor("#D94833")
    DARK = colors.HexColor("#0A0A0A")
    MUTED = colors.HexColor("#52525B")

    h_style = ParagraphStyle("h", parent=styles["Heading1"], fontName="Helvetica-Bold",
                             fontSize=22, textColor=DARK, leading=26)
    sub_style = ParagraphStyle("sub", parent=styles["Normal"], fontName="Helvetica",
                               fontSize=9, textColor=MUTED, leading=12)
    label_style = ParagraphStyle("label", parent=styles["Normal"], fontName="Helvetica-Bold",
                                 fontSize=8, textColor=MUTED, leading=10)
    body_style = ParagraphStyle("body", parent=styles["Normal"], fontName="Helvetica",
                                fontSize=10, textColor=DARK, leading=14)

    studio_name = (studio or {}).get("name", "Photography Studio")
    header_data = [[
        Paragraph(f"<b>{studio_name}</b>", h_style),
        Paragraph(f"<b>INVOICE</b><br/><font size=8 color='#52525B'>{inv['invoice_number']}</font>", h_style),
    ]]
    ht = Table(header_data, colWidths=[100 * mm, 74 * mm])
    ht.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("ALIGN", (1, 0), (1, 0), "RIGHT")]))
    story.append(ht)
    story.append(Spacer(1, 4))
    story.append(HRFlowable(width="100%", thickness=1, color=TERRA))
    story.append(Spacer(1, 10))

    # Customer & event block
    cust_name = (cust or {}).get("name", "-")
    cust_phone = (cust or {}).get("phone", "")
    cust_email = (cust or {}).get("email", "")
    cust_addr = (cust or {}).get("address", "")

    left = [
        Paragraph("BILL TO", label_style),
        Paragraph(f"<b>{cust_name}</b>", body_style),
        Paragraph(cust_phone, body_style),
        Paragraph(cust_email, body_style),
        Paragraph(cust_addr, body_style),
    ]
    right = [
        Paragraph("EVENT", label_style),
        Paragraph(f"<b>{inv['main_event_name']}</b>", body_style),
        Paragraph(_fmt_date(inv.get("event_date", "")), body_style),
        Paragraph(inv.get("description", "") or "", body_style),
    ]
    info = Table([[left, right]], colWidths=[87 * mm, 87 * mm])
    info.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
    story.append(info)
    story.append(Spacer(1, 14))

    # Sub-events
    sub_events = inv.get("sub_events", []) or []
    if sub_events:
        story.append(Paragraph("SUB-EVENTS", label_style))
        story.append(Spacer(1, 4))
        rows = [["Event", "Date & Time", "Venue", "Photographers"]]
        for se in sub_events:
            names = ", ".join(photog_map.get(pid, "-") for pid in (se.get("assigned_photographer_ids") or []))
            dt = _fmt_date(se.get("date", ""))
            if se.get("start_time"): dt += f"  {se['start_time']}"
            rows.append([se.get("name", ""), dt, se.get("venue", ""), names or "-"])
        t = Table(rows, colWidths=[35 * mm, 40 * mm, 45 * mm, 54 * mm])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F4F4F5")),
            ("TEXTCOLOR", (0, 0), (-1, 0), MUTED),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E4E4E7")),
            ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#E4E4E7")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t)
        story.append(Spacer(1, 12))

    # Services
    story.append(Paragraph("SERVICES", label_style))
    story.append(Spacer(1, 4))
    rows = [["Service", "Description", "Qty", "Rate (₹)", "Amount (₹)"]]
    subtotal = 0.0
    for s in inv.get("services", []) or []:
        qty = float(s.get("quantity", 1) or 1)
        rate = float(s.get("unit_price", 0) or 0)
        amount = round(qty * rate, 2)
        subtotal += amount
        rows.append([
            s.get("name", ""),
            s.get("description", "") or "",
            f"{qty:g}",
            f"{rate:,.2f}",
            f"{amount:,.2f}",
        ])
    st = Table(rows, colWidths=[45 * mm, 55 * mm, 15 * mm, 27 * mm, 32 * mm])
    st.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F4F4F5")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E4E4E7")),
        ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#E4E4E7")),
        ("ALIGN", (2, 1), (-1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(st)
    story.append(Spacer(1, 10))

    # Totals
    t = _compute_totals(inv)
    totals_rows = [
        ["Subtotal", f"₹ {t['subtotal']:,.2f}"],
        ["Discount", f"- ₹ {float(inv.get('discount', 0) or 0):,.2f}"],
        [f"Tax ({inv.get('tax_percent', 0)}%)", f"₹ {t['tax_amount']:,.2f}"],
        ["Total", f"₹ {t['total']:,.2f}"],
        ["Paid", f"₹ {t['paid']:,.2f}"],
        ["Balance Due", f"₹ {t['balance']:,.2f}"],
    ]
    totals = Table(totals_rows, colWidths=[40 * mm, 40 * mm], hAlign="RIGHT")
    totals.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("TEXTCOLOR", (0, -1), (-1, -1), TERRA),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("FONTNAME", (0, 3), (-1, 3), "Helvetica-Bold"),
        ("LINEABOVE", (0, 3), (-1, 3), 0.5, colors.HexColor("#E4E4E7")),
        ("LINEABOVE", (0, -1), (-1, -1), 0.5, colors.HexColor("#E4E4E7")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(totals)
    story.append(Spacer(1, 14))

    # Payments
    payments = inv.get("payments", []) or []
    if payments:
        story.append(Paragraph("PAYMENT HISTORY", label_style))
        story.append(Spacer(1, 4))
        pr = [["Date", "Mode", "Reference", "Amount (₹)"]]
        for p in payments:
            pr.append([_fmt_date(p.get("date", "")), p.get("mode", ""), p.get("reference", "") or "-",
                       f"{float(p.get('amount', 0)):,.2f}"])
        pt = Table(pr, colWidths=[30 * mm, 30 * mm, 74 * mm, 40 * mm])
        pt.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F4F4F5")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E4E4E7")),
            ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#E4E4E7")),
            ("ALIGN", (3, 1), (3, -1), "RIGHT"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(pt)
        story.append(Spacer(1, 12))

    if inv.get("notes"):
        story.append(Paragraph("NOTES", label_style))
        story.append(Spacer(1, 3))
        story.append(Paragraph(inv["notes"], body_style))
        story.append(Spacer(1, 10))

    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#E4E4E7")))
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        f"Thank you for choosing {studio_name}. Generated on {_fmt_date(datetime.now(timezone.utc).isoformat())}.",
        sub_style,
    ))

    doc.build(story)
    return buf.getvalue()


def _fmt_date(iso: str) -> str:
    """Return DD/MM/YYYY. Accepts YYYY-MM-DD or full ISO."""
    if not iso:
        return ""
    try:
        s = iso[:10]
        y, m, d = s.split("-")
        return f"{d}/{m}/{y}"
    except Exception:
        return iso
