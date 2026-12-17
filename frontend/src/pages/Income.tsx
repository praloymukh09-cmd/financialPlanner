import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { api } from "../api";
import { Card, CardHead, Empty, MonthSwitcher, useApp, useSaver } from "../components";
import { useLoad } from "../hooks";
import { IconBadge, INCOME_COLORS, INCOME_ICONS } from "../icons";
import { kr, krRound, monthLong, relativeDay } from "../format";
import { MoneyTip } from "./Dashboard";

export default function IncomePage() {
  const { month, openIncome, meta } = useApp();
  const save = useSaver();
  const [confirm, setConfirm] = useState<number | null>(null);
  const { data } = useLoad(() => api.income(month), [month]);
  const { data: s } = useLoad(() => api.summary(month), [month]);
  const total = (data ?? []).reduce((a, i) => a + i.amount, 0);
  const byType = meta.income_types.map((t) => ({
    name: t, amount: (data ?? []).filter((i) => i.type === t).reduce((a, i) => a + i.amount, 0), color: INCOME_COLORS[t],
  }));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Income</p>
          <h1>{monthLong(month)}</h1>
        </div>
        <div className="head-actions">
          <MonthSwitcher />
          <button className="btn primary" onClick={() => openIncome()}><Plus size={17} />Add income</button>
        </div>
      </header>

      <div className="grid three">
        <div className="card stat">
          <IconBadge name="briefcase" color="#6366F1" />
          <span className="muted small">Total income</span>
          <strong className="stat-value">{kr(total)}</strong>
        </div>
        <div className="card stat">
          <IconBadge name="receipt" color="#F97316" />
          <span className="muted small">Spent</span>
          <strong className="stat-value">{kr(s?.spent ?? 0)}</strong>
        </div>
        <div className="card stat">
          <IconBadge name="piggy-bank" color={(s?.savings ?? 0) >= 0 ? "#10B981" : "#EF4444"} />
          <span className="muted small">Left to save</span>
          <strong className="stat-value">{kr(s?.savings ?? 0)}</strong>
        </div>
      </div>

      <div className="grid two">
        <Card>
          <CardHead title="Income by type" />
          <div className="donut-wrap">
            <div className="donut">
              <ResponsiveContainer width="100%" height={210}>
                <PieChart>
                  <Pie data={total ? byType.filter((t) => t.amount) : [{ name: "None", amount: 1, color: "var(--border)" }]}
                    dataKey="amount" nameKey="name" innerRadius={64} outerRadius={92} paddingAngle={2} cornerRadius={6} stroke="none">
                    {(total ? byType.filter((t) => t.amount) : [{ color: "var(--border)", name: "x" }]).map((t) => <Cell key={t.name} fill={t.color} />)}
                  </Pie>
                  {total > 0 && <Tooltip content={<MoneyTip />} />}
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center"><span className="muted small">Total</span><strong>{krRound(total)}</strong></div>
            </div>
            <ul className="legend">
              {byType.map((t) => (
                <li key={t.name}>
                  <IconBadge name={INCOME_ICONS[t.name]} color={t.color} size={30} />
                  <span className="legend-name">{t.name}</span>
                  <strong>{krRound(t.amount)}</strong>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card>
          <CardHead title="Income this month" />
          {data && data.length === 0 ? (
            <Empty icon="wallet" title="No income yet" text="Add your salary or other income to see how much you save."
              action={<button className="btn primary" onClick={() => openIncome()}><Plus size={16} />Add income</button>} />
          ) : (
            <ul className="tx-list">
              {(data ?? []).map((i) => (
                <li key={i.id} className="tx-row">
                  <IconBadge name={INCOME_ICONS[i.type] ?? "coins"} color={INCOME_COLORS[i.type] ?? "#6366F1"} size={38} />
                  <div className="grow" onClick={() => openIncome(i)}>
                    <strong>{i.note || i.type}</strong>
                    <span className="muted small">{i.type} · {relativeDay(i.date)}</span>
                  </div>
                  <span className="tx-amount plus">+{kr(i.amount)}</span>
                  {confirm === i.id ? (
                    <span className="confirm">
                      Delete?
                      <button className="btn danger sm" onClick={async () => { await save(() => api.deleteIncome(i.id), "Income deleted"); setConfirm(null); }}>Yes</button>
                      <button className="btn ghost sm" onClick={() => setConfirm(null)}>No</button>
                    </span>
                  ) : (
                    <span className="row-actions">
                      <button className="icon-btn sm" onClick={() => openIncome(i)} aria-label="Edit"><Pencil size={15} /></button>
                      <button className="icon-btn sm" onClick={() => setConfirm(i.id)} aria-label="Delete"><Trash2 size={15} /></button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
