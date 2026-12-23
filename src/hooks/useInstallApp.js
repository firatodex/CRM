import { useEffect, useState } from 'react'

// Chrome-family browsers (Chrome, Brave, Edge, Samsung) fire this once the app is installable.
// It is caught at module load so it isn't missed before React mounts.
let deferred = null
const listeners = new Set()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    deferred = e
    listeners.forEach(f => f())
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    listeners.forEach(f => f())
  })
}

export function isInstalled() {
  if (typeof window === 'undefined') return false
  return !!(window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone)
}

/** Which browser the help text should talk about. */
export function browserKind() {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios'
  if (typeof navigator !== 'undefined' && navigator.brave) return 'brave'
  if (/SamsungBrowser/i.test(ua)) return 'samsung'
  return 'chrome'
}

export function useInstallApp() {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = () => bump(n => n + 1)
    listeners.add(f)
    return () => listeners.delete(f)
  }, [])
  return {
    installed: isInstalled(),
    canPrompt: !!deferred,
    async install() {
      if (!deferred) return 'manual'
      const e = deferred
      deferred = null
      e.prompt()
      const choice = await e.userChoice.catch(() => null)
      listeners.forEach(f => f())
      return choice?.outcome || 'dismissed'
    },
  }
}
