export type Category = { name: string; icon: string; color: string; group: "Need" | "Want" };
export type PaymentMethod = { name: string; icon: string };
export type Expense = {
  id: number; date: string; amount: number; category: string;
  payment_method: string; note: string; recurring_id: number | null;
};
export type Income = { id: number; date: string; amount: number; type: string; note: string };
export type Meta = {
  categories: Category[]; payment_methods: PaymentMethod[]; income_types: string[];
  budgets: Record<string, number>; months: string[]; data_path: string;
};
export type CategoryStat = {
  name: string; icon: string; color: string; group: string; amount: number;
  previous: number; budget: number; percent: number | null;
};
export type Summary = {
  month: string; spent: number; income: number; savings: number; savings_rate: number | null;
  previous_spent: number; change_percent: number | null; budget_total: number;
  budget_left: number | null; transactions: number; daily: number[]; days_passed: number;
  daily_average: number; projected: number; categories: CategoryStat[];
  by_payment: { name: string; amount: number }[];
  income_by_type: { name: string; amount: number }[];
  split: { needs: number; wants: number; savings: number; income: number };
  recent: Expense[];
};
export type Trends = {
  months: { month: string; spent: number; income: number; savings: number; categories: Record<string, number> }[];
  average_spent: number;
  highest: { month: string; spent: number } | null;
  lowest: { month: string; spent: number } | null;
  categories: { name: string; total: number; average: number; color: string; icon: string }[];
};
export type Suggestion = { category: string; average: number; suggested: number; current: number; months_with_data: number };
export type Recurring = { id: number; category: string; amount: number; day: number; payment_method: string; note: string };

export class ApiError extends Error {}

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let msg = `Something went wrong (${res.status})`;
    try {
      const j = await res.json();
      if (typeof j.detail === "string") msg = j.detail;
      else if (Array.isArray(j.detail)) msg = j.detail.map((d: { msg: string }) => d.msg).join(", ");
    } catch { /* keep default */ }
    throw new ApiError(msg);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const enc = encodeURIComponent;
export const api = {
  meta: () => call<Meta>("GET", "/api/meta"),
  summary: (month: string) => call<Summary>("GET", `/api/summary?month=${month}`),
  trends: (months: number, end: string) => call<Trends>("GET", `/api/trends?months=${months}&end=${end}`),
  expenses: (p: { month?: string; category?: string; q?: string }) => {
    const qs = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]);
    return call<Expense[]>("GET", `/api/expenses?${qs}`);
  },
  addExpense: (b: Omit<Expense, "id" | "recurring_id"> & { repeat_monthly: boolean }) => call<Expense>("POST", "/api/expenses", b),
  editExpense: (id: number, b: Omit<Expense, "id" | "recurring_id">) => call<Expense>("PUT", `/api/expenses/${id}`, b),
  deleteExpense: (id: number) => call<void>("DELETE", `/api/expenses/${id}`),
  income: (month?: string) => call<Income[]>("GET", `/api/income${month ? `?month=${month}` : ""}`),
  addIncome: (b: Omit<Income, "id">) => call<Income>("POST", "/api/income", b),
  editIncome: (id: number, b: Omit<Income, "id">) => call<Income>("PUT", `/api/income/${id}`, b),
  deleteIncome: (id: number) => call<void>("DELETE", `/api/income/${id}`),
  addCategory: (c: Category) => call<Category>("POST", "/api/categories", c),
  editCategory: (name: string, c: Category) => call<Category>("PUT", `/api/categories/${enc(name)}`, c),
  deleteCategory: (name: string) => call<void>("DELETE", `/api/categories/${enc(name)}`),
  addPaymentMethod: (p: PaymentMethod) => call<PaymentMethod>("POST", "/api/payment-methods", p),
  deletePaymentMethod: (name: string) => call<void>("DELETE", `/api/payment-methods/${enc(name)}`),
  budgets: (month: string) => call<{ budgets: Record<string, number>; suggestions: Suggestion[]; summary: Summary }>("GET", `/api/budgets?month=${month}`),
  saveBudgets: (budgets: Record<string, number>) => call<Record<string, number>>("PUT", "/api/budgets", { budgets }),
  recurring: () => call<Recurring[]>("GET", "/api/recurring"),
  stopRecurring: (id: number) => call<void>("DELETE", `/api/recurring/${id}`),
  saveSettings: (data_path: string) => call<{ data_path: string }>("PUT", "/api/settings", { data_path }),
};
