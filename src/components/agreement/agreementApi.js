import { supabase } from '../../supabase'

// Calls the `agreements` edge function. The CRM's login token is attached automatically.
export async function agreementsFn(body) {
  const { data, error } = await supabase.functions.invoke('agreements', { body })
  if (error) {
    let msg = error.message
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error } catch { /* keep message */ }
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}
