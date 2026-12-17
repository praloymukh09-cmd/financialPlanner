# Budget Planner

A personal budget planner that runs on your own PC and opens in your browser.
Log daily expenses and income, see where your money goes each month, follow
trends over time and set budgets. Everything is saved in an Excel file
(`budget.xlsx`) that you can open in Excel whenever you like.

![Dashboard](docs/dashboard.jpg)

## Getting started (Windows)

1. Install Python 3.10 or newer from <https://www.python.org/downloads/>.
   On the first installer screen, tick **"Add python.exe to PATH"**.
2. Download this project (green **Code** button, then **Download ZIP**) and unzip it
   somewhere, for example `Documents\BudgetPlanner-app`.
3. Double-click **`setup.bat`**. It installs what the app needs and adds a
   **Budget Planner** shortcut to your desktop. You only do this once.
4. Double-click the **Budget Planner** shortcut (or `Start Budget Planner.bat`).
   The app opens in your browser at <http://127.0.0.1:8765>.

To stop the app, close the small black "Budget Planner" window (it starts
minimised in the taskbar).

## Where your data lives

- By default the app uses `OneDrive\BudgetPlanner\budget.xlsx`, so OneDrive backs it
  up. If OneDrive isn't set up, it uses `Documents\BudgetPlanner\budget.xlsx`.
- You can point it to another file or folder under **Settings**.
- Before every save the previous version is copied to a `backups` folder next to
  the file (the last 20 are kept).
- **Close the file in Excel before adding expenses in the app.** Windows locks a file
  while Excel has it open, and the app will tell you if that happens.

The workbook has these sheets, which you can also edit by hand:

| Sheet | Columns |
| --- | --- |
| Expenses | ID, Date, Amount (DKK), Category, Payment Method, Note, Recurring ID |
| Income | ID, Date, Amount (DKK), Type (Salary, Benefits, Profits, Gifts, Miscellaneous), Note |
| Categories | Name, Icon, Color, Group (Need/Want) |
| Budgets | Category, Monthly Limit (DKK) |
| PaymentMethods | Name, Icon |
| Recurring | Monthly repeating expenses, such as rent |

Rows you type in by hand without an ID get one automatically.

## What's inside

- **Dashboard:** spending this month against your budget, income, savings, daily
  average with a month-end forecast, insights, spending by category and by day,
  budget warnings and recent expenses.
- **Add expense:** amount in kroner (type `1.234,50` or `1234.5`), category and payment
  method as tags (extra ones in a "More" dropdown), date, note, and an option to
  repeat it every month. Press **N** anywhere to add an expense.
- **Expenses:** grouped by day, searchable, filter by category, edit or delete.
- **Income:** add income by type and see income against spending.
- **Trends:** income against spending over 3, 6 or 12 months, category mix per month,
  category trend lines and monthly averages.
- **Budgets:** monthly limit per category (amber at 80%, red at 100%), suggestions from
  your last 3 months, and a 50/30/20 check (needs, wants, savings).
- **Settings:** add, edit or remove categories and payment methods, and choose the
  Excel file.
- Light and dark mode.

![Add expense](docs/add.jpg)

![Trends in dark mode](docs/trends.jpg)

## Try it with sample data

```bat
.venv\Scripts\python.exe scripts\make_sample_data.py "%USERPROFILE%\Desktop\demo-budget.xlsx"
```

Then choose that file under **Settings**. Switch back to your real file when you're done.

## For developers

- Backend: Python, FastAPI and openpyxl in `backend/app`. `store.py` reads and writes
  the workbook, `analytics.py` builds the summaries, `main.py` is the API.
- Frontend: React, TypeScript, Vite and Recharts in `frontend/`. The built app is
  committed in `backend/static`, so running the app only needs Python.
- Rebuild the frontend after changing it: `cd frontend && npm install && npm run build`.
- Live development: run `python backend/run.py --no-browser` and `npm run dev` in
  `frontend/` side by side.
- Tests: `pip install pytest httpx2` then `python -m pytest backend/tests`.
- Set `BUDGET_FILE` to use a different workbook without changing settings.
