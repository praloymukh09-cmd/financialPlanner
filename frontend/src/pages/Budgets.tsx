import { useEffect, useState } from "react";
import { Save, WandSparkles } from "lucide-react";
import { api } from "../api";
import { Card, CardHead, MonthSwitcher, Progress, useApp, useSaver } from "../components";
import { useLoad } from "../hooks";
import { IconBadge } from "../icons";
import { kr, krRound, num, parseAmount } from "../format";

export default function Budgets() {
  const { month, meta } = useApp();
  const save = useSaver();
  const { data } = useLoad(() => api.budgets(month), [month]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (data && !dirty) setDraft(Object.fromEntries(meta.categories.map((c) => [c.name, data.budgets[c.name] ? num(data.budgets[c.name]) : ""])));
  }, [data, meta.categories, dirty]);

  if (!data) return <div className="page" />;
  const s = data.summary;
  const spentBy = Object.fromEntries(s.categories.map((c) => [c.name, c.amount]));
  const sugBy = Object.fromEntries(data.suggestions.map((x) => [x.category, x]));
  const values = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v ? parseAmount(v) || 0 : 0]));
  const plannedTotal = Object.values(values).reduce((a, b) => a + b, 0);
  const hasSuggestions = data.suggestions.some((x) => x.suggested > 0);

  const set = (k: string, v: string) => { setDraft((d) => ({ ...d, [k]: v })); setDirty(true); };
  const applyAll = () => {
    setDraft((d) => ({ ...d, ...Object.fromEntries(data.suggestions.filter((x) => x.suggested > 0).map((x) => [x.category, num(x.suggested)])) }));
    setDirty(true);
  };
  const submit = async () => {
    if (await save(() => api.saveBudgets(values), "Budgets saved")) setDirty(false);
  };

  // 50/30/20
  const income = s.split.income;
  const split = [
    { key: "Needs", target: 50, value: s.split.needs, color: "#6366F1", hint: "Rent, bills, groceries, transport" },
    { key: "Wants", target: 30, value: s.split.wants, color: "#EC4899", hint: "Eating out, shopping, fun" },
    { key: "Savings", target: 20, value: s.split.savings, color: "#10B981", hint: "What's left after spending" },
  ];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Budgets</p>
          <h1>Plan your month</h1>
        </div>
        <div className="head-actions">
          <MonthSwitcher />
          {hasSuggestions && <button className="btn ghost" onClick={applyAll}><WandSparkles size={17} />Use all suggestions</button>}
          <button className="btn primary" onClick={submit} disabled={!dirty}><Save size={17} />{dirty ? "Save budgets" : "Saved"}</button>
        </div>
      </header>

      <div className="grid two">
        <Card className="budget-total">
          <CardHead title="Total monthly budget" sub="Your limits apply to every month" />
          <div className="big-numbers">
            <div><span className="muted small">Planned</span><strong>{kr(plannedTotal)}</strong></div>
            <div><span className="muted small">Spent this month</span><strong>{kr(s.spent)}</strong></div>
            <div><span className="muted small">{plannedTotal - s.spent >= 0 ? "Left" : "Over"}</span>
              <strong className={plannedTotal - s.spent >= 0 ? "good" : "bad"}>{kr(Math.abs(plannedTotal - s.spent))}</strong></div>
          </div>
          {plannedTotal > 0 && <Progress value={(s.spent / plannedTotal) * 100} color="var(--accent)" />}
          {income > 0 && plannedTotal > income && <p className="note warn">Your planned budget is higher than this month's income ({krRound(income)}).</p>}
        </Card>

        <Card>
          <CardHead title="50/30/20 check" sub={income ? "A simple rule of thumb: 50% needs, 30% wants, 20% savings" : "Add this month's income to see the split"} />
          <ul className="split-list">
            {split.map((x) => {
              const pct = income ? (x.value / income) * 100 : 0;
              return (
                <li key={x.key}>
                  <div className="between">
                    <span><strong>{x.key}</strong> <span className="muted small">{x.hint}</span></span>
                    <span className="small"><strong>{Math.round(pct)}%</strong> <span className="muted">/ {x.target}%</span></span>
                  </div>
                  <div className="split-bar">
                    <span style={{ width: `${Math.min(pct, 100)}%`, background: x.color }} />
                    <i style={{ left: `${x.target}%` }} />
                  </div>
                  <span className="muted tiny">{kr(x.value)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHead title="Limits by category" sub="Suggestions use your average from the last 3 months. Wants get a 10% trim to help you save." />
        <ul className="budget-edit">
          {meta.categories.map((c) => {
            const limit = values[c.name] ?? 0;
            const spent = spentBy[c.name] ?? 0;
            const sug = sugBy[c.name];
            return (
              <li key={c.name}>
                <IconBadge name={c.icon} color={c.color} size={40} />
                <div className="be-name">
                  <strong>{c.name}</strong>
                  <span className="muted tiny">{c.group} · spent {krRound(spent)}</span>
                </div>
                <div className="be-progress">
                  {limit > 0 ? <><Progress value={(spent / limit) * 100} color={c.color} /><span className="muted tiny">{Math.round((spent / limit) * 100)}% used</span></>
                    : <span className="muted tiny">No limit</span>}
                </div>
                <div className="be-sug">
                  {sug && sug.suggested > 0 && Math.abs(sug.suggested - limit) > 0.5 && (
                    <button className="chip-btn" onClick={() => set(c.name, num(sug.suggested))} title={`Average ${kr(sug.average)}`}>
                      <WandSparkles size={13} /> {krRound(sug.suggested)}
                    </button>
                  )}
                </div>
                <div className="amount-input sm">
                  <input inputMode="decimal" placeholder="0" value={draft[c.name] ?? ""}
                    onChange={(e) => set(c.name, e.target.value.replace(/[^\d.,]/g, ""))}
                    onBlur={() => { const n = parseAmount(draft[c.name] ?? ""); if (draft[c.name] && !Number.isNaN(n)) set(c.name, num(n)); }} />
                  <span>kr.</span>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
