// Client agreements: send the signing link, serve the public signing page, record the
// finger signature, make the signed PDF, email it and ping Telegram.
// Actions (POST JSON):
//   send       {agreement_id, base_url}  — CRM user only (Authorization: Bearer <user JWT>)
//   test_email {to}                      — CRM user only
//   view       {token}                   — public: the client's link
//   sign       {token, name, signature, agree: true} — public
// verify_jwt is off (the signing page has no login); this function checks the user itself.
import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";
import { telegramToken } from "../_shared/tg.ts";

const CHAT_ID = "933636460";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

// deno-lint-ignore no-explicit-any
type Any = any;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let body: Any;
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }

  try {
    switch (body.action) {
      case "view": return await view(sb, body);
      case "sign": return await sign(sb, body, req);
      case "send": return (await isUser(sb, req)) ? await send(sb, body) : json({ error: "login required" }, 401);
      case "test_email": return (await isUser(sb, req)) ? await testEmail(sb, body) : json({ error: "login required" }, 401);
      default: return json({ error: "unknown action" }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message || "failed" }, 500);
  }
});

async function isUser(sb: Any, req: Request) {
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return false;
  const { data, error } = await sb.auth.getUser(jwt);
  return !error && !!data?.user?.id;
}

async function settings(sb: Any) {
  const { data } = await sb.from("app_settings").select("key, value");
  const out: Record<string, Any> = {};
  for (const r of data || []) out[r.key] = r.value;
  return out;
}

async function byToken(sb: Any, token: string) {
  if (!token || typeof token !== "string" || token.length < 20) return null;
  const { data } = await sb.from("agreements").select("*").eq("token", token).maybeSingle();
  return data;
}

function publicStatus(a: Any) {
  if (a.status === "signed") return "signed";
  if (a.status === "cancelled") return "cancelled";
  if (a.status !== "sent") return "not_sent";
  if (a.expires_at && new Date(a.expires_at) < new Date()) return "expired";
  return "open";
}

// ── public: view ──────────────────────────────────────────────
async function view(sb: Any, { token }: Any) {
  const a = await byToken(sb, token);
  if (!a) return json({ error: "This link is not valid." }, 404);
  const status = publicStatus(a);
  if (status === "not_sent") return json({ error: "This link is not valid." }, 404);
  if (status === "open" && !a.viewed_at) await sb.from("agreements").update({ viewed_at: new Date().toISOString() }).eq("id", a.id);
  const signed = status === "signed";
  return json({
    status, version: a.version, content: status === "cancelled" ? null : a.content,
    expires_at: a.expires_at,
    signed_at: signed ? a.signed_at : null, signer_name: signed ? a.signer_name : null,
    signature_png: signed ? a.signature_png : null, doc_hash: signed ? a.doc_hash : null,
  });
}

// ── public: sign ──────────────────────────────────────────────
async function sign(sb: Any, { token, name, signature, agree }: Any, req: Request) {
  const a = await byToken(sb, token);
  if (!a) return json({ error: "This link is not valid." }, 404);
  const status = publicStatus(a);
  if (status === "signed") return json({ error: "This agreement is already signed." }, 409);
  if (status !== "open") return json({ error: status === "expired" ? "This link has expired. Please ask Dyzen for a new one." : "This agreement is no longer open for signing." }, 409);
  const signerName = String(name || "").trim();
  if (agree !== true) return json({ error: "Please tick the box to agree." }, 400);
  if (signerName.length < 2 || signerName.length > 100) return json({ error: "Please type your full name." }, 400);
  if (typeof signature !== "string" || !signature.startsWith("data:image/png;base64,") || signature.length > 400_000)
    return json({ error: "Please sign in the box." }, 400);

  const docHash = await sha256(canonical(a.content));
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null;
  const ua = (req.headers.get("user-agent") || "").slice(0, 300);
  const signedAt = new Date().toISOString();
  const { data: updated, error } = await sb.from("agreements").update({
    status: "signed", signed_at: signedAt, signer_name: signerName, signature_png: signature,
    signer_ip: ip, signer_user_agent: ua, doc_hash: docHash,
  }).eq("id", a.id).eq("status", "sent").select().single();
  if (error || !updated) return json({ error: "Could not save the signature. Please try again." }, 500);

  const warnings: string[] = [];
  let pdf: Uint8Array | null = null;
  try {
    pdf = await buildPdf(updated);
    const path = `${updated.client_id}/${updated.id}-v${updated.version}.pdf`;
    const up = await sb.storage.from("agreements").upload(path, pdf, { contentType: "application/pdf", upsert: true });
    if (up.error) throw up.error;
    await sb.from("agreements").update({ pdf_path: path }).eq("id", updated.id);
  } catch (e) { warnings.push("pdf: " + (e as Error).message); console.error(e); }

  const s = await settings(sb);
  const c = updated.content || {};
  const who = c.client?.company || c.client?.name || "Client";
  const fileName = `Dyzen_Agreement_${who.replace(/[^A-Za-z0-9]+/g, "_")}_v${updated.version}.pdf`;
  const to = [c.client?.email, s.email?.copy_to].filter((x: string) => x && /@/.test(x));
  if (to.length) {
    const r = await sendEmail(s, {
      to, subject: `Signed: ${c.title || "Agreement"} — ${who}`,
      html: `<p>Dear ${esc(signerName)},</p><p>Thank you. Your signed agreement with ${esc(c.company?.name || "Dyzen")} is attached for your records.</p>` +
        `<p>Signed on ${esc(fmtIST(signedAt))}.</p><p>— ${esc(c.company?.name || "Dyzen")}</p>`,
      attachment: pdf ? { name: fileName, base64: b64(pdf) } : null,
    });
    if (r) warnings.push("email: " + r);
  }
  await telegram(sb, `✍️ ${who} signed the agreement (v${updated.version})\nSigned by ${signerName}, ${fmtIST(signedAt)}`)
    .catch((e) => warnings.push("telegram: " + (e as Error).message));
  if (warnings.length) console.warn(warnings);
  return json({ ok: true, signed_at: signedAt, doc_hash: docHash });
}

// ── CRM: send ─────────────────────────────────────────────────
async function send(sb: Any, { agreement_id, base_url }: Any) {
  const { data: a } = await sb.from("agreements").select("*").eq("id", agreement_id).maybeSingle();
  if (!a) return json({ error: "Agreement not found" }, 404);
  if (a.status === "signed" || a.status === "cancelled") return json({ error: `Agreement is ${a.status}` }, 409);
  if (!/^https?:\/\/[^\s/]+$/.test(String(base_url || ""))) return json({ error: "bad base_url" }, 400);
  const s = await settings(sb);
  const days = Number(s.agreement_defaults?.link_valid_days) || 14;
  const now = new Date();
  const patch: Any = { expires_at: new Date(now.getTime() + days * 86400_000).toISOString() };
  if (a.status === "draft") Object.assign(patch, { status: "sent", sent_at: now.toISOString() });
  const link = `${base_url}/agree/${a.token}`;
  const c = a.content || {};
  const email = c.client?.email && /@/.test(c.client.email) ? c.client.email : null;
  let emailError: string | null = null;
  if (email) {
    const company = c.company?.name || "Dyzen";
    emailError = await sendEmail(s, {
      to: [email], subject: `Please review and sign: ${c.title || "Agreement"} — ${company}`,
      html: `<p>Dear ${esc(c.client?.name || "Sir/Madam")},</p>` +
        `<p>Please read the scope of work and terms for <b>${esc(c.product || "your project")}</b> and sign online. It takes about two minutes and works on your phone.</p>` +
        `<p><a href="${link}" style="display:inline-block;background:#16a34a;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Read and sign</a></p>` +
        `<p style="color:#666;font-size:13px">Or open this link: ${link}<br>The link is valid for ${days} days.</p><p>— ${esc(company)}</p>`,
    });
    if (!emailError) patch.emailed_to = email;
  }
  const { error } = await sb.from("agreements").update(patch).eq("id", a.id);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, link, emailed: !!email && !emailError, email_error: email ? emailError : "Client has no email address", days });
}

async function testEmail(sb: Any, { to }: Any) {
  if (!/@/.test(String(to || ""))) return json({ error: "Enter an email address" }, 400);
  const err = await sendEmail(await settings(sb), {
    to: [to], subject: "Test email from your CRM", html: "<p>Email sending from the CRM works.</p>",
  });
  return err ? json({ error: err }, 502) : json({ ok: true });
}

// ── email (Resend or ZeptoMail) ───────────────────────────────
async function sendEmail(s: Any, m: { to: string[]; subject: string; html: string; attachment?: { name: string; base64: string } | null }): Promise<string | null> {
  const cfg = s.email || {};
  if (!cfg.from_email) return "Email not set up (Settings → Email: from address)";
  const sbKey = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: key } = await sbKey.rpc("get_app_secret", { p_name: "email_api_key" });
  if (!key) return "Email not set up (Settings → Email: API key)";
  const fromName = cfg.from_name || "Dyzen";
  let res: Response;
  if (cfg.provider === "zeptomail") {
    res = await fetch("https://api.zeptomail.in/v1.1/email", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json",
        authorization: /^Zoho-enczapikey /i.test(key) ? key : `Zoho-enczapikey ${key}` },
      body: JSON.stringify({
        from: { address: cfg.from_email, name: fromName },
        to: m.to.map((a) => ({ email_address: { address: a } })),
        subject: m.subject, htmlbody: m.html,
        ...(m.attachment ? { attachments: [{ content: m.attachment.base64, mime_type: "application/pdf", name: m.attachment.name }] } : {}),
      }),
    });
  } else {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        from: `${fromName} <${cfg.from_email}>`, to: m.to, subject: m.subject, html: m.html,
        ...(m.attachment ? { attachments: [{ filename: m.attachment.name, content: m.attachment.base64 }] } : {}),
      }),
    });
  }
  if (res.ok) return null;
  const t = await res.text().catch(() => "");
  return `${cfg.provider || "resend"} ${res.status}: ${t.slice(0, 300)}`;
}

async function telegram(sb: Any, text: string) {
  const token = await telegramToken(sb);
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: CHAT_ID, text }),
  });
}

// ── helpers ───────────────────────────────────────────────────
function canonical(v: Any): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canonical(v[k])).join(",") + "}";
}
async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function b64(u: Uint8Array) {
  let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
function fmtIST(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " IST";
}
function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
// Standard PDF fonts only cover Latin-1: map common symbols, replace the rest.
function pdfText(s: string) {
  return String(s ?? "").replace(/₹/g, "Rs. ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-").replace(/…/g, "...").replace(/•/g, "-").replace(/→/g, "->").replace(/\t/g, "  ")
    .replace(/[^\n\x20-\x7E\xA0-\xFF]/g, "?");
}

async function buildPdf(a: Any): Promise<Uint8Array> {
  const c = a.content || {};
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 50, maxW = W - 2 * M;
  let page = doc.addPage([W, H]);
  let y = H - M;
  const newPage = () => { page = doc.addPage([W, H]); y = H - M; };
  const ensure = (h: number) => { if (y - h < M + 20) newPage(); };
  const wrap = (text: string, f: Any, size: number, width: number) => {
    const out: string[] = [];
    for (const para of pdfText(text).split("\n")) {
      if (!para.trim()) { out.push(""); continue; }
      let line = "";
      for (const word of para.split(/\s+/)) {
        const t = line ? line + " " + word : word;
        if (f.widthOfTextAtSize(t, size) <= width) line = t;
        else { if (line) out.push(line); line = word; }
      }
      out.push(line);
    }
    return out;
  };
  const text = (t: string, o: { size?: number; f?: Any; indent?: number; color?: Any; gap?: number } = {}) => {
    const size = o.size ?? 10, f = o.f ?? font, indent = o.indent ?? 0;
    for (const line of wrap(t, f, size, maxW - indent)) {
      ensure(size + 4);
      if (line) page.drawText(line, { x: M + indent, y: y - size, size, font: f, color: o.color ?? rgb(0.1, 0.1, 0.1) });
      y -= size + 4;
    }
    y -= o.gap ?? 0;
  };
  const heading = (t: string) => { y -= 6; ensure(30); text(t, { size: 12, f: bold, gap: 2 }); };
  const bullets = (items: string[]) => (items || []).forEach((it) => {
    const lines = wrap(it, font, 10, maxW - 14);
    lines.forEach((l, i) => { ensure(14); if (i === 0) page.drawText("-", { x: M + 2, y: y - 10, size: 10, font }); page.drawText(l, { x: M + 14, y: y - 10, size: 10, font }); y -= 14; });
  });

  const co = c.company || {}, cl = c.client || {};
  text(co.name || "Dyzen", { size: 16, f: bold });
  text([co.address, co.gstin && `GSTIN ${co.gstin}`, co.phone, co.email, co.website].filter(Boolean).join("  |  "), { size: 9, color: rgb(0.35, 0.35, 0.35), gap: 8 });
  text(`${c.title || "Scope of Work & Service Agreement"} (version ${a.version})`, { size: 14, f: bold });
  text(`Prepared on ${fmtDate(c.prepared_on)}`, { size: 9, color: rgb(0.35, 0.35, 0.35), gap: 4 });

  heading("Client");
  text([cl.company, cl.name && `Contact: ${cl.name}`, cl.phone && `Phone: ${cl.phone}`, cl.email && `Email: ${cl.email}`, cl.gstin && `GSTIN: ${cl.gstin}`, cl.address && `Address: ${cl.address}`].filter(Boolean).join("\n"));
  heading(`What ${co.name || "Dyzen"} provides${c.product ? ` - ${c.product}` : ""}`);
  bullets(c.provides);
  heading("What the client provides");
  bullets(c.client_duties);
  heading("Delivery and support");
  bullets([
    `Go-live target: ${fmtDate(c.go_live_date)}`,
    `Changes window after delivery: ${c.changes_days ?? 30} days`,
    `Support period after delivery: ${c.support_days ?? 90} days`,
  ]);
  heading("Commercials");
  (c.commercials || []).forEach((r: Any) => text(`${r.label}: ${r.value}`));
  if (c.notes) { heading("Notes"); text(c.notes); }
  heading(`Terms and conditions (version ${c.terms?.version ?? "-"})`);
  text(c.terms?.text || "", { size: 9 });

  heading("Acceptance");
  text(`Signed electronically by ${a.signer_name} on ${fmtIST(a.signed_at)}.`);
  if (a.signature_png) {
    try {
      const img = await doc.embedPng(Uint8Array.from(atob(a.signature_png.split(",")[1]), (ch) => ch.charCodeAt(0)));
      const scale = Math.min(200 / img.width, 80 / img.height, 1);
      ensure(img.height * scale + 10);
      page.drawImage(img, { x: M, y: y - img.height * scale, width: img.width * scale, height: img.height * scale });
      y -= img.height * scale + 6;
    } catch (_) { /* signature image unreadable: the record keeps it */ }
  }
  text(`For ${co.name || "Dyzen"}: ${[co.signatory_name, co.signatory_title].filter(Boolean).join(", ") || "-"}`, { gap: 6 });
  text(`Record: agreement ${a.id}, IP ${a.signer_ip || "-"}, device ${a.signer_user_agent || "-"}`, { size: 7.5, color: rgb(0.4, 0.4, 0.4) });
  text(`Document fingerprint (SHA-256 of the agreed content): ${a.doc_hash}`, { size: 7.5, color: rgb(0.4, 0.4, 0.4) });

  const pages = doc.getPages();
  pages.forEach((p, i) => p.drawText(`Page ${i + 1} of ${pages.length}`, { x: W - M - 60, y: 25, size: 8, font, color: rgb(0.5, 0.5, 0.5) }));
  return await doc.save();
}
