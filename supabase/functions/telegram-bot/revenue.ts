// Revenue for a month (Telegram report + /status):
// value of deals closed that month + money actually RECEIVED that month on deals closed earlier
// (payments marked paid, paid_at in the month). Unpaid/due bills are NOT counted.
// Amounts are gross (incl. GST). Voided bills (amount 0) add nothing.
// deno-lint-ignore no-explicit-any
export async function revenueForMonth(supabase: any, month: string): Promise<number> {
  const [y, m] = month.split("-").map(Number);
  const IST = 5.5 * 60 * 60 * 1000;
  const start = new Date(Date.UTC(y, m - 1, 1) - IST).toISOString(); // 00:00 IST on the 1st
  const end = new Date(Date.UTC(y, m, 1) - IST).toISOString();
  const firstDay = `${month}-01`;
  const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);

  const [{ data: newDeals }, { data: received }] = await Promise.all([
    supabase.from("deals").select("id, deal_value").gte("created_at", start).lt("created_at", end),
    supabase.from("payments").select("deal_id, amount")
      .eq("paid", true).gt("amount", 0)
      .gte("paid_at", firstDay).lt("paid_at", nextMonth),
  ]);
  const newIds = new Set((newDeals || []).map((d: { id: string }) => d.id));
  const newValue = (newDeals || []).reduce((s: number, d: { deal_value: number }) => s + Number(d.deal_value || 0), 0);
  const receivedOnOlder = (received || [])
    .filter((p: { deal_id: string }) => !newIds.has(p.deal_id))
    .reduce((s: number, p: { amount: number }) => s + Number(p.amount || 0), 0);
  return newValue + receivedOnOlder;
}

/** Monthly revenue target shown in the Telegram report and /status (₹2L from Dec 2026, recurring model). */
export const MONTHLY_TARGET = 200000;
export const targetLabel = () => `₹${MONTHLY_TARGET / 100000}L`;
