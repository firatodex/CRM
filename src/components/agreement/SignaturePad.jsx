import { useRef, useEffect, useState } from 'react'

// Finger / mouse signature on a canvas. onChange(dataUrl | null).
export function SignaturePad({ onChange, height = 180 }) {
  const ref = useRef(null)
  const drawing = useRef(false)
  const last = useRef(null)
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    const c = ref.current
    const ratio = window.devicePixelRatio || 1
    const w = c.offsetWidth
    c.width = w * ratio; c.height = height * ratio
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#212C40'
  }, [height])

  const pos = e => {
    const r = ref.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const down = e => {
    e.preventDefault()
    ref.current.setPointerCapture?.(e.pointerId)
    drawing.current = true; last.current = pos(e)
  }
  const move = e => {
    if (!drawing.current) return
    e.preventDefault()
    const p = pos(e), ctx = ref.current.getContext('2d')
    if (!ctx) return
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke()
    last.current = p
    if (empty) setEmpty(false)
  }
  const up = () => {
    if (!drawing.current) return
    drawing.current = false
    if (!empty) onChange?.(exportPng(ref.current))
  }
  const clear = () => {
    const c = ref.current
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
    setEmpty(true); onChange?.(null)
  }

  return (
    <div>
      <canvas
        ref={ref}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
        style={{ width: '100%', height, border: '1.5px dashed var(--disabled)', borderRadius: 10, background: '#fff', touchAction: 'none', display: 'block' }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: 'var(--text-light)' }}>
        <span>{empty ? 'Sign above with your finger' : 'Signed'}</span>
        <button type="button" onClick={clear} style={{ background: 'none', border: 'none', color: 'var(--link)', fontSize: 13, cursor: 'pointer' }}>Clear</button>
      </div>
    </div>
  )
}

// Downscale to at most 600px wide so the stored image stays small.
function exportPng(canvas) {
  const scale = Math.min(1, 600 / canvas.width)
  if (scale === 1) return canvas.toDataURL('image/png')
  const out = document.createElement('canvas')
  out.width = Math.round(canvas.width * scale); out.height = Math.round(canvas.height * scale)
  out.getContext('2d').drawImage(canvas, 0, 0, out.width, out.height)
  return out.toDataURL('image/png')
}
