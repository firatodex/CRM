import { useEffect, useRef } from 'react'

/**
 * Phone back button: closes the open lead first, then goes back through the screens
 * visited, instead of leaving the app. Only active on phones.
 */
export function usePhoneBack({ enabled, view, setView, leadOpen, closeLead }) {
  const st = useRef({ view, leadOpen, fromPop: false, ready: false })
  st.current.leadOpen = leadOpen

  useEffect(() => {
    if (!enabled) return
    if (!st.current.ready) {
      history.replaceState({ crm: 'view', v: view }, '')
      st.current.ready = true
    }
    function onPop(e) {
      if (st.current.leadOpen) { st.current.fromPop = true; closeLead(); return }
      const v = e.state?.crm === 'view' ? e.state.v : null
      if (v && v !== st.current.view) { st.current.fromPop = true; setView(v) }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [enabled]) // eslint-disable-line react-hooks/exhaustive-deps

  // A new screen adds a step to the back history
  useEffect(() => {
    if (!enabled || view === st.current.view) return
    st.current.view = view
    if (st.current.fromPop) { st.current.fromPop = false; return }
    history.pushState({ crm: 'view', v: view }, '')
  }, [enabled, view])

  // Opening a lead adds a step; closing it with ✕/Cancel/Save removes that step again
  const wasOpen = useRef(false)
  useEffect(() => {
    if (!enabled) return
    if (leadOpen && !wasOpen.current) history.pushState({ crm: 'lead' }, '')
    if (!leadOpen && wasOpen.current) {
      if (st.current.fromPop) st.current.fromPop = false
      else if (history.state?.crm === 'lead') history.back()
    }
    wasOpen.current = leadOpen
  }, [enabled, leadOpen])
}
