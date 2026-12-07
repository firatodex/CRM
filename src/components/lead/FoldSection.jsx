import { useState } from 'react'

// A titled section of the lead form that can be folded away.
// When folded, a one-line summary shows what's inside so nothing feels hidden.
export function FoldSection({ title, summary, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`fold ${open ? 'fold-open' : ''}`}>
      <button type="button" className="fold-head" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <span className="fold-caret">{open ? '▾' : '▸'}</span>
        <span className="fold-title">{title}</span>
        {!open && summary && <span className="fold-summary">{summary}</span>}
      </button>
      {open && <div className="fold-body">{children}</div>}
    </section>
  )
}
