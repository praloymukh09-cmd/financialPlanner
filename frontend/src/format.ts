const money = new Intl.NumberFormat("da-DK", { style: "currency", currency: "DKK" });
const moneyRound = new Intl.NumberFormat("da-DK", { style: "currency", currency: "DKK", maximumFractionDigits: 0 });
const plain = new Intl.NumberFormat("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 100.000,00 kr. */
export const kr = (v: number) => money.format(v);
/** 100.000 kr. */
export const krRound = (v: number) => moneyRound.format(v);
/** 1.234,50 (for inputs) */
export const num = (v: number) => plain.format(v);
/** 12,5 t. — for chart axes */
export const krCompact = (v: number) =>
  Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("da-DK", { maximumFractionDigits: 1 })}k` : String(Math.round(v));

/** Read "1.234,50", "1234,5" or "1234.50" as a number. */
export function parseAmount(text: string): number {
  let t = text.replace(/kr\.?/gi, "").replace(/\s/g, "").trim();
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const currentMonth = () => todayISO().slice(0, 7);

export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number);
  const total = y * 12 + (m - 1) + delta;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

export const monthLong = (key: string) =>
  new Date(`${key}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
export const monthShort = (key: string) =>
  new Date(`${key}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short" });
export const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

export function relativeDay(iso: string) {
  const t = todayISO();
  if (iso === t) return "Today";
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yISO = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
  if (iso === yISO) return "Yesterday";
  return dayLabel(iso);
}
