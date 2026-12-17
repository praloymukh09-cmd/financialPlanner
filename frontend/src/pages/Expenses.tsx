import { useMemo, useState } from "react";
import { Pencil, Plus, Repeat, Search, Trash2, X } from "lucide-react";
import { api, type Expense } from "../api";
import { Card, CardHead, Empty, MonthSwitcher, useApp, useSaver } from "../components";
import { useLoad } from "../hooks";
import { IconBadge } from "../icons";
import { kr, monthLong, relativeDay } from "../format";

export default function Expenses() {
  const { month, meta, openExpense } = useApp();
  const save = useSaver();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [allTime, setAllTime] = useState(false);
  const [confirm, setConfirm] = useState<number | null>(null);
  const { data } = useLoad(() => api.expenses({ month: allTime ? undefined : month, category, q }), [month, category, q, allTime]);
  const { data: recurring } = useLoad(api.recurring, []);
  const catMeta = Object.fromEntries(meta.categories.map((c) => [c.name, c]));

  const groups = useMemo(() => {
    const out: { date: string; items: Expense[]; total: number }[] = [];
    for (const e of data ?? []) {
      const last = out[out.length - 1];
      if (last && last.date === e.date) { last.items.push(e); last.total += e.amount; }
      else out.push({ date: e.date, items: [e], total: e.amount });
    }
    return out;
  }, [data]);
  const total = (data ?? []).reduce((a, e) => a + e.amount, 0);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Expenses</p>
          <h1>{allTime ? "All expenses" : monthLong(month)}</h1>
        </div>
        <div className="head-actions">
          {!allTime && <MonthSwitcher />}
          <button className="btn primary" onClick={() => openExpense()}><Plus size={17} />Add expense</button>
        </div>
      </header>

      <Card className="filters">
        <label className="search">
          <Search size={17} />
          <input placeholder="Search notes, categories, payment…" value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button className="icon-btn sm" onClick={() => setQ("")} aria-label="Clear"><X size={14} /></button>}
        </label>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {meta.categories.map((c) => <option key={c.name}>{c.name}</option>)}
        </select>
        <div className="segmented">
          <button className={!allTime ? "on" : ""} onClick={() => setAllTime(false)}>This month</button>
          <button className={allTime ? "on" : ""} onClick={() => setAllTime(true)}>All time</button>
        </div>
        <div className="filter-total">
          <span className="muted small">{data?.length ?? 0} expenses</span>
          <strong>{kr(total)}</strong>
        </div>
      </Card>

      {data && data.length === 0 ? (
        <Card><Empty icon="receipt" title="No expenses found" text={q || category ? "Try a different search or category." : "Nothing logged for this month yet."}
          action={<button className="btn primary" onClick={() => openExpense()}><Plus size={16} />Add expense</button>} /></Card>
      ) : (
        <div className="day-groups">
          {groups.map((g) => (
            <Card key={g.date} className="day-card">
              <div className="day-head">
                <strong>{relativeDay(g.date)}</strong>
                <span className="muted small">{kr(g.total)}</span>
              </div>
              <ul className="tx-list">
                {g.items.map((e) => {
                  const c = catMeta[e.category] ?? { icon: "circle-ellipsis", color: "#64748B" };
                  return (
                    <li key={e.id} className="tx-row">
                      <IconBadge name={c.icon} color={c.color} size={38} />
                      <div className="grow" onClick={() => openExpense(e)}>
                        <strong>{e.note || e.category}</strong>
                        <span className="muted small">
                          <span className="dot" style={{ background: c.color }} />{e.category}
                          {e.payment_method && ` · ${e.payment_method}`}
                          {e.recurring_id && <> · <Repeat size={12} /> monthly</>}
                        </span>
                      </div>
                      <span className="tx-amount">−{kr(e.amount)}</span>
                      {confirm === e.id ? (
                        <span className="confirm">
                          Delete?
                          <button className="btn danger sm" onClick={async () => { await save(() => api.deleteExpense(e.id), "Expense deleted"); setConfirm(null); }}>Yes</button>
                          <button className="btn ghost sm" onClick={() => setConfirm(null)}>No</button>
                        </span>
                      ) : (
                        <span className="row-actions">
                          <button className="icon-btn sm" onClick={() => openExpense(e)} aria-label="Edit"><Pencil size={15} /></button>
                          <button className="icon-btn sm" onClick={() => setConfirm(e.id)} aria-label="Delete"><Trash2 size={15} /></button>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}

      {recurring && recurring.length > 0 && (
        <Card>
          <CardHead title="Monthly repeating expenses" sub="These are added automatically on their day each month" />
          <ul className="tx-list">
            {recurring.map((r) => {
              const c = catMeta[r.category] ?? { icon: "circle-ellipsis", color: "#64748B" };
              return (
                <li key={r.id} className="tx-row">
                  <IconBadge name={c.icon} color={c.color} size={38} />
                  <div className="grow">
                    <strong>{r.note || r.category}</strong>
                    <span className="muted small">Day {r.day} every month · {r.category}{r.payment_method && ` · ${r.payment_method}`}</span>
                  </div>
                  <span className="tx-amount">{kr(r.amount)}</span>
                  <button className="btn ghost sm" onClick={() => save(() => api.stopRecurring(r.id), "Stopped repeating")}>Stop</button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
