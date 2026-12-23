import { useState } from 'react'
import { supabase } from '../supabase'

// Sign in with a one-tap link sent to your email (free, no password), or with a password.
const LAST_EMAIL = 'dyzen-last-email'
const readLast = () => { try { return localStorage.getItem(LAST_EMAIL) || '' } catch { return '' } }
const saveLast = e => { try { localStorage.setItem(LAST_EMAIL, e) } catch { /* private mode */ } }

export default function Login() {
  const [email, setEmail] = useState(readLast)
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState('link') // link | password | forgot
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(null) // 'link' | 'reset'

  const switchTo = m => { setMode(m); setError(null); setSent(null) }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const addr = email.trim().toLowerCase()
    saveLast(addr)
    if (mode === 'link') {
      const { error } = await supabase.auth.signInWithOtp({
        email: addr,
        options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
      })
      if (error) setError(/rate|seconds|too many/i.test(error.message)
        ? 'A link was sent a moment ago. Check your inbox (and Spam), or try again in a few minutes.'
        : /not allowed|signups|not found/i.test(error.message) ? 'This email has no account in the CRM.' : error.message)
      else setSent('link')
    } else if (mode === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(addr, { redirectTo: window.location.origin })
      if (error) setError(error.message); else setSent('reset')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: addr, password })
      if (error) setError(error.message)
    }
    setLoading(false)
  }

  const subtitle = mode === 'link' ? 'We’ll email you a link. Tap it and you’re in.'
    : mode === 'forgot' ? 'Get a link to set a new password' : 'Sign in with your password'
  const button = mode === 'link' ? (loading ? 'Sending…' : 'Email me a sign-in link')
    : mode === 'forgot' ? (loading ? 'Sending…' : 'Send reset link') : (loading ? 'Signing in…' : 'Sign in')
  const linkBtn = { display: 'block', margin: '10px auto 0', background: 'none', border: 'none', color: 'var(--link)', fontSize: 13, cursor: 'pointer' }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={handleSubmit}>
        <img className="login-mark" src="/dyzen-logo.svg" alt="" width="56" height="56" />
        <h1 className="login-title">Dyzen Solar Technologies</h1>
        <p className="login-subtitle">{subtitle}</p>

        <label className="login-label">Email</label>
        <input className="login-input" type="email" value={email} onChange={e => setEmail(e.target.value)}
          autoComplete="username" inputMode="email" required />

        {mode === 'password' && (<>
          <label className="login-label">Password</label>
          <input className="login-input" type="password" value={password} onChange={e => setPassword(e.target.value)}
            autoComplete="current-password" required />
        </>)}

        {error && <div className="login-error">{error}</div>}

        {sent === 'link' && <div style={{ fontSize: 13, color: 'var(--success)', margin: '4px 0 10px', lineHeight: 1.45 }}>
          Link sent to <b>{email.trim()}</b>. Open the email on this device and tap <b>Log In</b>. It works once and expires in an hour. Not there in a minute? Check Spam.</div>}
        {sent === 'reset' && <div style={{ fontSize: 13, color: 'var(--success)', margin: '4px 0 10px' }}>Check your email for the reset link. It can take a minute; look in Spam too.</div>}

        {!sent && <button className="btn btn-primary login-btn" type="submit" disabled={loading}>{button}</button>}
        {sent === 'link' && <button className="btn btn-secondary login-btn" type="button" onClick={() => setSent(null)}>Send again</button>}

        {mode === 'link'
          ? <button type="button" style={linkBtn} onClick={() => switchTo('password')}>Use password instead</button>
          : <button type="button" style={linkBtn} onClick={() => switchTo('link')}>← Email me a sign-in link instead</button>}
        {mode === 'password' && <button type="button" style={{ ...linkBtn, marginTop: 6 }} onClick={() => switchTo('forgot')}>Forgot password?</button>}
      </form>
    </div>
  )
}
