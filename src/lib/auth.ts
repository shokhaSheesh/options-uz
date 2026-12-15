/* Mock account, kept in the browser until the backend is wired.
   User types (client notes): user = signed in, student = paid subscription (Pro), admin.
   The plan itself lives in lib/plan.ts so every page reads one switch. */
import { useEffect, useState } from 'react'
import { TODAY } from './market'

export type Method = 'google' | 'telegram' | 'email'
export type Level = 'new' | 'some' | 'pro'
export type User = {
  name: string
  email: string
  method: Method
  admin?: boolean
  joined: string // ISO date
  telegram?: string // @username once the bot is connected
  level?: Level
  alerts: { price: boolean; expiry: boolean; lessons: boolean; news: boolean }
}

const KEY = 'ouz_user'
const EVT = 'ouz-auth'

function read(): User | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null')
  } catch {
    return null
  }
}
function write(u: User | null) {
  if (u) localStorage.setItem(KEY, JSON.stringify(u))
  else localStorage.removeItem(KEY)
  window.dispatchEvent(new Event(EVT))
}

export const SAMPLE: Record<Method, Pick<User, 'name' | 'email'>> = {
  google: { name: 'Jasur Karimov', email: 'jasur.karimov@gmail.com' },
  telegram: { name: 'Jasur Karimov', email: '' },
  email: { name: '', email: '' },
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(read)
  useEffect(() => {
    const on = () => setUser(read())
    window.addEventListener(EVT, on)
    window.addEventListener('storage', on)
    return () => (window.removeEventListener(EVT, on), window.removeEventListener('storage', on))
  }, [])
  return {
    user,
    signIn: (method: Method, email?: string) =>
      write({
        ...SAMPLE[method],
        email: email ?? SAMPLE[method].email,
        method,
        joined: new Date(TODAY.getTime() - 41 * 86400000).toISOString().slice(0, 10), // sample: a member for a while
        telegram: method === 'telegram' ? '@jasur_k' : undefined,
        alerts: { price: true, expiry: true, lessons: true, news: false },
      }),
    update: (p: Partial<User>) => {
      const u = read()
      if (u) write({ ...u, ...p })
    },
    signOut: () => write(null),
  }
}

export const initials = (u: User) =>
  (u.name || u.email || '?')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join('')
