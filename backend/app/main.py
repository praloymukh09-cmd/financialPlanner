"""FastAPI app: JSON API under /api plus the built web interface."""
from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from . import analytics
from .config import load_settings, save_settings
from .store import (
    INCOME_TYPES,
    ExcelStore,
    FileLockedError,
    NotFoundError,
    ValidationError,
    month_key,
)

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"

app = FastAPI(title="Budget Planner")
settings = load_settings()
store = ExcelStore(settings["data_path"])


@app.exception_handler(FileLockedError)
async def _locked(_: Request, exc: FileLockedError):
    return JSONResponse(
        status_code=423,
        content={"detail": "Your budget file is open in another program (probably Excel). "
                           "Close it there and try again."},
    )


@app.exception_handler(NotFoundError)
async def _missing(_: Request, exc: NotFoundError):
    return JSONResponse(status_code=404, content={"detail": str(exc) or "Not found"})


@app.exception_handler(ValidationError)
async def _invalid(_: Request, exc: ValidationError):
    return JSONResponse(status_code=400, content={"detail": str(exc)})


# ---------------------------------------------------------------- models

class ExpenseIn(BaseModel):
    date: date
    amount: float = Field(gt=0)
    category: str = Field(min_length=1)
    payment_method: str = ""
    note: str = ""
    repeat_monthly: bool = False


class IncomeIn(BaseModel):
    date: date
    amount: float = Field(gt=0)
    type: str
    note: str = ""

    @field_validator("type")
    @classmethod
    def _type(cls, v: str) -> str:
        if v not in INCOME_TYPES:
            raise ValueError(f"Type must be one of {', '.join(INCOME_TYPES)}")
        return v


class CategoryIn(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    icon: str = "circle-ellipsis"
    color: str = "#64748B"
    group: Literal["Need", "Want"] = "Want"


class PaymentMethodIn(BaseModel):
    name: str = Field(min_length=1, max_length=30)
    icon: str = "wallet"


class BudgetsIn(BaseModel):
    budgets: dict[str, float]


class SettingsIn(BaseModel):
    data_path: str = Field(min_length=1)


def _month(month: str | None) -> str:
    if not month:
        return month_key(date.today())
    try:
        y, m = map(int, month.split("-"))
        assert 1 <= m <= 12 and 1900 < y < 3000
    except (ValueError, AssertionError):
        raise HTTPException(400, "Month must look like 2026-12")
    return f"{y:04d}-{m:02d}"


def _find(items: list[dict], item_id: int, what: str) -> dict:
    for item in items:
        if item["id"] == item_id:
            return item
    raise NotFoundError(f"{what} {item_id} not found")


# ---------------------------------------------------------------- meta

@app.get("/api/meta")
def meta():
    d = store.data()
    months = sorted({e["date"][:7] for e in d.expenses} | {i["date"][:7] for i in d.income})
    return {
        "categories": d.categories,
        "payment_methods": d.payment_methods,
        "income_types": INCOME_TYPES,
        "budgets": d.budgets,
        "months": months,
        "data_path": str(store.path),
    }


@app.get("/api/settings")
def get_settings():
    return {"data_path": str(store.path)}


@app.put("/api/settings")
def put_settings(body: SettingsIn):
    global store
    path = Path(body.data_path.strip().strip('"')).expanduser()
    if path.suffix.lower() != ".xlsx":
        path = path / "budget.xlsx"
    new_store = ExcelStore(path)
    try:
        new_store.data()  # creates the file if it does not exist yet
    except OSError as exc:
        raise HTTPException(400, f"Can't use that location: {exc}")
    store = new_store
    settings["data_path"] = str(path)
    save_settings(settings)
    return {"data_path": str(path)}


# ---------------------------------------------------------------- expenses

@app.get("/api/expenses")
def list_expenses(month: str | None = None, category: str | None = None, q: str | None = None):
    items = store.data().expenses
    if month:
        items = [e for e in items if e["date"][:7] == _month(month)]
    if category:
        items = [e for e in items if e["category"] == category]
    if q:
        ql = q.lower()
        items = [e for e in items if ql in e["note"].lower() or ql in e["category"].lower()
                 or ql in e["payment_method"].lower()]
    return sorted(items, key=lambda e: (e["date"], e["id"]), reverse=True)


@app.post("/api/expenses", status_code=201)
def add_expense(body: ExpenseIn):
    def fn(d):
        new_id = max((e["id"] for e in d.expenses), default=0) + 1
        recurring_id = None
        if body.repeat_monthly:
            recurring_id = max((r["id"] for r in d.recurring), default=0) + 1
            d.recurring.append({
                "id": recurring_id,
                "category": body.category,
                "amount": round(body.amount, 2),
                "day": body.date.day,
                "payment_method": body.payment_method,
                "note": body.note,
                "start_month": month_key(body.date),
                "last_posted": month_key(body.date),
                "active": True,
            })
        item = {
            "id": new_id,
            "date": body.date.isoformat(),
            "amount": round(body.amount, 2),
            "category": body.category,
            "payment_method": body.payment_method,
            "note": body.note.strip(),
            "recurring_id": recurring_id,
        }
        d.expenses.append(item)
        return item
    return store.change(fn)


@app.put("/api/expenses/{item_id}")
def edit_expense(item_id: int, body: ExpenseIn):
    def fn(d):
        item = _find(d.expenses, item_id, "Expense")
        item.update({
            "date": body.date.isoformat(),
            "amount": round(body.amount, 2),
            "category": body.category,
            "payment_method": body.payment_method,
            "note": body.note.strip(),
        })
        return item
    return store.change(fn)


@app.delete("/api/expenses/{item_id}", status_code=204)
def delete_expense(item_id: int):
    def fn(d):
        d.expenses.remove(_find(d.expenses, item_id, "Expense"))
    store.change(fn)


# ---------------------------------------------------------------- income

@app.get("/api/income")
def list_income(month: str | None = None):
    items = store.data().income
    if month:
        items = [i for i in items if i["date"][:7] == _month(month)]
    return sorted(items, key=lambda e: (e["date"], e["id"]), reverse=True)


@app.post("/api/income", status_code=201)
def add_income(body: IncomeIn):
    def fn(d):
        item = {
            "id": max((i["id"] for i in d.income), default=0) + 1,
            "date": body.date.isoformat(),
            "amount": round(body.amount, 2),
            "type": body.type,
            "note": body.note.strip(),
        }
        d.income.append(item)
        return item
    return store.change(fn)


@app.put("/api/income/{item_id}")
def edit_income(item_id: int, body: IncomeIn):
    def fn(d):
        item = _find(d.income, item_id, "Income")
        item.update({"date": body.date.isoformat(), "amount": round(body.amount, 2),
                     "type": body.type, "note": body.note.strip()})
        return item
    return store.change(fn)


@app.delete("/api/income/{item_id}", status_code=204)
def delete_income(item_id: int):
    def fn(d):
        d.income.remove(_find(d.income, item_id, "Income"))
    store.change(fn)


# ---------------------------------------------------------------- categories

@app.post("/api/categories", status_code=201)
def add_category(body: CategoryIn):
    def fn(d):
        name = body.name.strip()
        if any(c["name"].lower() == name.lower() for c in d.categories):
            raise ValidationError(f'A category called "{name}" already exists')
        cat = {"name": name, "icon": body.icon, "color": body.color, "group": body.group}
        d.categories.append(cat)
        return cat
    return store.change(fn)


@app.put("/api/categories/{name}")
def edit_category(name: str, body: CategoryIn):
    def fn(d):
        cat = next((c for c in d.categories if c["name"] == name), None)
        if cat is None:
            raise NotFoundError(f'Category "{name}" not found')
        new_name = body.name.strip()
        if new_name != name and any(c["name"].lower() == new_name.lower() for c in d.categories):
            raise ValidationError(f'A category called "{new_name}" already exists')
        cat.update({"name": new_name, "icon": body.icon, "color": body.color, "group": body.group})
        if new_name != name:
            for e in d.expenses:
                if e["category"] == name:
                    e["category"] = new_name
            for r in d.recurring:
                if r["category"] == name:
                    r["category"] = new_name
            if name in d.budgets:
                d.budgets[new_name] = d.budgets.pop(name)
        return cat
    return store.change(fn)


@app.delete("/api/categories/{name}", status_code=204)
def delete_category(name: str):
    def fn(d):
        if any(e["category"] == name for e in d.expenses):
            raise ValidationError(f'"{name}" still has expenses. Move or delete them first, or rename the category.')
        before = len(d.categories)
        d.categories = [c for c in d.categories if c["name"] != name]
        if len(d.categories) == before:
            raise NotFoundError(f'Category "{name}" not found')
        d.budgets.pop(name, None)
        for r in d.recurring:
            if r["category"] == name:
                r["active"] = False
    store.change(fn)


# ---------------------------------------------------------------- payment methods

@app.post("/api/payment-methods", status_code=201)
def add_payment_method(body: PaymentMethodIn):
    def fn(d):
        name = body.name.strip()
        if any(p["name"].lower() == name.lower() for p in d.payment_methods):
            raise ValidationError(f'"{name}" already exists')
        pm = {"name": name, "icon": body.icon}
        d.payment_methods.append(pm)
        return pm
    return store.change(fn)


@app.delete("/api/payment-methods/{name}", status_code=204)
def delete_payment_method(name: str):
    def fn(d):
        d.payment_methods = [p for p in d.payment_methods if p["name"] != name]
    store.change(fn)


# ---------------------------------------------------------------- budgets

@app.get("/api/budgets")
def get_budgets(month: str | None = None):
    d = store.data()
    m = _month(month)
    return {
        "budgets": d.budgets,
        "suggestions": analytics.budget_suggestions(d, m),
        "summary": analytics.month_summary(d, m),
    }


@app.put("/api/budgets")
def put_budgets(body: BudgetsIn):
    def fn(d):
        d.budgets = {k: round(max(v, 0), 2) for k, v in body.budgets.items() if v and v > 0}
        return d.budgets
    return store.change(fn)


# ---------------------------------------------------------------- recurring

@app.get("/api/recurring")
def list_recurring():
    return [r for r in store.data().recurring if r["active"]]


@app.delete("/api/recurring/{item_id}", status_code=204)
def stop_recurring(item_id: int):
    def fn(d):
        _find(d.recurring, item_id, "Recurring expense")["active"] = False
    store.change(fn)


# ---------------------------------------------------------------- overview

@app.get("/api/summary")
def summary(month: str | None = None):
    return analytics.month_summary(store.data(), _month(month))


@app.get("/api/trends")
def get_trends(months: int = 6, end: str | None = None):
    months = min(max(months, 2), 24)
    return analytics.trends(store.data(), _month(end), months)


# ---------------------------------------------------------------- web app

if STATIC_DIR.exists():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        target = STATIC_DIR / path
        if path and target.is_file() and STATIC_DIR in target.resolve().parents:
            return FileResponse(target)
        return FileResponse(STATIC_DIR / "index.html")
