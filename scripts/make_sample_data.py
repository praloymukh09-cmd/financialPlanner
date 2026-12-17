"""Create a budget file filled with 6 months of made-up data, to try the app.

Usage:  python scripts/make_sample_data.py C:\\path\\to\\demo-budget.xlsx
"""
import random
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from app.analytics import shift_month  # noqa: E402
from app.store import ExcelStore, month_key  # noqa: E402

random.seed(7)
target = Path(sys.argv[1] if len(sys.argv) > 1 else "demo-budget.xlsx")
if target.exists():
    sys.exit(f"{target} already exists, pick another name")
store = ExcelStore(target)
today = date.today()

SPENDING = [  # category, notes, times a month, min, max, payment
    ("Groceries", ["Netto", "Rema 1000", "Føtex", "Lidl", "Meny"], 9, 120, 650, "Card"),
    ("Food & Dining", ["Lunch", "Pizza night", "Coffee", "Sushi", "Burger"], 6, 45, 420, "MobilePay"),
    ("Transport", ["Rejsekort top-up", "Train ticket", "Taxi"], 3, 40, 450, "Card"),
    ("Shopping", ["H&M", "Zalando", "IKEA", "Matas"], 2, 150, 900, "Card"),
    ("Entertainment", ["Cinema", "Concert", "Bowling"], 1, 120, 480, "MobilePay"),
    ("Health", ["Pharmacy", "Gym drop-in"], 1, 60, 350, "Card"),
    ("Other", ["Gift", "Haircut"], 1, 100, 400, "Cash"),
]


def build(d):
    top = 0
    for back in range(5, -1, -1):
        m = shift_month(month_key(today), -back)
        y, mo = map(int, m.split("-"))
        last = today.day if back == 0 else 28
        def add(day, amount, cat, pm, note):
            nonlocal top
            if day > last:
                return
            top += 1
            d.expenses.append({"id": top, "date": date(y, mo, day).isoformat(), "amount": round(amount, 2),
                               "category": cat, "payment_method": pm, "note": note, "recurring_id": None})
        add(1, 8950, "Rent", "Bank transfer", "Rent")
        add(5, random.uniform(380, 720) * (1.4 if mo in (11, 12, 1, 2) else 1), "Electricity", "Bank transfer", "Ørsted")
        add(8, 299, "Internet & Phone", "Card", "Fibre + mobile")
        add(10, 149 + 79, "Subscriptions", "Card", "Netflix + Spotify")
        add(15, random.uniform(250, 340), "Water & Gas", "Bank transfer", "HOFOR")
        for cat, notes, n, lo, hi, pm in SPENDING:
            for _ in range(n + random.randint(-1, 2)):
                add(random.randint(1, 28), random.uniform(lo, hi), cat, pm, random.choice(notes))
        if mo == 12:
            add(12, 2400, "Shopping", "Card", "Christmas presents")
        if back == 3:
            add(20, 3200, "Travel", "Card", "Weekend in Berlin")
        d.income.append({"id": len(d.income) + 1, "date": date(y, mo, 1).isoformat(),
                         "amount": 32500.0, "type": "Salary", "note": "Monthly salary"})
        if back == 2:
            d.income.append({"id": len(d.income) + 1, "date": date(y, mo, 18).isoformat(), "amount": 1500.0, "type": "Gifts", "note": "Birthday"})
        if back in (1, 4):
            d.income.append({"id": len(d.income) + 1, "date": date(y, mo, 22).isoformat(), "amount": 900.0, "type": "Profits", "note": "Dividend"})
    d.budgets = {"Rent": 9000, "Groceries": 3200, "Food & Dining": 1400, "Electricity": 800, "Transport": 900,
                 "Shopping": 1500, "Entertainment": 500, "Subscriptions": 250, "Internet & Phone": 300}


store.change(build)
print(f"Sample data written to {target}")
