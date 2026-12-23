import { useEffect } from 'react'

/** Panel that slides up from the bottom of a phone screen. Tap outside or ✕ to close. */
export default function Sheet({ open, title, onClose, children, footer }) {
  useEffect(() => {
    if (!open) return
    const k = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="m-sheet-overlay" onClick={onClose}>
      <div className="m-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="m-sheet-grip" />
        <div className="m-sheet-head">
          <span className="m-sheet-title">{title}</span>
          <button className="m-sheet-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="m-sheet-body">{children}</div>
        {footer && <div className="m-sheet-foot">{footer}</div>}
      </div>
    </div>
  )
}
