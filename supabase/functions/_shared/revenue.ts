// Revenue for a month (Telegram report + /status). Same rule as src/utils/revenue.js:
//   One-time deals:  FULL deal price in the month the deal was closed (created_at, IST).
//   Recurring deals: only money actually RECEIVED that month (paid, amount > 0, paid_at in the month).
// Unpaid bills never count. Voided bills (amount 0) add nothing. Amounts are gross (incl. GST).
// deno-lint-ignore no-explicit-any
export async function revenueForMonth(supabase: any, month: string): Promise<number> {
  const [y, m] = month.split("-").map(Number);
  const IST = 5.5 * 60 * 60 * 1000;
  const start = new Date(Date.UTC(y, m - 1, 1) - IST).toISOString(); // 00:00 IST on the 1st
  const end = new Date(Date.UTC(y, m, 1) - IST).toISOString();
  const firstDay = `${month}-01`;
  const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);

  const [{ data: newDeals }, { data: recurring }, { data: received }] = await Promise.all([
    supabase.from("deals").select("id, deal_value, pricing_model").gte("created_at", start).lt("created_at", end),
    supabase.from("deals").select("id").eq("pricing_model", "recurring"),
    supabase.from("payments").select("deal_id, amount")
      .eq("paid", true).gt("amount", 0)
      .gte("paid_at", firstDay).lt("paid_at", nextMonth),
  ]);
  const oneTime = (newDeals || [])
    .filter((d: { pricing_model: string | null }) => d.pricing_model !== "recurring")
    .reduce((s: number, d: { deal_value: number }) => s + Number(d.deal_value || 0), 0);
  const recurringIds = new Set((recurring || []).map((d: { id: string }) => d.id));
  const recurringReceived = (received || [])
    .filter((p: { deal_id: string }) => recurringIds.has(p.deal_id))
    .reduce((s: number, p: { amount: number }) => s + Number(p.amount || 0), 0);
  return oneTime + recurringReceived;
}

/** Monthly revenue target shown in the Telegram report and /status (₹2L from Dec 2026, recurring model). */
export const MONTHLY_TARGET = 200000;
export const targetLabel = () => `₹${MONTHLY_TARGET / 100000}L`;
