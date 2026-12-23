import { useEffect, useState } from 'react'

/** Phone-sized screens get the phone layout: bottom menu, list pipeline, filters sheet. */
export const PHONE_QUERY = '(max-width: 640px)'

export function useIsPhone() {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia?.(PHONE_QUERY).matches
  const [isPhone, setIsPhone] = useState(get)
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_QUERY)
    if (!mq) return
    const on = () => setIsPhone(mq.matches)
    mq.addEventListener ? mq.addEventListener('change', on) : mq.addListener(on)
    return () => (mq.removeEventListener ? mq.removeEventListener('change', on) : mq.removeListener(on))
  }, [])
  return isPhone
}
