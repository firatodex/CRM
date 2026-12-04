// money-ingest: accepts bank SMS text or a short line like "eggs 269 P" and saves it to money_txns.
// Auth: header "x-key" (or ?key=) must match the secret whose SHA-256 is stored in money_settings.
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });

async function sha256(s: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const num = (s: string) => {
  const m = s.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k|l|lakh)?\b/i);
  if (!m) return null;
  let v = parseFloat(m[1]);
  if (m[2]) v *= /k/i.test(m[2]) ? 1e3 : 1e5;
  return Math.round(v * 100) / 100;
};

const PERSONAL: [RegExp, string][] = [
  [/rent/i, "Rent"], [/grocer|egg|milk|vegetable|sabzi|dmart|blinkit|zepto|flour|atta|dairy/i, "Groceries"],
  [/lunch|dinner|breakfast|food|swiggy|zomato|restaurant|pizza|burger|tea|chai|coffee|snack/i, "Eating out"],
  [/petrol|fuel|diesel|uber|ola|rapido|auto|train|irctc|bus|parking|toll/i, "Fuel & transport"],
  [/recharge|jio|airtel|bill|electric|light bill|wifi|laundry|gas/i, "Bills & recharge"],
  [/medic|doctor|pharma|chemist|hospital|lens|health/i, "Health"], [/emi|loan/i, "EMI & loans"],
  [/movie|cinema|netflix|game/i, "Entertainment"], [/amazon|flipkart|cloth|shoe|shopping|heater/i, "Shopping"],
  [/family|mom|mother|sister|brother|ammi|papa/i, "Family"],
];
const BUSINESS: [RegExp, string][] = [
  [/gst|tax/i, "GST & taxes"], [/salary|dev|developer|harsh|staff/i, "Salaries"],
  [/ads?\b|meta|facebook|marketing|google ads/i, "Ads & marketing"],
  [/hosting|domain|vercel|supabase|software|subscription|claude|tool/i, "Software & tools"],
  [/sim|recharge|internet|phone|wifi/i, "Phone & internet"], [/petrol|fuel|travel|train|uber|ola|site visit/i, "Travel & fuel"],
  [/client|meeting/i, "Client meetings"], [/rent|workspace|office/i, "Office"],
];
const guess = (text: string, list: [RegExp, string][]) => (list.find(([r]) => r.test(text)) || [null, "Other"])[1];

// ---- short line from WhatsApp / shortcut: "eggs 269 P", "hosting 2500 B sister's card", "paid sister's card bill 12000"
function parseLine(line: string) {
  const amount = num(line);
  if (!amount) return null;
  const t = " " + line.toLowerCase() + " ";
  const mode = /sister/.test(t) && !/bill/.test(t) ? "Sister's card" : /\bcash\b/.test(t) ? "Cash" : /\b(bank|neft|imps)\b/.test(t) ? "Bank" : "UPI";
  const note = line.replace(/₹|rs\.?/gi, "").replace(/(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|l)?\b/i, "")
    .replace(/(^|\s)(b|p)(?=\s|$)/gi, " ").replace(/\b(business|personal|cash|upi|bank|sister'?s? card)\b/gi, "").replace(/\s+/g, " ").trim();
  if (/card bill/.test(t)) return { kind: "transfer", purpose: "business", amount, category: "Paid sister's card bill", mode: "UPI", note: "Sister's card bill", status: "ok" };
  if (/\bdeep\b/.test(t) && !/\s[bp]\s/.test(t)) {
    const recv = /(sent me|received|got|from deep|deep sent|deep gave|help)/.test(t);
    return { kind: "transfer", purpose: "business", amount, category: recv ? "Received from Deep" : "Paid to Deep", mode, note: note || "Deep", status: "ok" };
  }
  const income = /\b(received|got|income|credited|sold)\b/.test(t);
  const b = /\s(b|business)\s/.test(t), p = /\s(p|personal)\s/.test(t);
  const purpose = b ? "business" : "personal";
  const kind = income ? "income" : "expense";
  const category = kind === "income" ? (purpose === "business" ? "Other" : (/scrap/.test(t) ? "Scrap sale" : "Other"))
    : guess(t, purpose === "business" ? BUSINESS : PERSONAL);
  return { kind, purpose, amount, category, mode, note: note || category, status: b || p ? "ok" : "unsorted" };
}

// ---- bank / UPI SMS
function parseSms(sms: string) {
  const t = sms.replace(/\s+/g, " ");
  if (/\botp\b|one time password|verification code/i.test(t)) return null;
  const debit = /(debited|spent|sent|paid|withdrawn|purchase|dr\b|deducted)/i.test(t);
  const credit = /(credited|received|deposited|cr\b)/i.test(t);
  if (!debit && !credit) return null;
  const am = t.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i) || t.match(/([\d,]+\.\d{2})/);
  if (!am) return null;
  const amount = parseFloat(am[1].replace(/,/g, ""));
  if (!amount) return null;
  const kind = debit && !(credit && /credited to your|has been credited/i.test(t)) ? "expense" : "income";
  const end = "(?=\\s+(?:on|ref|refno|upi|via|avl|a\\/c|dated|not)\\b|\\.|$)";
  const toRe = new RegExp("(?:\\bto|\\bat|towards|trf to)\\s+(?:vpa\\s+)?(?!your\\b)([A-Za-z0-9@._&' -]{3,40}?)" + end, "i");
  const fromRe = new RegExp("(?:\\bfrom|\\bby)\\s+(?:upi\\s+from\\s+|vpa\\s+)?(?!(?:upi|your|a\\/c)\\b)([A-Za-z0-9@._&' -]{3,40}?)" + end, "i");
  const who = (kind === "expense" ? (t.match(toRe)?.[1] || t.match(fromRe)?.[1]) : (t.match(fromRe)?.[1] || t.match(toRe)?.[1])) || "Bank SMS";
  const note = who.trim().replace(/@.*/, "").slice(0, 60);
  const category = kind === "expense" ? guess(note, PERSONAL) : "Other";
  return { kind, purpose: "personal", amount, category, mode: "UPI", note, status: "unsorted" };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const url = new URL(req.url);
  const key = req.headers.get("x-key") || url.searchParams.get("key") || "";
  const { data: s } = await db.from("money_settings").select("value").eq("key", "ingest_key_sha256").single();
  if (!key || !s || (await sha256(key)) !== s.value) return json({ error: "unauthorized" }, 401);

  let body: Record<string, string> = {};
  const raw = await req.text();
  try { body = JSON.parse(raw); } catch { body = { text: raw }; }
  const sms = body.sms || body.message || (body.text && /(debited|credited|a\/c|acct|upi ref|avl bal)/i.test(body.text) ? body.text : "");
  const line = body.line || (!sms ? body.text : "");
  const src = (sms ? "sms" : (body.source || "whatsapp")).slice(0, 20);
  const input = (sms || line || "").trim().slice(0, 1000);
  if (!input) return json({ error: "empty" }, 400);

  const parsed = sms ? parseSms(input) : parseLine(input);
  if (!parsed) return json({ ok: true, skipped: true, reason: "not a transaction" });
  const hash = await sha256(src + "|" + input + (sms ? "" : "|" + Date.now()));
  const row = { ...parsed, date: body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : today(), source: src, raw: input, raw_hash: hash };
  const { data, error } = await db.from("money_txns").upsert(row, { onConflict: "raw_hash", ignoreDuplicates: true }).select().maybeSingle();
  if (error) return json({ error: error.message }, 500);
  if (!data) return json({ ok: true, duplicate: true });
  const r = data as Record<string, unknown>;
  const reply = `Saved: ${r.kind === "income" ? "+" : r.kind === "transfer" ? "↔" : "−"}₹${r.amount} · ${r.note} · ${r.category}` +
    (r.status === "unsorted" ? " · tap B/P in the app" : ` · ${r.purpose === "business" ? "Business" : "Personal"}`);
  return json({ ok: true, reply, entry: data });
});
