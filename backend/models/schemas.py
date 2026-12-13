from __future__ import annotations

from datetime import date
from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


TransactionType = Literal["Income", "Expense", "Refund"]
PaymentMethod = Literal["UPI", "Cash", "Debit Card", "Credit Card", "Net Banking"]


class TransactionCreate(BaseModel):
    transaction_date: date
    description: str = Field(..., min_length=2, max_length=255)
    amount: float = Field(..., gt=0, description="Amount must be strictly greater than zero")
    transaction_type: TransactionType
    category: str = Field(..., min_length=1, max_length=60)
    payment_method: PaymentMethod
    merchant_name: str = Field(default="", max_length=120)
    refund_reference: Optional[str] = Field(default=None, max_length=32)
    notes: Optional[str] = Field(default="", max_length=500)

    @field_validator("description", "category", "merchant_name")
    @classmethod
    def strip_text(cls, v: str) -> str:
        cleaned = v.strip()
        return cleaned


class TransactionUpdate(BaseModel):
    transaction_date: Optional[date] = None
    description: Optional[str] = Field(default=None, min_length=2, max_length=255)
    amount: Optional[float] = Field(default=None, gt=0)
    transaction_type: Optional[TransactionType] = None
    category: Optional[str] = Field(default=None, min_length=1, max_length=60)
    payment_method: Optional[PaymentMethod] = None
    merchant_name: Optional[str] = Field(default=None, max_length=120)
    refund_reference: Optional[str] = Field(default=None, max_length=32)
    notes: Optional[str] = Field(default=None, max_length=500)


class BudgetUpsert(BaseModel):
    category: str = Field(..., min_length=1, max_length=60)
    budget_month: int = Field(..., ge=1, le=12)
    budget_year: int = Field(..., ge=2000, le=2100)
    budget_amount: float = Field(..., ge=0)


class CategoryBreakdown(BaseModel):
    category: str
    gross_expenses: float
    refunds: float
    net_expenses: float
    budget_amount: float
    remaining_budget: float
    utilisation_pct: float
    status: str
    exceeded_amount: float
