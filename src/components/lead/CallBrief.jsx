import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { openerText } from '../../utils/callBrief'

// Shown above a lead before the first real conversation: the opener Kasoti picked
// for this lead, and what the Investigator found about the company. Read-only.
export function CallBrief({ client }) {
  const [trial, setTrial] = useState(null)
  const [research, setResearch] = useState(null)

  useEffect(() => {
    let cancelled = false
    const first = data => (Array.isArray(data) ? data[0] : data) || null
    supabase.from('kasoti_trials').select('outcome, kasoti_openers(code, line)').eq('client_id', client.id)
      .then(({ data, error }) => { if (!cancelled && !error) setTrial(first(data)) })
    supabase.from('lead_research').select('*').eq('client_id', client.id)
      .then(({ data, error }) => { if (!cancelled && !error) setResearch(first(data)) })
    return () => { cancelled = true }
  }, [client.id])

  const opener = trial && !trial.outcome ? trial.kasoti_openers : null
  const found = research && research.match !== 'not_found' ? research : null
  if (!opener && !found) return null
  const facts = (found?.facts || []).filter(f => f?.text)

  return (
    <div className="call-brief">
      {opener && (
        <div className="call-brief-opener">
          <span className="call-brief-label">Open with</span>
          <strong>“{openerText(opener.line, client.company || client.name)}”</strong>
        </div>
      )}
      {found && (
        <div className="call-brief-research">
          {found.match === 'likely' && <div className="call-brief-unsure">Probably this company: check before you rely on it</div>}
          {found.decision_maker && <div><span className="call-brief-label">Ask for</span> <strong>{found.decision_maker}</strong></div>}
          {found.headline && <div>{found.headline}</div>}
          {found.hook && <div><span className="call-brief-label">After the opener</span> {found.hook}</div>}
          {facts.length > 0 && (
            <details>
              <summary>{facts.length} fact{facts.length === 1 ? '' : 's'} with sources</summary>
              <ul>
                {facts.map((f, i) => (
                  <li key={i}>{f.text}{/^https?:\/\//.test(f.url || '') && <> <a href={f.url} target="_blank" rel="noreferrer">source</a></>}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
