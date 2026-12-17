import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Plus, Repeat, X } from "lucide-react";
import { api, type Category, type Expense, type Income, type Meta } from "./api";
import { COLOR_CHOICES, Icon, IconBadge, ICONS, INCOME_COLORS, INCOME_ICONS } from "./icons";
import { currentMonth, monthLong, num, parseAmount, shiftMonth, todayISO } from "./format";

// ------------------------------------------------------------------ app context

type Ctx = {
  meta: Meta;
  version: number;
  refresh: () => Promise<void>;
  toast: (msg: string, kind?: "ok" | "error") => void;
  openExpense: (e?: Expense) => void;
  openIncome: (i?: Income) => void;
  month: string;
  setMonth: (m: string) => void;
};
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

/** Run a save and show its result as a toast. Returns true on success. */
export function useSaver() {
  const { toast, refresh } = useApp();
  return async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      await refresh();
      if (ok) toast(ok);
      return true;
    } catch (e) {
      toast((e as Error).message, "error");
      return false;
    }
  };
}

// ------------------------------------------------------------------ small pieces

export function Card({ children, className = "", style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return <section className={`card ${className}`} style={style}>{children}</section>;
}

export function CardHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="card-head">
      <div>
        <h3>{title}</h3>
        {sub && <p className="muted small">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function MonthSwitcher() {
  const { month, setMonth } = useApp();
  const isNow = month === currentMonth();
  return (
    <div className="month-switch">
      <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month"><ChevronLeft size={18} /></button>
      <span className="month-label">{monthLong(month)}</span>
      <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month"><ChevronRight size={18} /></button>
      {!isNow && <button className="chip-btn" onClick={() => setMonth(currentMonth())}>Today</button>}
    </div>
  );
}

export function Progress({ value, color }: { value: number; color?: string }) {
  const pct = Math.min(value, 100);
  const state = value >= 100 ? "over" : value >= 80 ? "warn" : "ok";
  return (
    <div className={`progress ${state}`}>
      <div className="progress-fill" style={{ width: `${pct}%`, background: state === "ok" ? color : undefined }} />
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={28} /></div>
      <h4>{title}</h4>
      <p className="muted">{text}</p>
      {action}
    </div>
  );
}

// ------------------------------------------------------------------ toast

export function Toasts({ items }: { items: { id: number; msg: string; kind: string }[] }) {
  return (
    <div className="toasts">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.kind === "ok" ? <Check size={16} /> : <X size={16} />}
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ modal

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ tag picker

type TagOption = { name: string; icon: string; color: string };

/**
 * Tappable tags for quick picking. When there are many options the rest
 * fold into a dropdown, so the form never gets crowded.
 */
export function TagPicker({ options, value, onChange, visible = 10, onAdd, addLabel }: {
  options: TagOption[]; value: string; onChange: (v: string) => void; visible?: number;
  onAdd?: () => void; addLabel?: string;
}) {
  const shown = useMemo(() => {
    const first = options.slice(0, visible);
    const chosen = options.find((o) => o.name === value);
    if (chosen && !first.includes(chosen)) first[first.length - 1] = chosen;
    return first;
  }, [options, value, visible]);
  const rest = options.filter((o) => !shown.includes(o));
  return (
    <div className="tags">
      {shown.map((o) => (
        <button
          type="button"
          key={o.name}
          className={`tag ${value === o.name ? "on" : ""}`}
          style={{ "--tag": o.color } as React.CSSProperties}
          onClick={() => onChange(o.name)}
        >
          <Icon name={o.icon} size={15} />
          {o.name}
        </button>
      ))}
      {rest.length > 0 && (
        <label className="tag more">
          <span>More</span>
          <ChevronDown size={14} />
          <select value="" onChange={(e) => e.target.value && onChange(e.target.value)}>
            <option value="">More…</option>
            {rest.map((o) => <option key={o.name} value={o.name}>{o.name}</option>)}
          </select>
        </label>
      )}
      {onAdd && (
        <button type="button" className="tag add" onClick={onAdd}><Plus size={14} />{addLabel ?? "New"}</button>
      )}
    </div>
  );
}

function AmountInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <div className="amount-input">
      <input
        inputMode="decimal"
        placeholder="0,00"
        value={value}
        style={{ width: `${Math.max(value.length, 4) + 1}ch` }}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
        onBlur={() => {
          const n = parseAmount(value);
          if (value && !Number.isNaN(n)) onChange(num(n));
        }}
      />
      <span>kr.</span>
    </div>
  );
}

// ------------------------------------------------------------------ expense form

export function ExpenseModal({ expense, onClose }: { expense?: Expense; onClose: () => void }) {
  const { meta, toast } = useApp();
  const save = useSaver();
  const [amount, setAmount] = useState(expense ? num(expense.amount) : "");
  const [date, setDate] = useState(expense?.date ?? todayISO());
  const [category, setCategory] = useState(expense?.category ?? "");
  const [payment, setPayment] = useState(expense?.payment_method ?? meta.payment_methods[0]?.name ?? "");
  const [note, setNote] = useState(expense?.note ?? "");
  const [repeat, setRepeat] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newCat, setNewCat] = useState(false);
  const [newPay, setNewPay] = useState(false);
  const another = useRef(false);

  const catOptions = meta.categories.map((c) => ({ name: c.name, icon: c.icon, color: c.color }));
  const payOptions = meta.payment_methods.map((p) => ({ name: p.name, icon: p.icon, color: "#6366F1" }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = parseAmount(amount);
    if (!(n > 0)) return toast("Enter an amount above 0", "error");
    if (!category) return toast("Pick a category", "error");
    setBusy(true);
    const body = { date, amount: n, category, payment_method: payment, note };
    const ok = await save(
      () => (expense ? api.editExpense(expense.id, body) : api.addExpense({ ...body, repeat_monthly: repeat })),
      expense ? "Expense updated" : `Saved ${num(n)} kr. for ${category}`,
    );
    setBusy(false);
    if (!ok) return;
    if (another.current) {
      setAmount(""); setNote(""); setRepeat(false); another.current = false;
    } else onClose();
  }

  return (
    <Modal title={expense ? "Edit expense" : "Add expense"} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <div className="field">
          <span className="label">Category</span>
          <TagPicker options={catOptions} value={category} onChange={setCategory} visible={9} onAdd={() => setNewCat(true)} addLabel="New category" />
        </div>
        <div className="row2">
          <label className="field">
            <span className="label">Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="field">
            <span className="label">Note</span>
            <input placeholder="e.g. Netto, lunch with Anna" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
          </label>
        </div>
        <div className="field">
          <span className="label">Paid with</span>
          <TagPicker options={payOptions} value={payment} onChange={setPayment} visible={6} onAdd={() => setNewPay(true)} addLabel="New" />
        </div>
        {!expense && (
          <label className="switch-row">
            <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
            <span className="switch" />
            <Repeat size={16} />
            <span>Repeat every month <span className="muted small">(good for rent and bills)</span></span>
          </label>
        )}
        <div className="modal-actions">
          {!expense && (
            <button type="submit" className="btn ghost" disabled={busy} onClick={() => (another.current = true)}>Save &amp; add another</button>
          )}
          <button type="submit" className="btn primary" disabled={busy}>{expense ? "Save changes" : "Save expense"}</button>
        </div>
      </form>
      {newCat && <CategoryModal onClose={(c) => { setNewCat(false); if (c) setCategory(c.name); }} />}
      {newPay && <PaymentModal onClose={(p) => { setNewPay(false); if (p) setPayment(p); }} />}
    </Modal>
  );
}

// ------------------------------------------------------------------ income form

export function IncomeModal({ income, onClose }: { income?: Income; onClose: () => void }) {
  const { meta, toast } = useApp();
  const save = useSaver();
  const [amount, setAmount] = useState(income ? num(income.amount) : "");
  const [date, setDate] = useState(income?.date ?? todayISO());
  const [type, setType] = useState(income?.type ?? "Salary");
  const [note, setNote] = useState(income?.note ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = parseAmount(amount);
    if (!(n > 0)) return toast("Enter an amount above 0", "error");
    setBusy(true);
    const body = { date, amount: n, type, note };
    const ok = await save(
      () => (income ? api.editIncome(income.id, body) : api.addIncome(body)),
      income ? "Income updated" : `Added ${num(n)} kr. ${type.toLowerCase()}`,
    );
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Modal title={income ? "Edit income" : "Add income"} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <AmountInput value={amount} onChange={setAmount} autoFocus />
        <div className="field">
          <span className="label">Type</span>
          <TagPicker
            options={meta.income_types.map((t) => ({ name: t, icon: INCOME_ICONS[t] ?? "coins", color: INCOME_COLORS[t] ?? "#6366F1" }))}
            value={type}
            onChange={setType}
          />
        </div>
        <div className="row2">
          <label className="field">
            <span className="label">Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="field">
            <span className="label">Note</span>
            <input placeholder="e.g. December salary" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
          </label>
        </div>
        <div className="modal-actions">
          <button type="submit" className="btn primary" disabled={busy}>{income ? "Save changes" : "Save income"}</button>
        </div>
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ category + payment method


export function CategoryModal({ category, onClose }: { category?: Category; onClose: (c?: Category) => void }) {
  const save = useSaver();
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState(category?.icon ?? "sparkles");
  const [color, setColor] = useState(category?.color ?? COLOR_CHOICES[0]);
  const [group, setGroup] = useState<"Need" | "Want">(category?.group ?? "Want");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const c = { name: name.trim(), icon, color, group };
    const ok = await save(
      () => (category ? api.editCategory(category.name, c) : api.addCategory(c)),
      category ? "Category updated" : `Added "${c.name}"`,
    );
    if (ok) onClose(c);
  }

  return (
    <Modal title={category ? "Edit category" : "New category"} onClose={() => onClose()}>
      <form onSubmit={submit} className="form">
        <div className="cat-preview">
          <IconBadge name={icon} color={color} size={52} />
          <input className="big-input" placeholder="Category name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} autoFocus />
        </div>
        <div className="field">
          <span className="label">Icon</span>
          <div className="icon-grid">
            {Object.keys(ICONS).map((k) => (
              <button type="button" key={k} className={`icon-pick ${icon === k ? "on" : ""}`} style={{ color: icon === k ? color : undefined }} onClick={() => setIcon(k)} aria-label={k}>
                <Icon name={k} size={18} />
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="label">Color</span>
          <div className="swatches">
            {COLOR_CHOICES.map((c) => (
              <button type="button" key={c} className={`swatch ${color === c ? "on" : ""}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />
            ))}
          </div>
        </div>
        <div className="field">
          <span className="label">Is this a need or a want? <span className="muted small">(used for the 50/30/20 view)</span></span>
          <div className="segmented">
            {(["Need", "Want"] as const).map((g) => (
              <button type="button" key={g} className={group === g ? "on" : ""} onClick={() => setGroup(g)}>{g}</button>
            ))}
          </div>
        </div>
        <div className="modal-actions">
          <button type="submit" className="btn primary">{category ? "Save changes" : "Add category"}</button>
        </div>
      </form>
    </Modal>
  );
}

const PAY_ICONS = ["credit-card", "smartphone", "banknote", "landmark", "wallet", "coins", "gift"];

export function PaymentModal({ onClose }: { onClose: (name?: string) => void }) {
  const save = useSaver();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("wallet");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const ok = await save(() => api.addPaymentMethod({ name: name.trim(), icon }), `Added "${name.trim()}"`);
    if (ok) onClose(name.trim());
  }
  return (
    <Modal title="New payment method" onClose={() => onClose()}>
      <form onSubmit={submit} className="form">
        <input className="big-input" placeholder="e.g. Credit card, Apple Pay" value={name} onChange={(e) => setName(e.target.value)} required maxLength={30} autoFocus />
        <div className="icon-grid">
          {PAY_ICONS.map((k) => (
            <button type="button" key={k} className={`icon-pick ${icon === k ? "on" : ""}`} onClick={() => setIcon(k)} aria-label={k}><Icon name={k} size={18} /></button>
          ))}
        </div>
        <div className="modal-actions"><button type="submit" className="btn primary">Add</button></div>
      </form>
    </Modal>
  );
}

