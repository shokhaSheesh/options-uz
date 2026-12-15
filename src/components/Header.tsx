import { clsx } from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BadgeDollarSign, Bell, Calculator, ChevronDown, CreditCard, GraduationCap, House, Layers, LayoutGrid, LogOut, Menu, Monitor, Settings, Shield, Sparkles, UserRound, Wallet } from 'lucide-react'
import { useAssistant } from '../lib/ai/context'
import { NAV, TERMINAL_TOOLS, TOP_ITEMS } from '../lib/nav'
import { LangSwitch, Logo, Tag, ThemeToggle, btn } from './ui'
import { FontSwitch } from './FontSwitch'
import { Sheet } from './controls'
import { initials, useAuth } from '../lib/auth'
import { usePlan } from '../lib/plan'

const linkCls = (on: boolean) =>
  clsx('flex h-8 items-center gap-1 whitespace-nowrap rounded-md px-2 text-[13.5px] transition-colors', on ? 'text-ink' : 'text-mut hover:text-ink')

/** Terminal Pro: link to the overview plus every research tool inside it */
function TerminalMenu({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const ref = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const active = pathname.startsWith('/terminal') || TERMINAL_TOOLS.some((i) => pathname.startsWith(i.path))

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, setOpen])

  return (
    <div
      ref={ref}
      className="relative"
      onMouseEnter={() => (window.clearTimeout(timer.current), setOpen(true))}
      onMouseLeave={() => (timer.current = window.setTimeout(() => setOpen(false), 120))}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={(e) => ((e.nativeEvent as PointerEvent).pointerType === 'mouse' ? setOpen(true) : setOpen(!open))}
        className={linkCls(open || active)}
      >
        {t('nav.terminal')}
        <ChevronDown size={13} strokeWidth={1.75} className={clsx('text-dim transition-transform', open && 'rotate-180')} />
      </button>
      <div className={clsx('absolute left-0 top-full z-50 pt-2 transition-opacity duration-100', open ? 'visible opacity-100' : 'invisible opacity-0')}>
        <ul className="w-[300px] overflow-hidden rounded-[10px] border border-line-strong bg-surface py-1.5 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.5)]">
          <li className="border-b border-line pb-1.5">
            <Link to="/terminal" onClick={() => setOpen(false)} className="block px-4 py-2.5 transition-colors hover:bg-surface-2">
              <span className="flex items-center justify-between gap-3 text-[14px] text-ink">
                {t('nav.items.terminal.t')}
                <Tag pro>Pro</Tag>
              </span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-dim">{t('nav.items.terminal.d')}</span>
            </Link>
          </li>
          <li className="px-4 pb-1 pt-2.5 text-[12px] text-dim">{t('nav.groups.terminal')}</li>
          {TERMINAL_TOOLS.map((it) => (
            <li key={it.key}>
              <Link to={it.path} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2 text-[14px] text-ink transition-colors hover:bg-surface-2">
                <it.icon size={15} strokeWidth={1.6} className="shrink-0 text-dim" />
                <span className="flex-1">{t(`nav.items.${it.key}.t`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** "More" on phones (and the menu on tablets): every section, settings, sign-in */
function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const row = 'flex min-h-[50px] items-center gap-3 px-4 text-[15.5px] active:bg-surface-2'
  return (
    <Sheet open={open} onClose={onClose} title={t('tabs.more')}>
      <nav>
        {NAV.map((g) => (
          <div key={g.key} className="border-t border-line py-2 first:border-t-0">
            <div className="px-4 pb-1 pt-2 text-[12px] text-dim">{g.key === 'terminal' ? t('nav.terminal') : t(`nav.groups.${g.key}`)}</div>
            {g.key === 'terminal' && (
              <NavLink to="/terminal" onClick={onClose} className={({ isActive }) => clsx(row, isActive ? 'text-accent-text' : 'text-ink')}>
                <Monitor size={18} strokeWidth={1.6} className="shrink-0 text-dim" />
                <span className="flex-1">{t('nav.items.terminal.t')}</span>
                <Tag pro>Pro</Tag>
              </NavLink>
            )}
            {g.items.map((it) => (
              <NavLink key={it.key} to={it.path} onClick={onClose} className={({ isActive }) => clsx(row, isActive ? 'text-accent-text' : 'text-ink')}>
                <it.icon size={18} strokeWidth={1.6} className="shrink-0 text-dim" />
                <span className="flex-1">{t(`nav.items.${it.key}.t`)}</span>
                {it.pro && <Tag pro>Pro</Tag>}
              </NavLink>
            ))}
          </div>
        ))}
        <div className="border-t border-line py-2">
          <Link to="/pricing" onClick={onClose} className={row}>
            <BadgeDollarSign size={18} strokeWidth={1.6} className="shrink-0 text-dim" />
            <span className="flex-1">{t('nav.pricing')}</span>
          </Link>
          <Link to="/states" onClick={onClose} className={row}>
            <Layers size={18} strokeWidth={1.6} className="shrink-0 text-dim" />
            <span className="flex-1">{t('st.short')}</span>
          </Link>
        </div>
      </nav>
      <div className="grid gap-3 border-t border-line px-4 pt-4">
        <div className="flex items-center gap-2">
          <LangSwitch full className="flex-1" />
          <ThemeToggle className="h-10 w-10 border border-line" />
        </div>
        {user ? (
          <Link to="/profile" onClick={onClose} className={btn('secondary', 'lg', 'w-full')}>
            <UserRound size={16} strokeWidth={1.75} /> {t('me.myProfile')}
          </Link>
        ) : (
          <Link to="/login" onClick={onClose} className={btn('primary', 'lg', 'w-full')}>
            {t('common.signIn')}
          </Link>
        )}
      </div>
    </Sheet>
  )
}

/** App-style bottom tab bar on phones */
function TabBar({ onMore, moreOpen }: { onMore: () => void; moreOpen: boolean }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const tabs: { to: string; label: string; icon: typeof House }[] = [
    { to: '/', label: t('tabs.home'), icon: House },
    { to: '/academy', label: t('tabs.academy'), icon: GraduationCap },
    { to: '/calculator', label: t('tabs.calc'), icon: Calculator },
    { to: '/demo', label: t('tabs.demo'), icon: Wallet },
  ]
  const isOn = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to) || (to === '/calculator' && pathname.startsWith('/historical')))
  const inTabs = tabs.some((x) => isOn(x.to))
  const item = (on: boolean) => clsx('flex flex-1 flex-col items-center justify-center gap-1 pt-2 text-[10.5px] leading-none transition-colors', on ? 'text-accent-text' : 'text-dim')
  return (
    <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
      <div className="flex h-[58px] items-stretch">
        {tabs.map((x) => {
          const on = isOn(x.to) && !moreOpen
          return (
            <Link key={x.to} to={x.to} className={item(on)} aria-current={on ? 'page' : undefined}>
              <x.icon size={21} strokeWidth={on ? 2 : 1.6} />
              {x.label}
            </Link>
          )
        })}
        <button type="button" onClick={onMore} className={item(moreOpen || !inTabs)} aria-expanded={moreOpen}>
          <LayoutGrid size={21} strokeWidth={moreOpen || !inTabs ? 2 : 1.6} />
          {t('tabs.more')}
        </button>
      </div>
    </nav>
  )
}

/** Signed in: avatar with the account menu. Signed out: a link to /login */
function AccountMenu() {
  const { t } = useTranslation()
  const { user, signOut } = useAuth()
  const { pro } = usePlan()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', esc)
    return () => (document.removeEventListener('mousedown', out), document.removeEventListener('keydown', esc))
  }, [open])
  if (!user)
    return (
      <Link to={`/login${pathname !== '/' && pathname !== '/login' ? `?next=${encodeURIComponent(pathname)}` : ''}`} className={btn('ghost', 'sm', 'max-md:hidden')}>
        {t('common.signIn')}
      </Link>
    )
  const item = 'flex items-center gap-2.5 px-3 py-2 text-[13.5px] text-ink hover:bg-surface-2'
  return (
    <div ref={ref} className="relative max-md:hidden">
      <button type="button" onClick={() => setOpen((x) => !x)} aria-expanded={open} aria-haspopup="menu" aria-label={t('me.menu')} className="grid size-8 place-items-center rounded-full bg-accent-soft text-[12px] font-medium text-accent-text ring-offset-2 ring-offset-bg hover:ring-2 hover:ring-line-strong">
        {initials(user)}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-10 z-50 w-[240px] overflow-hidden rounded-xl border border-line bg-surface py-1.5 shadow-lg">
          <div className="border-b border-line px-3 pb-2.5 pt-1.5">
            <p className="truncate text-[14px] font-medium">{user.name || user.email}</p>
            <p className="mt-0.5 flex items-center gap-2 text-[12px] text-dim">
              {user.admin ? t('me.roles.admin') : pro ? <Tag pro>{t('me.roles.student')}</Tag> : t('me.plan.free')}
            </p>
          </div>
          <div className="py-1">
            <Link role="menuitem" to="/profile" className={item}><UserRound size={15} strokeWidth={1.75} className="text-dim" />{t('me.tabs.overview')}</Link>
            <Link role="menuitem" to="/profile?tab=plan" className={item}><CreditCard size={15} strokeWidth={1.75} className="text-dim" />{t('me.tabs.plan')}</Link>
            <Link role="menuitem" to="/profile?tab=alerts" className={item}><Bell size={15} strokeWidth={1.75} className="text-dim" />{t('me.tabs.alerts')}</Link>
            <Link role="menuitem" to="/profile?tab=settings" className={item}><Settings size={15} strokeWidth={1.75} className="text-dim" />{t('me.tabs.settings')}</Link>
            {user.admin && <Link role="menuitem" to="/admin" className={item}><Shield size={15} strokeWidth={1.75} className="text-dim" />{t('me.admin')}</Link>}
          </div>
          <button type="button" role="menuitem" onClick={() => (signOut(), setOpen(false))} className={clsx(item, 'w-full border-t border-line pt-2.5 text-mut')}>
            <LogOut size={15} strokeWidth={1.75} className="text-dim" />{t('me.signOut')}
          </button>
        </div>
      )}
    </div>
  )
}

export default function Header() {
  const { t } = useTranslation()
  const ai = useAssistant()
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => {
    setOpenKey(null)
    setMore(false)
  }, [pathname])

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="wrap flex h-12 items-center gap-6 md:h-14">
          <Logo />
          <nav aria-label="Main" className="hidden items-center xl:flex">
            {TOP_ITEMS.map((it) => (
              <NavLink key={it.key} to={it.path} className={({ isActive }) => linkCls(isActive || (it.key === 'calculator' && pathname.startsWith('/historical')))}>
                {t(`nav.top.${it.key}`)}
              </NavLink>
            ))}
            <TerminalMenu open={openKey === 'terminal'} setOpen={(v) => setOpenKey(v ? 'terminal' : null)} />
            <NavLink to="/pricing" className={({ isActive }) => linkCls(isActive)}>
              {t('nav.pricing')}
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button type="button" onClick={ai.open} aria-label={t('ai.short')} title={t('ai.short')} className="flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-mut transition-colors hover:text-ink max-md:w-9 max-md:justify-center">
              <Sparkles size={15} strokeWidth={1.75} className="text-accent-text" />
              <span className="max-md:hidden">{t('ai.short')}</span>
            </button>
            <LangSwitch className="max-md:hidden" />
            <FontSwitch />
            <ThemeToggle />
            <AccountMenu />
            <button
              type="button"
              onClick={() => setMore(true)}
              aria-label={t('common.menu')}
              aria-expanded={more}
              className="-mr-2 hidden h-11 w-11 place-items-center text-ink md:grid xl:hidden"
            >
              <Menu size={20} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>
      <TabBar onMore={() => setMore(true)} moreOpen={more} />
      <MoreSheet open={more} onClose={() => setMore(false)} />
    </>
  )
}
