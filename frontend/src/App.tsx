import { useCallback, useEffect, useState } from "react";
import { LayoutDashboard, Moon, PiggyBank, Plus, Receipt, Settings as SettingsIcon, Sun, Target, TrendingUp, Wallet } from "lucide-react";
import { api, type Expense, type Income, type Meta } from "./api";
import { AppCtx, ExpenseModal, IncomeModal, Toasts } from "./components";
import { currentMonth } from "./format";
import Dashboard from "./pages/Dashboard";
import Expenses from "./pages/Expenses";
import IncomePage from "./pages/Income";
import Trends from "./pages/Trends";
import Budgets from "./pages/Budgets";
import Settings from "./pages/Settings";

const PAGES = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, el: Dashboard },
  { id: "expenses", label: "Expenses", icon: Receipt, el: Expenses },
  { id: "income", label: "Income", icon: Wallet, el: IncomePage },
  { id: "trends", label: "Trends", icon: TrendingUp, el: Trends },
  { id: "budgets", label: "Budgets", icon: Target, el: Budgets },
  { id: "settings", label: "Settings", icon: SettingsIcon, el: Settings },
] as const;

const pageFromHash = () => PAGES.find((p) => `#/${p.id}` === window.location.hash)?.id ?? "dashboard";

export default function App() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState<string>(pageFromHash);
  const [month, setMonth] = useState(currentMonth());
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: string }[]>([]);
  const [expenseModal, setExpenseModal] = useState<{ e?: Expense } | null>(null);
  const [incomeModal, setIncomeModal] = useState<{ i?: Income } | null>(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") ??
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    const onHash = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setMeta(await api.meta());
      setError(null);
      setVersion((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const toast = useCallback((msg: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3000);
  }, []);

  // Quick keyboard shortcut: press N anywhere to add an expense.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.key.toLowerCase() === "n" && !e.ctrlKey && !e.metaKey && !["INPUT", "TEXTAREA", "SELECT"].includes(tag) && !expenseModal && !incomeModal) {
        e.preventDefault();
        setExpenseModal({});
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expenseModal, incomeModal]);

  if (!meta) {
    return (
      <div className="boot">
        <div className="logo-mark big"><PiggyBank size={34} /></div>
        {error ? <><h2>Can't open your budget file</h2><p className="muted">{error}</p><button className="btn primary" onClick={refresh}>Try again</button></> : <p className="muted">Loading your budget…</p>}
      </div>
    );
  }

  const Page = PAGES.find((p) => p.id === page)!.el;
  const go = (id: string) => { window.location.hash = `/${id}`; setPage(id); };

  return (
    <AppCtx.Provider value={{
      meta, version, refresh, toast, month, setMonth,
      openExpense: (e) => setExpenseModal({ e }),
      openIncome: (i) => setIncomeModal({ i }),
    }}>
      <div className="bg-orbs" aria-hidden><span /><span /><span /></div>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            <div className="logo-mark"><PiggyBank size={20} /></div>
            <div>
              <strong>Budget</strong>
              <span>Planner</span>
            </div>
          </div>
          <button className="btn primary add-main" onClick={() => setExpenseModal({})}>
            <Plus size={18} /> Add expense
          </button>
          <nav>
            {PAGES.map((p) => (
              <button key={p.id} className={`nav-item ${page === p.id ? "active" : ""}`} onClick={() => go(p.id)}>
                <p.icon size={19} />
                <span>{p.label}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-foot">
            <button className="theme-toggle" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </button>
            <p className="muted tiny">Tip: press <kbd>N</kbd> to add an expense</p>
          </div>
        </aside>
        <main className="main" key={page}>
          <Page />
        </main>
      </div>
      <button className="fab" onClick={() => setExpenseModal({})} aria-label="Add expense"><Plus size={24} /></button>
      {expenseModal && <ExpenseModal expense={expenseModal.e} onClose={() => setExpenseModal(null)} />}
      {incomeModal && <IncomeModal income={incomeModal.i} onClose={() => setIncomeModal(null)} />}
      <Toasts items={toasts} />
    </AppCtx.Provider>
  );
}
