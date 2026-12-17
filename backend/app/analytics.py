"""Monthly summaries, trends and budget suggestions."""
from __future__ import annotations

import calendar
from collections import defaultdict
from datetime import date

from .store import Data


def shift_month(key: str, delta: int) -> str:
    y, m = map(int, key.split("-"))
    total = y * 12 + (m - 1) + delta
    return f"{total // 12:04d}-{total % 12 + 1:02d}"


def _in_month(items: list[dict], month: str) -> list[dict]:
    return [i for i in items if i["date"][:7] == month]


def _by_category(expenses: list[dict]) -> dict[str, float]:
    out: dict[str, float] = defaultdict(float)
    for e in expenses:
        out[e["category"]] += e["amount"]
    return out


def month_summary(data: Data, month: str, today: date | None = None) -> dict:
    today = today or date.today()
    expenses = _in_month(data.expenses, month)
    income = _in_month(data.income, month)
    prev = shift_month(month, -1)
    prev_expenses = _in_month(data.expenses, prev)

    spent = round(sum(e["amount"] for e in expenses), 2)
    earned = round(sum(i["amount"] for i in income), 2)
    prev_spent = round(sum(e["amount"] for e in prev_expenses), 2)

    y, m = map(int, month.split("-"))
    days_in_month = calendar.monthrange(y, m)[1]
    daily = [0.0] * days_in_month
    for e in expenses:
        daily[int(e["date"][8:10]) - 1] += e["amount"]

    if month == f"{today.year:04d}-{today.month:02d}":
        days_passed = today.day
    elif month < f"{today.year:04d}-{today.month:02d}":
        days_passed = days_in_month
    else:
        days_passed = 0

    by_cat = _by_category(expenses)
    prev_by_cat = _by_category(prev_expenses)
    cat_meta = {c["name"]: c for c in data.categories}
    categories = []
    for name in sorted(set(by_cat) | set(data.budgets), key=lambda n: -by_cat.get(n, 0)):
        meta = cat_meta.get(name, {"icon": "circle-ellipsis", "color": "#64748B", "group": "Want"})
        limit = data.budgets.get(name, 0.0)
        amount = round(by_cat.get(name, 0.0), 2)
        categories.append({
            "name": name,
            "icon": meta["icon"],
            "color": meta["color"],
            "group": meta["group"],
            "amount": amount,
            "previous": round(prev_by_cat.get(name, 0.0), 2),
            "budget": limit,
            "percent": round(amount / limit * 100, 1) if limit else None,
        })

    total_budget = round(sum(data.budgets.values()), 2)
    needs = sum(c["amount"] for c in categories if c["group"] == "Need")
    wants = sum(c["amount"] for c in categories if c["group"] == "Want")

    by_payment: dict[str, float] = defaultdict(float)
    for e in expenses:
        by_payment[e["payment_method"] or "Unspecified"] += e["amount"]

    income_by_type: dict[str, float] = defaultdict(float)
    for i in income:
        income_by_type[i["type"]] += i["amount"]

    return {
        "month": month,
        "spent": spent,
        "income": earned,
        "savings": round(earned - spent, 2),
        "savings_rate": round((earned - spent) / earned * 100, 1) if earned else None,
        "previous_spent": prev_spent,
        "change_percent": round((spent - prev_spent) / prev_spent * 100, 1) if prev_spent else None,
        "budget_total": total_budget,
        "budget_left": round(total_budget - spent, 2) if total_budget else None,
        "transactions": len(expenses),
        "daily": [round(v, 2) for v in daily],
        "days_passed": days_passed,
        "daily_average": round(spent / days_passed, 2) if days_passed else 0,
        "projected": round(spent / days_passed * days_in_month, 2) if days_passed else 0,
        "categories": categories,
        "by_payment": [{"name": k, "amount": round(v, 2)} for k, v in sorted(by_payment.items(), key=lambda kv: -kv[1])],
        "income_by_type": [{"name": k, "amount": round(v, 2)} for k, v in sorted(income_by_type.items(), key=lambda kv: -kv[1])],
        "split": {
            "needs": round(needs, 2),
            "wants": round(wants, 2),
            "savings": round(max(earned - spent, 0), 2),
            "income": earned,
        },
        "recent": sorted(expenses, key=lambda e: (e["date"], e["id"]), reverse=True)[:6],
    }


def trends(data: Data, end_month: str, months: int) -> dict:
    keys = [shift_month(end_month, -i) for i in range(months - 1, -1, -1)]
    series = []
    cat_totals: dict[str, float] = defaultdict(float)
    for key in keys:
        exp = _in_month(data.expenses, key)
        inc = _in_month(data.income, key)
        by_cat = _by_category(exp)
        for k, v in by_cat.items():
            cat_totals[k] += v
        spent = sum(e["amount"] for e in exp)
        earned = sum(i["amount"] for i in inc)
        series.append({
            "month": key,
            "spent": round(spent, 2),
            "income": round(earned, 2),
            "savings": round(earned - spent, 2),
            "categories": {k: round(v, 2) for k, v in by_cat.items()},
        })
    active = [s for s in series if s["spent"] > 0]
    avg = round(sum(s["spent"] for s in active) / len(active), 2) if active else 0
    cat_meta = {c["name"]: c for c in data.categories}
    top = sorted(cat_totals.items(), key=lambda kv: -kv[1])
    return {
        "months": series,
        "average_spent": avg,
        "highest": max(active, key=lambda s: s["spent"], default=None),
        "lowest": min(active, key=lambda s: s["spent"], default=None),
        "categories": [
            {
                "name": k,
                "total": round(v, 2),
                "average": round(v / len(active), 2) if active else 0,
                "color": cat_meta.get(k, {}).get("color", "#64748B"),
                "icon": cat_meta.get(k, {}).get("icon", "circle-ellipsis"),
            }
            for k, v in top
        ],
    }


def budget_suggestions(data: Data, month: str) -> list[dict]:
    """Suggest a limit per category from the average of the 3 months before ``month``."""
    previous = [shift_month(month, -i) for i in (1, 2, 3)]
    out = []
    for cat in data.categories:
        amounts = [
            sum(e["amount"] for e in _in_month(data.expenses, p) if e["category"] == cat["name"])
            for p in previous
        ]
        used = [a for a in amounts if a > 0]
        avg = sum(used) / len(used) if used else 0
        # Needs are kept close to the average; wants get a 10% trim to nudge saving.
        factor = 1.0 if cat["group"] == "Need" else 0.9
        suggestion = round(avg * factor / 50) * 50 if avg else 0
        if avg and suggestion == 0:
            suggestion = 50
        out.append({
            "category": cat["name"],
            "average": round(avg, 2),
            "suggested": float(suggestion),
            "current": data.budgets.get(cat["name"], 0.0),
            "months_with_data": len(used),
        })
    return out
