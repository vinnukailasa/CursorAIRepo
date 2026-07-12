"""Pydantic models for the Photographer Invoice Manager."""
from datetime import datetime
from typing import List, Optional, Literal
from pydantic import BaseModel, EmailStr, Field, ConfigDict


# ---------- Auth ----------
class RegisterRequest(BaseModel):
    studio_name: str
    owner_name: str
    email: EmailStr
    password: str = Field(min_length=6)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: EmailStr
    name: str
    studio_id: str
    studio_name: str
    role: str = "owner"


class AuthResponse(BaseModel):
    token: str
    user: UserOut


# ---------- Customer ----------
class CustomerBase(BaseModel):
    name: str
    phone: Optional[str] = ""
    email: Optional[str] = ""
    address: Optional[str] = ""
    notes: Optional[str] = ""


class CustomerCreate(CustomerBase):
    pass


class CustomerOut(CustomerBase):
    id: str
    created_at: str


# ---------- Photographer (Team Member) ----------
class PhotographerBase(BaseModel):
    name: str
    phone: Optional[str] = ""
    email: Optional[str] = ""
    specialty: Optional[str] = ""  # candid, traditional, drone, cinematography
    default_rate: float = 0.0
    notes: Optional[str] = ""


class PhotographerCreate(PhotographerBase):
    pass


class PhotographerOut(PhotographerBase):
    id: str
    created_at: str


# ---------- Service Catalog ----------
class ServiceBase(BaseModel):
    name: str
    category: Optional[str] = ""  # photography, cinematography, album, drone, etc.
    default_price: float = 0.0
    description: Optional[str] = ""


class ServiceCreate(ServiceBase):
    pass


class ServiceOut(ServiceBase):
    id: str
    created_at: str


# ---------- Invoice / Event ----------
class InvoiceService(BaseModel):
    """A service line item on an invoice."""
    name: str
    description: Optional[str] = ""
    quantity: float = 1
    unit_price: float = 0.0

    @property
    def total(self) -> float:
        return round(self.quantity * self.unit_price, 2)


class SubEvent(BaseModel):
    name: str  # Haldi, Sangeet, Reception, Wedding, Reception ...
    date: Optional[str] = ""  # ISO date "YYYY-MM-DD"
    start_time: Optional[str] = ""  # "18:00"
    venue: Optional[str] = ""
    description: Optional[str] = ""
    assigned_photographer_ids: List[str] = Field(default_factory=list)


class Payment(BaseModel):
    id: str
    amount: float
    date: str  # ISO date
    mode: Literal["Cash", "UPI", "Bank Transfer", "Cheque", "Card", "Other"] = "Cash"
    reference: Optional[str] = ""
    notes: Optional[str] = ""


class InvoiceBase(BaseModel):
    customer_id: str
    main_event_name: str  # e.g. "Wedding of Priya & Karthik"
    event_date: Optional[str] = ""  # main / start date, ISO
    description: Optional[str] = ""
    sub_events: List[SubEvent] = Field(default_factory=list)
    services: List[InvoiceService] = Field(default_factory=list)
    discount: float = 0.0
    tax_percent: float = 0.0
    notes: Optional[str] = ""


class InvoiceCreate(InvoiceBase):
    pass


class InvoiceOut(InvoiceBase):
    id: str
    invoice_number: str
    customer_name: str
    subtotal: float
    tax_amount: float
    total: float
    paid: float
    balance: float
    status: Literal["Draft", "Pending", "Partial", "Paid"] = "Pending"
    payments: List[Payment] = Field(default_factory=list)
    share_enabled: bool = False
    share_token: Optional[str] = ""
    share_expires_at: Optional[str] = ""     # ISO date "YYYY-MM-DD" or ""
    created_at: str
    updated_at: str


class PaymentCreate(BaseModel):
    amount: float
    date: str  # ISO date
    mode: str = "Cash"
    reference: Optional[str] = ""
    notes: Optional[str] = ""


# ---------- Dashboard ----------
class DashboardStats(BaseModel):
    total_revenue: float
    total_outstanding: float
    total_invoices: int
    total_customers: int
    upcoming_events: List[dict]
    recent_invoices: List[dict]
    monthly_revenue: List[dict]  # [{month, revenue}]
