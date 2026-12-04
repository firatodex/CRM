import { createClient } from 'npm:@supabase/supabase-js@2';
// The real ingest token lives only in the deployed copy of this function (it is not in git).
// Before redeploying from the repo, put the real value back here — or better, move it to an
// edge-function secret / Vault like the Telegram token. Deploying this placeholder makes every request 403.
const TOKEN = '__INGEST_TOKEN_NOT_IN_REPO__';
const cors = { 'Access-Control-Allow-Origin': 'https://pmsuryaghar.gov.in', 'Access-Control-Allow-Headers': 'content-type, x-ingest-token', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.headers.get('x-ingest-token') !== TOKEN) return new Response('forbidden', { status: 403, headers: cors });
  const body = await req.json();
  const { snapshot_date, district, rows, target } = body;
  if (!snapshot_date || !Array.isArray(rows)) return new Response('bad', { status: 400, headers: cors });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let table: string, conflict: string, recs: any[];
  if (target === 'totals') {
    table = 'psg_epc_totals'; conflict = 'snapshot_date,vendor_id';
    recs = rows.map((r: any[]) => ({ snapshot_date, vendor_id: r[0], vendor_name: r[1] ?? '', contact_person: r[2], mobile: r[3], email: r[4], address: r[5], india_installs: r[6], india_capacity_kw: r[7], gujarat_installs: r[8], gujarat_capacity_kw: r[9], districts_active: r[10] }));
  } else {
    if (!district) return new Response('bad', { status: 400, headers: cors });
    table = 'psg_vendor_snapshots'; conflict = 'snapshot_date,district,vendor_id';
    recs = rows.map((r: any[]) => ({ snapshot_date, state: 'GUJARAT', district, vendor_id: r[0], vendor_name: r[1] ?? '', contact_person: r[2], mobile: r[3], email: r[4], address: r[5], nation_installs: r[6], nation_capacity_kw: r[7], state_installs: r[8], state_capacity_kw: r[9], district_installs: r[10], district_capacity_kw: r[11] }));
  }
  let n = 0;
  for (let i = 0; i < recs.length; i += 500) {
    const { error } = await sb.from(table).upsert(recs.slice(i, i + 500), { onConflict: conflict });
    if (error) return new Response(JSON.stringify({ error: error.message, n }), { status: 500, headers: cors });
    n += Math.min(500, recs.length - i);
  }
  return new Response(JSON.stringify({ ok: true, n }), { headers: { ...cors, 'content-type': 'application/json' } });
});
