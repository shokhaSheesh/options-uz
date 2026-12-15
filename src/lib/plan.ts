/* Prototype plan switch: free vs Pro, kept in the browser until accounts are wired */
import { useEffect, useState } from 'react'

const KEY = 'ouz_plan'
const EVT = 'ouz-plan'
const read = () => localStorage.getItem(KEY) === 'pro'

export function usePlan() {
  const [pro, set] = useState(read)
  useEffect(() => {
    const on = () => set(read())
    window.addEventListener(EVT, on)
    window.addEventListener('storage', on)
    return () => (window.removeEventListener(EVT, on), window.removeEventListener('storage', on))
  }, [])
  const setPro = (v: boolean) => (localStorage.setItem(KEY, v ? 'pro' : 'free'), window.dispatchEvent(new Event(EVT)))
  return { pro, setPro }
}
