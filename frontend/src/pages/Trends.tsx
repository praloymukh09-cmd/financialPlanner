import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import { Card, CardHead, Empty, useApp } from "../components";
import { useLoad } from "../hooks";
import { Icon, IconBadge } from "../icons";
import { currentMonth, kr, krCompact, krRound, monthLong, monthShort } from "../format";
import { MoneyTip } from "./Dashboard";

const axis = { tickLine: false, axisLine: false, tick: { fill: "var(--muted)", fontSize: 12 } } as const;

export default function Trends() {
  const { meta } = useApp();
  const [range, setRange] = useState(6);
  const { data: t } = useLoad(() => api.trends(range, currentMonth()), [range]);
  const [picked, setPicked] = useState<string[] | null>(null);
  const colors = Object.fromEntries(meta.categories.map((c) => [c.name, c.color]));

  const chosen = picked ?? (t?.categories.slice(0, 4).map((c) => c.name) ?? []);
  const rows = useMemo(() => (t?.months ?? []).map((m) => ({
    label: monthShort(m.month), month: m.month, Spent: m.spent, Income: m.income, Saved: m.savings,
    ...Object.fromEntries((t?.categories ?? []).map((c) => [c.name, m.categories[c.name] ?? 0])),
  })), [t]);
  const hasData = (t?.categories.length ?? 0) > 0;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Trends</p>
          <h1>How your spending moves</h1>
        </div>
        <div className="segmented">
          {[3, 6, 12].map((n) => <button key={n} className={range === n ? "on" : ""} onClick={() => setRange(n)}>{n} months</button>)}
        </div>
      </header>

      {!t ? null : !hasData ? (
        <Card><Empty icon="trending-up" title="Not enough data yet" text="Once you've logged expenses for a month or two, your trends show up here." /></Card>
      ) : (
        <>
          <div className="grid three">
            <div className="card stat">
              <IconBadge name="coins" color="#6366F1" />
              <span className="muted small">Average a month</span>
              <strong className="stat-value">{kr(t.average_spent)}</strong>
            </div>
            <div className="card stat">
              <IconBadge name="flame" color="#EF4444" />
              <span className="muted small">Highest month</span>
              <strong className="stat-value">{t.highest ? krRound(t.highest.spent) : "–"}</strong>
              <span className="muted tiny">{t.highest && monthLong(t.highest.month)}</span>
            </div>
            <div className="card stat">
              <IconBadge name="sparkles" color="#10B981" />
              <span className="muted small">Lowest month</span>
              <strong className="stat-value">{t.lowest ? krRound(t.lowest.spent) : "–"}</strong>
              <span className="muted tiny">{t.lowest && monthLong(t.lowest.month)}</span>
            </div>
          </div>

          <Card>
            <CardHead title="Income vs spending" sub="Bars show what you spent, the line shows what came in" />
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart data={rows} margin={{ top: 10, right: 10, left: -6, bottom: 0 }}>
                <defs>
                  <linearGradient id="barFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#818CF8" />
                    <stop offset="100%" stopColor="#6366F1" stopOpacity={0.7} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" {...axis} />
                <YAxis {...axis} tickFormatter={krCompact} width={54} />
                <Tooltip content={<MoneyTip />} cursor={{ fill: "var(--hover)" }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
                <Bar dataKey="Spent" fill="url(#barFill)" radius={[8, 8, 0, 0]} maxBarSize={44} />
                <Line dataKey="Income" stroke="#10B981" strokeWidth={3} dot={{ r: 4, strokeWidth: 0, fill: "#10B981" }} type="monotone" />
              </ComposedChart>
            </ResponsiveContainer>
          </Card>

          <div className="grid two">
            <Card>
              <CardHead title="Category mix by month" />
              <ResponsiveContainer width="100%" height={290}>
                <BarChart data={rows} margin={{ top: 10, right: 6, left: -6, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" {...axis} />
                  <YAxis {...axis} tickFormatter={krCompact} width={54} />
                  <Tooltip content={<MoneyTip />} cursor={{ fill: "var(--hover)" }} />
                  {t.categories.map((c, i) => (
                    <Bar key={c.name} dataKey={c.name} stackId="a" fill={c.color} maxBarSize={44}
                      radius={i === t.categories.length - 1 ? [8, 8, 0, 0] : [0, 0, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </Card>

            <Card>
              <CardHead title="Category trend" sub="Pick categories to compare" />
              <div className="tags compact">
                {t.categories.map((c) => {
                  const on = chosen.includes(c.name);
                  return (
                    <button key={c.name} className={`tag ${on ? "on" : ""}`} style={{ "--tag": c.color } as React.CSSProperties}
                      onClick={() => setPicked(on ? chosen.filter((n) => n !== c.name) : [...chosen, c.name])}>
                      <Icon name={c.icon} size={14} />{c.name}
                    </button>
                  );
                })}
              </div>
              <ResponsiveContainer width="100%" height={230}>
                <LineChart data={rows} margin={{ top: 10, right: 10, left: -6, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" {...axis} />
                  <YAxis {...axis} tickFormatter={krCompact} width={54} />
                  <Tooltip content={<MoneyTip />} />
                  {chosen.map((n) => (
                    <Line key={n} dataKey={n} stroke={colors[n] ?? "#64748B"} strokeWidth={2.5} type="monotone" dot={{ r: 3, strokeWidth: 0, fill: colors[n] }} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <Card>
            <CardHead title="Monthly average by category" sub={`Over the last ${range} months`} />
            <ul className="avg-list">
              {t.categories.map((c) => (
                <li key={c.name}>
                  <IconBadge name={c.icon} color={c.color} size={34} />
                  <span className="grow">{c.name}</span>
                  <div className="avg-bar"><span style={{ width: `${(c.average / t.categories[0].average) * 100}%`, background: c.color }} /></div>
                  <strong>{krRound(c.average)}</strong>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
