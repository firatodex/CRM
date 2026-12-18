import { useState, useEffect } from 'react'
import { formatDateTime, formatPhoneDisplay, samePhone } from '../../utils'
import { supabase } from '../../supabase'

// ── Phone numbers for a lead: the main number plus other contact people ──────
// Every number gets the same row layout (name · role · number · remove), so the
// columns line up. The last dialed number gets a green edge and one caption below.
export const NUMBER_GRID = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 118px 22px 14px 14px', alignItems: 'center', columnGap: 10 }

export const cellInput = { width: '100%', minWidth: 0, border: 'none', background: 'transparent', fontFamily: 'var(--font)', padding: 0 }

// Copies the bare 10-digit number (no spaces / +91) so it pastes cleanly anywhere.
export function CopyNumber({ phone }) {
  const [copied, setCopied] = useState(false)
  if (!phone) return <span />
  const copy = async (e) => {
    e.stopPropagation()
    let d = phone.replace(/\D/g, '')
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
    else if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
    try { await navigator.clipboard.writeText(d) } catch {
      const t = document.createElement('textarea'); t.value = d; document.body.appendChild(t); t.select()
      document.execCommand('copy'); t.remove()
    }
    setCopied(true); setTimeout(() => setCopied(false), 1200)
  }
  return (
    <button type="button" onClick={copy} title={copied ? 'Copied' : 'Copy number'} aria-label="Copy number"
      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: copied ? 'var(--success)' : 'var(--text-muted)' }}>
      {copied ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
      )}
    </button>
  )
}

export function NumberRow({ name, role, phone, dialedLast, onDial, onRemove, editable, onEdit, onPhoneChange, onPhoneCommit }) {
  // Every number shows in two halves (tap to call); ✎ switches it to a text box.
  // onPhoneChange updates as you type; onPhoneCommit (optional) saves once you leave the box.
  const [editingPhone, setEditingPhone] = useState(false)
  const showPhoneInput = onPhoneChange && (editingPhone || !phone)
  return (
    <div style={{
      ...NUMBER_GRID, padding: '7px 10px', borderRadius: 6, marginBottom: 4,
      background: 'var(--bg-light)', border: '1px solid var(--border-light)',
      borderLeft: `3px solid ${dialedLast ? 'var(--success)' : 'var(--border-light)'}`,
    }}>
      <div style={{ minWidth: 0, lineHeight: 1.3 }}>
        {editable ? (
          <input value={name} onChange={e => onEdit('name', e.target.value)} placeholder="Name"
            style={{ ...cellInput, display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-dark)' }} />
        ) : (
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-dark)' }}>{name}</div>
        )}
        {editable ? (
          <input value={role} onChange={e => onEdit('designation', e.target.value)} placeholder="Add role"
            style={{ ...cellInput, display: 'block', fontSize: 11.5, color: 'var(--text-muted)' }} />
        ) : (
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{role}</div>
        )}
      </div>
      {showPhoneInput ? (
        <input value={phone || ''} onChange={e => onPhoneChange(e.target.value)} placeholder="Add number" inputMode="tel"
          aria-label={`Phone: ${name || 'contact'}`} autoFocus={editingPhone}
          onBlur={() => { setEditingPhone(false); onPhoneCommit?.(phone || '') }}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur() }}
          style={{ ...cellInput, fontSize: 13, color: 'var(--text-dark)', fontVariantNumeric: 'tabular-nums' }} />
      ) : phone ? (
        <a href={`tel:${phone.replace(/\s/g, '')}`} onClick={e => { e.stopPropagation(); onDial?.(phone) }}
          title="Tap to call"
          style={{ fontSize: 13, color: 'var(--link)', textDecoration: 'none', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', letterSpacing: '0.3px' }}>
          📞 {formatPhoneDisplay(phone)}
        </a>
      ) : <span />}
      <CopyNumber phone={phone} />
      {onPhoneChange && !showPhoneInput ? (
        <button type="button" onClick={() => setEditingPhone(true)} title="Edit number" aria-label={`Edit phone: ${name || 'contact'}`}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13, padding: 0 }}>✎</button>
      ) : <span />}
      {onRemove ? (
        <button onClick={onRemove} title="Remove"
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 14, padding: 0 }}>×</button>
      ) : <span />}
    </div>
  )
}

export function LeadContactsSection({ clientId, mainPhone, onMainPhoneChange, onContactsChange, lastDialed, lastDialedLabel, onDial }) {
  const [contacts, setContacts] = useState([])
  const [adding, setAdding]     = useState(false)
  const [newContact, setNewContact] = useState({ name: '', designation: '', phone: '' })

  useEffect(() => {
    supabase.from('lead_contacts').select('*')
      .eq('client_id', clientId).order('created_at')
      .then(({ data }) => setContacts(data || []))
  }, [clientId])

  useEffect(() => { onContactsChange?.(contacts) }, [contacts]) // eslint-disable-line react-hooks/exhaustive-deps

  async function addContact() {
    if (!newContact.name.trim()) return
    const { data } = await supabase.from('lead_contacts').insert({
      client_id: clientId,
      name: newContact.name.trim(),
      designation: newContact.designation.trim() || null,
      phone: newContact.phone.trim() || null,
    }).select().single()
    if (data) setContacts(prev => [...prev, data])
    setNewContact({ name: '', designation: '', phone: '' })
    setAdding(false)
  }

  async function deleteContact(id) {
    await supabase.from('lead_contacts').delete().eq('id', id)
    setContacts(prev => prev.filter(c => c.id !== id))
  }

  async function updateContact(id, field, value) {
    await supabase.from('lead_contacts').update({ [field]: value }).eq('id', id)
    setContacts(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c))
  }

  const isLast = phone => !!lastDialed && !!phone && samePhone(lastDialed.dialed_phone, phone)
  const addInput = { width: '100%', minWidth: 0, fontSize: 12, padding: '5px 7px', border: '1px solid var(--border)', borderRadius: 4, fontFamily: 'var(--font)' }

  return (
    <div style={{ marginBottom: 10, width: '100%' }}>
      {onMainPhoneChange ? (
        <NumberRow name="Main number" role="Primary" phone={mainPhone} dialedLast={isLast(mainPhone)} onDial={onDial} onPhoneChange={onMainPhoneChange} />
      ) : mainPhone && (
        <NumberRow name="Main number" role="Primary" phone={mainPhone} dialedLast={isLast(mainPhone)} onDial={onDial} />
      )}
      {contacts.map(c => (
        <NumberRow key={c.id} editable name={c.name} role={c.designation || ''} phone={c.phone}
          dialedLast={isLast(c.phone)} onDial={onDial}
          onEdit={(field, value) => updateContact(c.id, field, value)}
          onPhoneChange={value => setContacts(prev => prev.map(x => x.id === c.id ? { ...x, phone: value } : x))}
          onPhoneCommit={value => updateContact(c.id, 'phone', value.trim() || null)}
          onRemove={() => deleteContact(c.id)} />
      ))}
      {lastDialed && (
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '2px 0 6px 2px' }}>
          <span style={{ color: 'var(--success)', fontWeight: 700 }}>▍</span>Last dialed: {lastDialedLabel} · {formatDateTime(lastDialed.contacted_at)}
        </div>
      )}
      {adding ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1.2fr) auto', columnGap: 6, alignItems: 'center', paddingBottom: 4 }}>
          <input autoFocus value={newContact.name} onChange={e => setNewContact(p => ({ ...p, name: e.target.value }))} placeholder="Name *" style={addInput} />
          <input value={newContact.designation} onChange={e => setNewContact(p => ({ ...p, designation: e.target.value }))} placeholder="Role" style={addInput} />
          <input value={newContact.phone} onChange={e => setNewContact(p => ({ ...p, phone: e.target.value }))} placeholder="Phone" style={addInput}
            onKeyDown={e => { if (e.key === 'Enter') addContact(); if (e.key === 'Escape') setAdding(false) }} />
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="btn btn-primary btn-sm" onClick={addContact}>Add</button>
            <button onClick={() => setAdding(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 14 }}>×</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAdding(true)}
          style={{ fontSize: 12, color: 'var(--link)', background: 'none', border: 'none', cursor: 'pointer', padding: '2px 0' }}>
          + Add contact person
        </button>
      )}
    </div>
  )
}

// Which of the lead's numbers was dialed (shown when a lead has more than one number)
export function DialedPicker({ numbers, value, onChange }) {
  if (numbers.length < 2) return null
  return (
    <div style={{ marginTop: 10 }}>
      <label style={{ fontSize: 12, color: 'var(--text2)' }}>Number dialed</label>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(numbers.length, 3)}, minmax(0, 1fr))`, gap: 8, marginTop: 6 }}>
        {numbers.map(n => {
          const active = samePhone(value, n.phone)
          return (
            <button key={n.key} type="button" onClick={() => onChange(n.phone)} title={`${n.label} · ${n.phone}`}
              style={{
                textAlign: 'left', padding: '7px 10px', borderRadius: 8, cursor: 'pointer', minWidth: 0,
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? '#fff' : 'var(--text2)', fontFamily: 'var(--font)', transition: 'all 0.15s',
              }}>
              <div style={{ fontSize: 11.5, opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.label}</div>
              <div style={{ fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{formatPhoneDisplay(n.phone)}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
