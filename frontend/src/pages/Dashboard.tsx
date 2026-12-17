import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Lightbulb, Plus, Wallet } from "lucide-react";
import { api, type Summary } from "../api";
import { Card, CardHead, Empty, MonthSwitcher, Progress, useApp } from "../components";
import { greeting, useLoad } from "../hooks";
import { Icon, IconBadge } from "../icons";
import { currentMonth, kr, krCompact, krRound, monthLong, relativeDay } from "../format";

export default function Dashboard() {
  const { month, openExpense, openIncome, meta } = useApp();
  const { data: s } = useLoad(() => api.summary(month), [month]);
  const catMeta = Object.fromEntries(meta.categories.map((c) => [c.name, c]));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{greeting()} 👋</p>
          <h1>{month === currentMonth() ? "Here's your month so far" : monthLong(month)}</h1>
        </div>
        <div className="head-actions">
          <MonthSwitcher />
          <button className="btn ghost" onClick={() => openIncome()}><Wallet size={17} />Add income</button>
          <button className="btn primary" onClick={() => openExpense()}><Plus size={17} />Add expense</button>
        </div>
      </header>

      {!s ? <div className="skeleton-grid" /> : (
        <>
          <div className="grid hero-grid">
            <HeroCard s={s} />
            <Stat label="Income" value={kr(s.income)} icon="briefcase" color="#6366F1"
              foot={s.income_by_type.length ? s.income_by_type.map((t) => t.name).join(", ") : "No income added yet"} />
            <Stat label="Saved" value={kr(s.savings)} icon="piggy-bank" color={s.savings >= 0 ? "#10B981" : "#EF4444"}
              foot={s.savings_rate != null ? `${s.savings_rate.toLocaleString("da-DK")}% of income` : "Add income to see savings"} />
            <Stat label="Daily average" value={kr(s.daily_average)} icon="flame" color="#F97316"
              foot={s.days_passed && month === currentMonth() ? `On track for ${krRound(s.projected)}` : `${s.transactions} expenses`} />
          </div>

          <Insights s={s} />

          <div className="grid two">
            <Card>
              <CardHead title="Where your money went" sub={`${s.transactions} expenses in ${monthLong(month)}`} />
              {s.spent === 0 ? (
                <Empty icon="sparkles" title="Nothing spent yet" text="Add your first expense and this chart comes to life." />
              ) : (
                <div className="donut-wrap">
                  <div className="donut">
                    <ResponsiveContainer width="100%" height={230}>
                      <PieChart>
                        <Pie data={s.categories.filter((c) => c.amount > 0)} dataKey="amount" nameKey="name"
                          innerRadius={72} outerRadius={105} paddingAngle={2} cornerRadius={6} stroke="none"
                          animationDuration={700}>
                          {s.categories.filter((c) => c.amount > 0).map((c) => <Cell key={c.name} fill={c.color} />)}
                        </Pie>
                        <Tooltip content={<MoneyTip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="donut-center">
                      <span className="muted small">Total</span>
                      <strong>{krRound(s.spent)}</strong>
                    </div>
                  </div>
                  <ul className="legend">
                    {s.categories.filter((c) => c.amount > 0).slice(0, 7).map((c) => (
                      <li key={c.name}>
                        <IconBadge name={c.icon} color={c.color} size={30} />
                        <span className="legend-name">{c.name}</span>
                        <span className="legend-pct muted">{Math.round((c.amount / s.spent) * 100)}%</span>
                        <strong>{krRound(c.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            <Card>
              <CardHead title="Daily spending" sub={`Average ${kr(s.daily_average)} a day`} />
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={s.daily.map((v, i) => ({ day: i + 1, amount: v }))} margin={{ top: 10, right: 6, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dailyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} interval={4} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} tickFormatter={krCompact} width={48} />
                  <Tooltip content={<MoneyTip prefix="Day " />} cursor={{ stroke: "var(--border-strong)" }} />
                  <Area type="monotone" dataKey="amount" stroke="var(--accent)" strokeWidth={2.5} fill="url(#dailyFill)" animationDuration={800} />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <div className="grid two">
            <Card>
              <CardHead title="Budget watch" sub={s.budget_total ? `${krRound(s.budget_total)} planned this month` : "Set limits on the Budgets page"}
                right={<a className="link" href="#/budgets">Manage</a>} />
              {s.categories.filter((c) => c.budget > 0).length === 0 ? (
                <Empty icon="target" title="No budgets yet" text="Give your categories a monthly limit and track them here."
                  action={<a className="btn ghost" href="#/budgets">Set budgets</a>} />
              ) : (
                <ul className="budget-list">
                  {s.categories.filter((c) => c.budget > 0).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0)).slice(0, 6).map((c) => (
                    <li key={c.name}>
                      <div className="budget-row">
                        <IconBadge name={c.icon} color={c.color} size={34} />
                        <div className="grow">
                          <div className="between">
                            <span>{c.name}</span>
                            <span className="small"><strong>{krRound(c.amount)}</strong> <span className="muted">of {krRound(c.budget)}</span></span>
                          </div>
                          <Progress value={c.percent ?? 0} color={c.color} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHead title="Recent expenses" right={<a className="link" href="#/expenses">See all</a>} />
              {s.recent.length === 0 ? (
                <Empty icon="receipt" title="No expenses yet" text="Tap “Add expense” or press N to log one." />
              ) : (
                <ul className="tx-list">
                  {s.recent.map((e) => {
                    const c = catMeta[e.category] ?? { icon: "circle-ellipsis", color: "#64748B" };
                    return (
                      <li key={e.id} onClick={() => openExpense(e)}>
                        <IconBadge name={c.icon} color={c.color} size={38} />
                        <div className="grow">
                          <strong>{e.note || e.category}</strong>
                          <span className="muted small">{e.category} · {relativeDay(e.date)}{e.payment_method ? ` · ${e.payment_method}` : ""}</span>
                        </div>
                        <span className="tx-amount">−{kr(e.amount)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function HeroCard({ s }: { s: Summary }) {
  const pct = s.budget_total ? Math.round((s.spent / s.budget_total) * 100) : null;
  const r = 52, circ = 2 * Math.PI * r;
  const shown = Math.min(pct ?? 0, 100);
  return (
    <div className="card hero">
      <div className="hero-text">
        <span className="hero-label">Spent in {monthLong(s.month)}</span>
        <strong className="hero-amount">{kr(s.spent)}</strong>
        {s.change_percent != null ? (
          <span className={`pill ${s.change_percent > 0 ? "up" : "down"}`}>
            {s.change_percent > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {Math.abs(s.change_percent).toLocaleString("da-DK")}% vs last month
          </span>
        ) : <span className="pill">First month of data</span>}
      </div>
      <div className="ring">
        <svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={r} className="ring-track" />
          <circle cx="60" cy="60" r={r} className={`ring-fill ${pct != null && pct >= 100 ? "over" : ""}`}
            strokeDasharray={circ} strokeDashoffset={circ * (1 - shown / 100)} />
        </svg>
        <div className="ring-center">
          {pct != null ? (<><strong>{pct}%</strong><span>{s.budget_left! >= 0 ? `${krRound(s.budget_left!)} left` : `${krRound(-s.budget_left!)} over`}</span></>)
            : (<><strong>–</strong><span>no budget</span></>)}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, icon, color, foot }: { label: string; value: string; icon: string; color: string; foot: string }) {
  return (
    <div className="card stat">
      <IconBadge name={icon} color={color} size={40} />
      <span className="muted small">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="muted tiny">{foot}</span>
    </div>
  );
}

function Insights({ s }: { s: Summary }) {
  const tips: { icon: string; text: string; tone: string }[] = [];
  const over = s.categories.filter((c) => c.percent != null && c.percent >= 100);
  const near = s.categories.filter((c) => c.percent != null && c.percent >= 80 && c.percent < 100);
  if (over.length) tips.push({ icon: "flame", tone: "bad", text: `${over.map((c) => c.name).join(", ")} ${over.length > 1 ? "are" : "is"} over budget.` });
  if (near.length) tips.push({ icon: "target", tone: "warn", text: `${near[0].name} has used ${Math.round(near[0].percent!)}% of its budget.` });
  const riser = s.categories.filter((c) => c.previous > 0 && c.amount > c.previous * 1.2 && c.amount - c.previous > 200)
    .sort((a, b) => (b.amount - b.previous) - (a.amount - a.previous))[0];
  if (riser) tips.push({ icon: "trending-up", tone: "warn", text: `${riser.name} is up ${krRound(riser.amount - riser.previous)} compared with last month.` });
  if (s.budget_total && s.projected > s.budget_total && s.month === currentMonth())
    tips.push({ icon: "sparkles", tone: "warn", text: `At this pace you'll spend about ${krRound(s.projected)}, ${krRound(s.projected - s.budget_total)} above your budget.` });
  if (s.savings_rate != null && s.savings_rate >= 20) tips.push({ icon: "piggy-bank", tone: "good", text: `Great job! You're saving ${Math.round(s.savings_rate)}% of your income this month.` });
  if (s.change_percent != null && s.change_percent < -5) tips.push({ icon: "sparkles", tone: "good", text: `You've spent ${Math.abs(Math.round(s.change_percent))}% less than last month.` });
  if (!tips.length) return null;
  return (
    <div className="insights">
      <span className="insights-label"><Lightbulb size={16} /> Insights</span>
      {tips.slice(0, 3).map((t, i) => (
        <span key={i} className={`insight ${t.tone}`}><Icon name={t.icon} size={15} />{t.text}</span>
      ))}
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function MoneyTip({ active, payload, label, prefix = "" }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      {label != null && <span className="muted small">{prefix}{label}</span>}
      {payload.map((p: { name: string; value: number; color?: string; payload?: { color?: string } }) => (
        <div key={p.name} className="tip-row">
          <i style={{ background: p.payload?.color ?? p.color }} />
          <span>{p.name === "amount" ? "Spent" : p.name}</span>
          <strong>{kr(p.value)}</strong>
        </div>
      ))}
    </div>
  );
}
