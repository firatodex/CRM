// WhatsApp Cloud API for the Dyzen CRM. No AI anywhere.
// The access token lives in Vault ('wa_token'), set from CRM Settings and readable only here (service role).
// Number IDs live in app_settings.whatsapp: { phone_number_id, waba_id, display_number, graph_version }.
//
// Actions (POST JSON):
//   flush                                  -> send queued rows in wa_messages (no login needed; only sends what is already queued)
//   status            [signed-in user]     -> number name, quality rating, messaging limit
//   sync_templates    [signed-in user]     -> pull every template and its status from Meta into wa_templates
//   submit_template   [signed-in user] {id}-> submit one DRAFT/REJECTED template to Meta for approval
//   send              [signed-in user] {to, template, language?, params?, client_id?, to_name?} -> queue + send now
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "content-type": "application/json" } });
// deno-lint-ignore no-explicit-any
type Any = any;
class Err extends Error { constructor(m: string, public status = 400) { super(m); } }

export function normPhone(p: unknown): string | null {
  let d = String(p ?? "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = "91" + d;
  return /^\d{11,15}$/.test(d) ? d : null;
}
export function render(body: string, params: unknown[]): string {
  return body.replace(/\{\{(\d+)\}\}/g, (_m, n) => String(params[Number(n) - 1] ?? `{{${n}}}`));
}
export function countVars(body: string): number {
  const ns = [...body.matchAll(/\{\{(\d+)\}\}/g)].map(m => Number(m[1]));
  return ns.length ? Math.max(...ns) : 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "flush") return json(await flush(sb));
    await requireUser(sb, req);
    switch (body.action) {
      case "status": return json(await status(sb));
      case "sync_templates": return json(await syncTemplates(sb));
      case "submit_template": return json(await submitTemplate(sb, body.id));
      case "send": return json(await sendNow(sb, body));
      default: throw new Err("Unknown action");
    }
  } catch (e) {
    if (e instanceof Err) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: (e as Error)?.message || "Something went wrong" }, 500);
  }
});

async function requireUser(sb: Any, req: Request) {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) throw new Err("Please sign in", 401);
  const { data, error } = await sb.auth.getUser(jwt);
  if (error || !data?.user) throw new Err("Please sign in", 401);
}

async function cfg(sb: Any) {
  const { data: row } = await sb.from("app_settings").select("value").eq("key", "whatsapp").maybeSingle();
  const c = row?.value || {};
  const { data: token } = await sb.rpc("get_app_secret", { p_name: "wa_token" });
  if (!token) throw new Err("WhatsApp is not connected yet: paste the access token in Settings › WhatsApp.");
  if (!c.phone_number_id || !c.waba_id) throw new Err("Add the Phone number ID and WhatsApp Business Account ID in Settings › WhatsApp.");
  return { ...c, token: String(token), v: c.graph_version || "v23.0" };
}

async function graph(c: Any, path: string, init: RequestInit = {}) {
  const r = await fetch(`https://graph.facebook.com/${c.v}/${path}`, {
    ...init, headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) {
    const e = j.error || {};
    throw new Err(e.error_user_msg || e.message || `Meta returned ${r.status}`, r.status >= 500 ? 502 : 400);
  }
  return j;
}

async function status(sb: Any) {
  const c = await cfg(sb);
  const j = await graph(c, `${c.phone_number_id}?fields=display_phone_number,verified_name,quality_rating,messaging_limit_tier,name_status,code_verification_status`);
  return { ok: true, number: j.display_phone_number, name: j.verified_name, quality: j.quality_rating, limit: j.messaging_limit_tier, name_status: j.name_status };
}

async function syncTemplates(sb: Any) {
  const c = await cfg(sb);
  let url = `${c.waba_id}/message_templates?fields=id,name,status,category,language,rejected_reason,components&limit=200`;
  let n = 0;
  for (let page = 0; page < 10 && url; page++) {
    const j = await graph(c, url);
    for (const t of j.data || []) {
      const bodyC = (t.components || []).find((x: Any) => x.type === "BODY");
      const ex = bodyC?.example?.body_text?.[0] || [];
      const { data: existing } = await sb.from("wa_templates").select("id").eq("name", t.name).eq("language", t.language).maybeSingle();
      const row = { status: t.status, meta_id: t.id, category: t.category, reason: t.rejected_reason && t.rejected_reason !== "NONE" ? t.rejected_reason : null, updated_at: new Date().toISOString() };
      if (existing) await sb.from("wa_templates").update(row).eq("id", existing.id);
      else await sb.from("wa_templates").insert({ ...row, name: t.name, language: t.language, body: bodyC?.text || "(no text body)", example: ex, purpose: "Imported from Meta" });
      n++;
    }
    const next = j.paging?.next as string | undefined;
    url = next ? next.replace(/^https:\/\/graph\.facebook\.com\/v[\d.]+\//, "") : "";
  }
  return { ok: true, templates: n };
}

async function submitTemplate(sb: Any, id: unknown) {
  if (typeof id !== "string") throw new Err("Pick a template");
  const c = await cfg(sb);
  const { data: t } = await sb.from("wa_templates").select("*").eq("id", id).maybeSingle();
  if (!t) throw new Err("Template not found", 404);
  if (!["DRAFT", "REJECTED"].includes(t.status)) throw new Err(`This template is already ${t.status.toLowerCase()}.`);
  const nVars = countVars(t.body);
  const example = Array.isArray(t.example) ? t.example : [];
  if (example.length < nVars) throw new Err(`Add ${nVars} sample values (one per {{n}}) before submitting.`);
  const comp: Any = { type: "BODY", text: t.body };
  if (nVars) comp.example = { body_text: [example.slice(0, nVars).map(String)] };
  const payload = { name: t.name, language: t.language, category: t.category, components: [comp] };
  let j: Any;
  if (t.status === "REJECTED" && t.meta_id) {
    j = await graph(c, `${t.meta_id}`, { method: "POST", body: JSON.stringify({ components: [comp], category: t.category }) });
    j = { id: t.meta_id, status: "PENDING", ...j };
  } else {
    j = await graph(c, `${c.waba_id}/message_templates`, { method: "POST", body: JSON.stringify(payload) });
  }
  await sb.from("wa_templates").update({ status: j.status || "PENDING", meta_id: j.id || t.meta_id, reason: null, updated_at: new Date().toISOString() }).eq("id", id);
  return { ok: true, status: j.status || "PENDING" };
}

async function sendNow(sb: Any, b: Any) {
  const to = normPhone(b.to);
  if (!to) throw new Err("Enter a valid WhatsApp number");
  if (typeof b.template !== "string") throw new Err("Pick a template");
  const params = Array.isArray(b.params) ? b.params.map((x: unknown) => String(x ?? "").trim()) : [];
  const { data: row, error } = await sb.from("wa_messages").insert({
    to_phone: to, to_name: b.to_name || null, template: b.template, language: b.language || "en", params,
    client_id: b.client_id || null, source: "crm", status: "sending",
  }).select("*").single();
  if (error) throw error;
  const out = await deliver(sb, await cfg(sb), row);
  if (out.status === "failed") throw new Err(out.error || "Could not send");
  return { ok: true, wamid: out.wamid };
}

async function flush(sb: Any) {
  const { data: rows } = await sb.from("wa_messages").select("*").eq("status", "queued").order("created_at").limit(50);
  if (!rows?.length) return { ok: true, sent: 0 };
  let c: Any;
  try { c = await cfg(sb); } catch (e) {
    await sb.from("wa_messages").update({ status: "failed", error: (e as Error).message }).in("id", rows.map((r: Any) => r.id));
    return { ok: false, error: (e as Error).message };
  }
  let sent = 0;
  for (const r of rows) {
    const { data: claimed } = await sb.from("wa_messages").update({ status: "sending" }).eq("id", r.id).eq("status", "queued").select("id");
    if (!claimed?.length) continue;
    const out = await deliver(sb, c, r);
    if (out.status === "sent") sent++;
  }
  return { ok: true, sent };
}

async function deliver(sb: Any, c: Any, r: Any) {
  const { data: t } = await sb.from("wa_templates").select("body, status").eq("name", r.template).eq("language", r.language).maybeSingle();
  const params: string[] = Array.isArray(r.params) ? r.params.map(String) : [];
  const fail = async (msg: string) => {
    await sb.from("wa_messages").update({ status: "failed", error: msg }).eq("id", r.id);
    return { status: "failed", error: msg };
  };
  if (!t) return fail(`Template ${r.template} not found in the CRM`);
  if (t.status !== "APPROVED") return fail(`Template ${r.template} is ${String(t.status).toLowerCase()}, not approved yet`);
  const need = countVars(t.body);
  if (params.length < need || params.slice(0, need).some(p => !p)) return fail(`Template needs ${need} values`);
  const payload: Any = {
    messaging_product: "whatsapp", to: r.to_phone, type: "template",
    template: { name: r.template, language: { code: r.language } },
  };
  if (need) payload.template.components = [{ type: "body", parameters: params.slice(0, need).map(text => ({ type: "text", text })) }];
  try {
    const j = await graph(c, `${c.phone_number_id}/messages`, { method: "POST", body: JSON.stringify(payload) });
    const wamid = j.messages?.[0]?.id || null;
    const text = render(t.body, params);
    await sb.from("wa_messages").update({ status: "sent", wamid, rendered: text, sent_at: new Date().toISOString(), error: null }).eq("id", r.id);
    if (r.client_id) {
      await sb.from("contact_log").insert({
        client_id: r.client_id, contacted_at: new Date().toISOString(), method: "WhatsApp", progress: false,
        dialed_phone: r.to_phone.slice(-10), note: `[WhatsApp template · ${r.template}] ${text}`,
      });
    }
    return { status: "sent", wamid };
  } catch (e) {
    return fail((e as Error).message);
  }
}
