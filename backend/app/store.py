"""Excel-backed storage.

The whole workbook is small, so it is read into memory, changed there and
written back in one go. Each save first copies the previous file into a
``backups`` folder next to it. If the file was changed outside the app (for
example edited in Excel), it is read again before the next change.
"""
from __future__ import annotations

import calendar
import os
import shutil
import tempfile
import threading
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

MONEY_FORMAT = '#,##0.00 "kr."'
DATE_FORMAT = "dd-mm-yyyy"
MAX_BACKUPS = 20

INCOME_TYPES = ["Salary", "Benefits", "Profits", "Gifts", "Miscellaneous"]

DEFAULT_CATEGORIES = [
    # name, icon, color, group
    ("Food & Dining", "utensils", "#F97316", "Want"),
    ("Groceries", "shopping-cart", "#22C55E", "Need"),
    ("Rent", "home", "#6366F1", "Need"),
    ("Electricity", "zap", "#EAB308", "Need"),
    ("Water & Gas", "droplets", "#06B6D4", "Need"),
    ("Internet & Phone", "wifi", "#3B82F6", "Need"),
    ("Transport", "car", "#8B5CF6", "Need"),
    ("Shopping", "shopping-bag", "#EC4899", "Want"),
    ("Health", "heart-pulse", "#EF4444", "Need"),
    ("Entertainment", "film", "#A855F7", "Want"),
    ("Subscriptions", "repeat", "#14B8A6", "Want"),
    ("Education", "graduation-cap", "#0EA5E9", "Need"),
    ("Travel", "plane", "#F43F5E", "Want"),
    ("Other", "circle-ellipsis", "#64748B", "Want"),
]

DEFAULT_PAYMENT_METHODS = [
    ("Card", "credit-card"),
    ("MobilePay", "smartphone"),
    ("Cash", "banknote"),
    ("Bank transfer", "landmark"),
]

SHEETS: dict[str, list[tuple[str, str, int]]] = {
    # sheet: [(key, header, width)]
    "Expenses": [
        ("id", "ID", 7),
        ("date", "Date", 13),
        ("amount", "Amount (DKK)", 16),
        ("category", "Category", 20),
        ("payment_method", "Payment Method", 17),
        ("note", "Note", 40),
        ("recurring_id", "Recurring ID", 13),
    ],
    "Income": [
        ("id", "ID", 7),
        ("date", "Date", 13),
        ("amount", "Amount (DKK)", 16),
        ("type", "Type", 16),
        ("note", "Note", 40),
    ],
    "Categories": [
        ("name", "Name", 22),
        ("icon", "Icon", 18),
        ("color", "Color", 11),
        ("group", "Group (Need/Want)", 18),
    ],
    "Budgets": [
        ("category", "Category", 22),
        ("limit", "Monthly Limit (DKK)", 20),
    ],
    "PaymentMethods": [
        ("name", "Name", 20),
        ("icon", "Icon", 16),
    ],
    "Recurring": [
        ("id", "ID", 7),
        ("category", "Category", 20),
        ("amount", "Amount (DKK)", 16),
        ("day", "Day of Month", 13),
        ("payment_method", "Payment Method", 17),
        ("note", "Note", 30),
        ("start_month", "Start Month", 12),
        ("last_posted", "Last Posted Month", 18),
        ("active", "Active", 9),
    ],
}

MONEY_KEYS = {"amount", "limit"}
DATE_KEYS = {"date"}
HEADER_FILL = PatternFill("solid", fgColor="4F46E5")
HEADER_FONT = Font(bold=True, color="FFFFFF")


class FileLockedError(Exception):
    """The Excel file is open in another program (usually Excel on Windows)."""


class NotFoundError(Exception):
    pass


class ValidationError(Exception):
    pass


# ---------------------------------------------------------------- helpers

def _to_date(value: Any) -> date | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = str(value).strip()
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d.%m.%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def _to_float(value: Any) -> float:
    if value is None or value == "":
        return 0.0
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value).replace("kr.", "").replace("kr", "").strip()
    # Accept Danish style "1.234,50" as well as "1234.50"
    if "," in text:
        text = text.replace(".", "").replace(",", ".")
    try:
        return float(text)
    except ValueError:
        return 0.0


def _to_int(value: Any) -> int | None:
    if value is None or value == "":
        return None
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def month_key(d: date) -> str:
    return f"{d.year:04d}-{d.month:02d}"


def next_month(key: str) -> str:
    y, m = map(int, key.split("-"))
    return f"{y + (m == 12):04d}-{1 if m == 12 else m + 1:02d}"


# ---------------------------------------------------------------- store

@dataclass
class Data:
    expenses: list[dict] = field(default_factory=list)
    income: list[dict] = field(default_factory=list)
    categories: list[dict] = field(default_factory=list)
    budgets: dict[str, float] = field(default_factory=dict)
    payment_methods: list[dict] = field(default_factory=list)
    recurring: list[dict] = field(default_factory=list)


class ExcelStore:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self._lock = threading.RLock()
        self._data: Data | None = None
        self._mtime: float | None = None

    # ------------------------------------------------------------ io

    def _ensure_file(self) -> None:
        if self.path.exists():
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        data = Data(
            categories=[
                {"name": n, "icon": i, "color": c, "group": g}
                for n, i, c, g in DEFAULT_CATEGORIES
            ],
            payment_methods=[{"name": n, "icon": i} for n, i in DEFAULT_PAYMENT_METHODS],
        )
        self._write(data, backup=False)

    def _read(self) -> Data:
        try:
            wb = load_workbook(self.path, data_only=True)
        except PermissionError as exc:
            raise FileLockedError(str(self.path)) from exc
        rows: dict[str, list[dict]] = {}
        for sheet, cols in SHEETS.items():
            rows[sheet] = []
            if sheet not in wb.sheetnames:
                continue
            ws = wb[sheet]
            headers = [str(c.value).strip() if c.value is not None else "" for c in ws[1]]
            index = {h: i for i, h in enumerate(headers)}
            for values in ws.iter_rows(min_row=2, values_only=True):
                if not values or all(v in (None, "") for v in values):
                    continue
                row = {}
                for key, header, _ in cols:
                    i = index.get(header)
                    row[key] = values[i] if i is not None and i < len(values) else None
                rows[sheet].append(row)
        wb.close()

        data = Data()
        for r in rows["Expenses"]:
            d = _to_date(r["date"])
            if d is None:
                continue
            data.expenses.append({
                "id": _to_int(r["id"]) or 0,
                "date": d.isoformat(),
                "amount": round(_to_float(r["amount"]), 2),
                "category": str(r["category"] or "Other"),
                "payment_method": str(r["payment_method"] or ""),
                "note": str(r["note"] or ""),
                "recurring_id": _to_int(r["recurring_id"]),
            })
        for r in rows["Income"]:
            d = _to_date(r["date"])
            if d is None:
                continue
            data.income.append({
                "id": _to_int(r["id"]) or 0,
                "date": d.isoformat(),
                "amount": round(_to_float(r["amount"]), 2),
                "type": str(r["type"] or "Miscellaneous"),
                "note": str(r["note"] or ""),
            })
        for r in rows["Categories"]:
            if not r["name"]:
                continue
            group = str(r["group"] or "Want").strip().title()
            data.categories.append({
                "name": str(r["name"]).strip(),
                "icon": str(r["icon"] or "circle-ellipsis"),
                "color": str(r["color"] or "#64748B"),
                "group": group if group in ("Need", "Want") else "Want",
            })
        for r in rows["Budgets"]:
            if r["category"]:
                data.budgets[str(r["category"]).strip()] = round(_to_float(r["limit"]), 2)
        for r in rows["PaymentMethods"]:
            if r["name"]:
                data.payment_methods.append({
                    "name": str(r["name"]).strip(),
                    "icon": str(r["icon"] or "wallet"),
                })
        for r in rows["Recurring"]:
            if not r["category"]:
                continue
            data.recurring.append({
                "id": _to_int(r["id"]) or 0,
                "category": str(r["category"]),
                "amount": round(_to_float(r["amount"]), 2),
                "day": min(max(_to_int(r["day"]) or 1, 1), 31),
                "payment_method": str(r["payment_method"] or ""),
                "note": str(r["note"] or ""),
                "start_month": str(r["start_month"] or ""),
                "last_posted": str(r["last_posted"] or ""),
                "active": str(r["active"]).strip().lower() not in ("no", "false", "0"),
            })
        self._fix_ids(data.expenses)
        self._fix_ids(data.income)
        self._fix_ids(data.recurring)
        return data

    @staticmethod
    def _fix_ids(items: list[dict]) -> None:
        """Give rows typed in by hand (with no ID) a fresh unique ID."""
        seen: set[int] = set()
        top = max((i["id"] for i in items), default=0)
        for item in items:
            if not item["id"] or item["id"] in seen:
                top += 1
                item["id"] = top
            seen.add(item["id"])

    def _write(self, data: Data, backup: bool = True) -> None:
        wb = Workbook()
        wb.remove(wb.active)
        sheet_rows = {
            "Expenses": sorted(data.expenses, key=lambda e: (e["date"], e["id"])),
            "Income": sorted(data.income, key=lambda e: (e["date"], e["id"])),
            "Categories": data.categories,
            "Budgets": [{"category": k, "limit": v} for k, v in data.budgets.items()],
            "PaymentMethods": data.payment_methods,
            "Recurring": [
                {**r, "active": "Yes" if r["active"] else "No"} for r in data.recurring
            ],
        }
        for sheet, cols in SHEETS.items():
            ws = wb.create_sheet(sheet)
            ws.append([h for _, h, _ in cols])
            for cell in ws[1]:
                cell.fill = HEADER_FILL
                cell.font = HEADER_FONT
                cell.alignment = Alignment(vertical="center")
            for row in sheet_rows[sheet]:
                values = []
                for key, _, _ in cols:
                    v = row.get(key)
                    if key in DATE_KEYS and v:
                        v = date.fromisoformat(v)
                    values.append(v)
                ws.append(values)
            for idx, (key, _, width) in enumerate(cols, start=1):
                letter = get_column_letter(idx)
                ws.column_dimensions[letter].width = width
                if key in MONEY_KEYS or key in DATE_KEYS:
                    fmt = MONEY_FORMAT if key in MONEY_KEYS else DATE_FORMAT
                    for (cell,) in ws.iter_rows(min_row=2, min_col=idx, max_col=idx):
                        cell.number_format = fmt
            ws.freeze_panes = "A2"
            if ws.max_row > 1:
                ws.auto_filter.ref = ws.dimensions

        self.path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(suffix=".xlsx", dir=self.path.parent)
        os.close(fd)
        try:
            wb.save(tmp)
            if backup and self.path.exists():
                self._backup()
            os.replace(tmp, self.path)
        except PermissionError as exc:
            raise FileLockedError(str(self.path)) from exc
        finally:
            if os.path.exists(tmp):
                try:
                    os.remove(tmp)
                except OSError:
                    pass
        self._mtime = self.path.stat().st_mtime

    def _backup(self) -> None:
        folder = self.path.parent / "backups"
        folder.mkdir(exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        shutil.copy2(self.path, folder / f"{self.path.stem}-{stamp}.xlsx")
        old = sorted(folder.glob(f"{self.path.stem}-*.xlsx"))
        for f in old[:-MAX_BACKUPS]:
            try:
                f.unlink()
            except OSError:
                pass

    # ------------------------------------------------------------ access

    def data(self) -> Data:
        """Current data, re-read if the file changed on disk."""
        with self._lock:
            self._ensure_file()
            mtime = self.path.stat().st_mtime
            if self._data is None or mtime != self._mtime:
                self._data = self._read()
                self._mtime = mtime
            if self._post_recurring(self._data):
                self._write(self._data)
            return self._data

    def change(self, fn):
        """Apply fn(data) and save. Rolls back the in-memory copy on failure."""
        with self._lock:
            data = self.data()
            snapshot = self._read()
            try:
                result = fn(data)
                self._write(data)
            except Exception:
                self._data = snapshot
                raise
            return result

    # ------------------------------------------------------------ recurring

    @staticmethod
    def _post_recurring(data: Data, today: date | None = None) -> bool:
        """Add any monthly recurring expenses that have come due."""
        today = today or date.today()
        current = month_key(today)
        changed = False
        top = max((e["id"] for e in data.expenses), default=0)
        for rule in data.recurring:
            if not rule["active"] or not rule["start_month"]:
                continue
            month = next_month(rule["last_posted"]) if rule["last_posted"] else rule["start_month"]
            while month <= current:
                y, m = map(int, month.split("-"))
                day = min(rule["day"], calendar.monthrange(y, m)[1])
                due = date(y, m, day)
                if due > today:
                    break
                top += 1
                data.expenses.append({
                    "id": top,
                    "date": due.isoformat(),
                    "amount": rule["amount"],
                    "category": rule["category"],
                    "payment_method": rule["payment_method"],
                    "note": rule["note"],
                    "recurring_id": rule["id"],
                })
                rule["last_posted"] = month
                changed = True
                month = next_month(month)
        return changed
