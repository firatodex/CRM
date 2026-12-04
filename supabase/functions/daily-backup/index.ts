// Daily backup Edge Function — exports every table in the public schema
// to a single JSON file in Supabase Storage (crm-backups bucket).
//
// Tables are discovered dynamically via the list_backup_tables() RPC
// (service_role only) rather than hardcoded, so any new table added later
// is automatically included with zero code changes here.
//
// Triggered by pg_cron once a day (see trigger_daily_backup() + cron.schedule
// in the migration). Protected by a shared secret header since verify_jwt
// is off (pg_net's call doesn't carry a user session JWT).

import { createClient } from "jsr:@supabase/supabase-js@2"

// The real secret lives only in the deployed copy of this function and in trigger_daily_backup()
// (it is not in git). Before redeploying from the repo, put the real value back here — or better,
// move it to Vault. Deploying this placeholder makes the nightly backup fail with 401.
const BACKUP_SECRET = "__BACKUP_SECRET_NOT_IN_REPO__"

Deno.serve(async (req) => {
  const authHeader = req.headers.get("x-backup-secret")
  if (authHeader !== BACKUP_SECRET) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 })
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  const supabase = createClient(supabaseUrl, serviceRoleKey)

  // Discover every table in the public schema dynamically, so new tables
  // added later are automatically backed up without editing this function.
  const { data: tableList, error: tableListError } = await supabase.rpc("list_backup_tables")
  if (tableListError || !tableList) {
    return new Response(
      JSON.stringify({ success: false, error: "Could not discover tables: " + tableListError?.message }),
      { status: 500 }
    )
  }
  const tables: string[] = (tableList as { table_name: string }[]).map((r) => r.table_name)

  const backup: Record<string, unknown> = {
    backed_up_at: new Date().toISOString(),
    tables: {},
  }

  const errors: string[] = []

  for (const table of tables) {
    let allRows: unknown[] = []
    let from = 0
    const batchSize = 1000
    while (true) {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .range(from, from + batchSize - 1)
      if (error) {
        errors.push(`${table}: ${error.message}`)
        break
      }
      if (!data || data.length === 0) break
      allRows = allRows.concat(data)
      if (data.length < batchSize) break
      from += batchSize
    }
    ;(backup.tables as Record<string, unknown>)[table] = allRows
  }

  const dateStr = new Date().toISOString().slice(0, 10)
  const fileName = `backup-${dateStr}.json`
  const fileContent = JSON.stringify(backup, null, 2)

  const { error: uploadError } = await supabase.storage
    .from("crm-backups")
    .upload(fileName, new Blob([fileContent], { type: "application/json" }), {
      upsert: true,
    })

  if (uploadError) {
    return new Response(JSON.stringify({ success: false, error: uploadError.message, partialErrors: errors }), { status: 500 })
  }

  const { data: existingFiles } = await supabase.storage.from("crm-backups").list()
  if (existingFiles) {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - 90)
    const toDelete = existingFiles
      .filter((f) => {
        const match = f.name.match(/^backup-(\d{4}-\d{2}-\d{2})\.json$/)
        if (!match) return false
        return new Date(match[1]) < cutoff
      })
      .map((f) => f.name)
    if (toDelete.length > 0) {
      await supabase.storage.from("crm-backups").remove(toDelete)
    }
  }

  return new Response(
    JSON.stringify({
      success: true,
      fileName,
      tablesIncluded: tables,
      rowCounts: Object.fromEntries(
        Object.entries(backup.tables as Record<string, unknown[]>).map(([k, v]) => [k, v.length])
      ),
      partialErrors: errors.length > 0 ? errors : undefined,
    }),
    { headers: { "Content-Type": "application/json" } }
  )
})
