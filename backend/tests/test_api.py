"""Run with:  python -m pytest backend/tests  (needs pytest and httpx2)."""
import importlib
from datetime import date

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("BUDGET_FILE", str(tmp_path / "budget.xlsx"))
    monkeypatch.setenv("APPDATA", str(tmp_path / "appdata"))
    import app.main
    importlib.reload(app.main)
    return TestClient(app.main.app)


def test_new_file_has_defaults(client, tmp_path):
    meta = client.get("/api/meta").json()
    assert (tmp_path / "budget.xlsx").exists()
    assert "Groceries" in [c["name"] for c in meta["categories"]]
    assert "MobilePay" in [p["name"] for p in meta["payment_methods"]]
    assert meta["income_types"] == ["Salary", "Benefits", "Profits", "Gifts", "Miscellaneous"]


def test_expense_income_and_summary(client):
    today = date.today().isoformat()
    r = client.post("/api/expenses", json={"date": today, "amount": 1234.5, "category": "Groceries",
                                           "payment_method": "Card", "note": "Netto"})
    assert r.status_code == 201
    client.post("/api/income", json={"date": today, "amount": 30000, "type": "Salary"})
    s = client.get("/api/summary").json()
    assert s["spent"] == 1234.5 and s["income"] == 30000 and s["savings"] == 28765.5
    eid = r.json()["id"]
    client.put(f"/api/expenses/{eid}", json={"date": today, "amount": 100, "category": "Rent"})
    assert client.get("/api/summary").json()["spent"] == 100
    assert client.delete(f"/api/expenses/{eid}").status_code == 204
    assert client.get("/api/expenses").json() == []


def test_bad_income_type_rejected(client):
    r = client.post("/api/income", json={"date": "2026-01-01", "amount": 5, "type": "Lottery"})
    assert r.status_code == 422


def test_recurring_posts_each_month(client):
    client.post("/api/expenses", json={"date": "2026-01-01", "amount": 9000, "category": "Rent",
                                       "repeat_monthly": True})
    months = {e["date"][:7] for e in client.get("/api/expenses").json()}
    assert "2026-01" in months and "2026-02" in months


def test_category_rename_moves_expenses(client):
    client.post("/api/categories", json={"name": "Pets", "icon": "dog", "color": "#F59E0B", "group": "Need"})
    client.post("/api/expenses", json={"date": "2026-03-03", "amount": 200, "category": "Pets"})
    client.put("/api/budgets", json={"budgets": {"Pets": 500}})
    client.put("/api/categories/Pets", json={"name": "Dog", "icon": "dog", "color": "#F59E0B", "group": "Need"})
    assert client.get("/api/expenses").json()[0]["category"] == "Dog"
    assert client.get("/api/meta").json()["budgets"] == {"Dog": 500}
    assert client.delete("/api/categories/Dog").status_code == 400  # still has expenses


def test_budget_suggestions(client):
    for m in ("2026-01", "2026-02", "2026-03"):
        client.post("/api/expenses", json={"date": f"{m}-05", "amount": 1000, "category": "Groceries"})
    sug = {s["category"]: s for s in client.get("/api/budgets?month=2026-04").json()["suggestions"]}
    assert sug["Groceries"]["suggested"] == 1000  # need: kept at average
