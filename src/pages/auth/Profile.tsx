import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import { ArrowRight, BookOpenCheck, Check, LineChart, LogOut, Plus, Send, Shield, Sparkles, Trash2 } from 'lucide-react'
import { btn, GoogleG, Tag } from '../../components/ui'
import { Segmented, Sheet } from '../../components/controls'
import { fmtDate, TODAY } from '../../lib/market'
import { usePlan } from '../../lib/plan'
import { initials, useAuth, type User } from '../../lib/auth'
import { COURSES, tr } from '../academy/data'
import { courseProgress, resumeOf, useAcademy } from '../academy/store'
import { Password } from './Login'
import { itemsOf } from '../academy/data'
import { daysLeft, iso, useBilling, type Card, type Sub } from '../../lib/billing'
import { BrandMark, MethodLine } from '../billing/bits'

type Tab = 'overview' | 'plan' | 'alerts' | 'settings'
const TABS: Tab[] = ['overview', 'plan', 'alerts', 'settings']
const tgHandle = (u: User) => '@' + ((u.name || u.email || 'user').split(/[\s@]/)[0].toLowerCase().replace(/[^a-z0-9_]/g, '') || 'user')

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={clsx('relative h-6 w-10 shrink-0 rounded-full transition-colors', on ? 'bg-accent' : 'bg-line-strong')}
    >
      <span className={clsx('absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-[left]', on ? 'left-[18px]' : 'left-0.5')} />
    </button>
  )
}

function Avatar({ u, size = 56 }: { u: User; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-accent-soft font-medium text-accent-text" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(u)}
    </span>
  )
}

function Box({ title, children, className, action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={clsx('min-w-0 rounded-2xl border border-line bg-surface p-5 sm:p-6', className)}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-medium">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

/* prototype only: switch between the three user types the client listed */
function RoleBar() {
  const { t } = useTranslation()
  const { user, update } = useAuth()
  const { pro, setPro } = usePlan()
  const v = user?.admin ? 'admin' : pro ? 'student' : 'user'
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2">
      <span className="text-[12.5px] text-dim">{t('me.proto')}</span>
      <Segmented
        label={t('me.proto')}
        value={v}
        onChange={(x) => (update({ admin: x === 'admin' }), setPro(x !== 'user'))}
        options={[
          { value: 'user', label: t('me.roles.user') },
          { value: 'student', label: t('me.roles.student') },
          { value: 'admin', label: t('me.roles.admin') },
        ]}
      />
    </div>
  )
}

function Overview({ u }: { u: User }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { p, role } = useAcademy()
  const { pro } = usePlan()
  const r = resumeOf(p, role)
  const rItem = r ? itemsOf(r.c)[r.idx] : null
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
      <Box title={t('me.learn.title')} action={<Link to="/academy" className="text-[13px] text-accent-text hover:underline">{t('me.learn.all')}</Link>}>
        <ul className="space-y-4">
          {COURSES.filter((c) => !c.soon).map((c) => {
            const pr = courseProgress(c, p)
            return (
              <li key={c.id}>
                <div className="flex items-baseline justify-between gap-3 text-[14px]">
                  <span className="min-w-0 truncate">{tr(c.title, lang)}</span>
                  <span className="num shrink-0 text-[12.5px] text-dim">
                    {pr.done}/{pr.total}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                  <div className="h-full rounded-full bg-accent" style={{ width: `${pr.share * 100}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
        {r && rItem && rItem.item.kind === 'lesson' && (
          <Link to={`/academy/${r.c.id}/${rItem.item.id}`} className={btn('primary', 'md', 'mt-5 w-full max-w-full')}>
            <BookOpenCheck size={15} strokeWidth={1.75} className="shrink-0" /> <span className="min-w-0 truncate">{t('me.learn.next', { x: tr(rItem.item.title, lang) })}</span>
          </Link>
        )}
      </Box>

      <Box title={t('me.plan.title')} action={<Link to="/profile?tab=plan" className="text-[13px] text-accent-text hover:underline">{t('me.plan.manage')}</Link>}>
        <PlanStatus compact />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Link to="/demo" className="rounded-xl border border-line p-4 transition-colors hover:bg-surface-2">
            <LineChart size={16} strokeWidth={1.75} className="text-accent-text" />
            <p className="mt-2 text-[14px] font-medium">{t('me.quick.demo')}</p>
            <p className="mt-0.5 text-[12.5px] text-mut">{t('me.quick.demoD')}</p>
          </Link>
          <Link to="/calculator" className="rounded-xl border border-line p-4 transition-colors hover:bg-surface-2">
            <Sparkles size={16} strokeWidth={1.75} className="text-accent-text" />
            <p className="mt-2 text-[14px] font-medium">{t('me.quick.calc')}</p>
            <p className="mt-0.5 text-[12.5px] text-mut">{pro ? t('me.quick.calcPro') : t('me.quick.calcD')}</p>
          </Link>
        </div>
      </Box>

      {!u.telegram && (
        <Box className="lg:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <Send size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[#2AABEE]" />
              <div>
                <p className="text-[15px] font-medium">{t('me.tgNudge.t')}</p>
                <p className="mt-0.5 text-[13.5px] text-mut">{t('me.tgNudge.d')}</p>
              </div>
            </div>
            <Link to="/profile?tab=alerts" className={btn('secondary', 'md', 'shrink-0')}>
              {t('me.tgNudge.cta')}
            </Link>
          </div>
        </Box>
      )}
    </div>
  )
}

function PlanStatus({ compact }: { compact?: boolean }) {
  const { t, i18n } = useTranslation()
  const { pro } = usePlan()
  const { until } = useBilling()
  const days = daysLeft(until)
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-[26px] font-medium leading-none">
            {pro ? 'Pro' : t('me.plan.free')}
            {pro && <span className="text-[14px] font-normal text-mut">· {t('me.plan.daysLeft', { n: days })}</span>}
          </p>
          <p className="mt-2 text-[13.5px] text-mut">{pro ? until ? t('me.plan.until', { d: fmtDate(until, i18n.language, true) }) : '' : t('me.plan.freeD')}</p>
        </div>
        {!compact && (
          <Link to="/checkout" className={btn('primary', 'md')}>
            {pro ? t('me.plan.extend') : t('me.plan.upgrade')} <ArrowRight size={15} strokeWidth={1.75} />
          </Link>
        )}
      </div>
      {pro && (
        <>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (days / 90) * 100)}%` }} />
          </div>
        </>
      )}
      {compact && !pro && (
        <Link to="/checkout" className={btn('primary', 'md', 'mt-4')}>
          {t('me.plan.upgrade')} <ArrowRight size={15} strokeWidth={1.75} />
        </Link>
      )}
    </div>
  )
}

const isActive = (x: Sub, pro: boolean) => pro && x.to > iso(TODAY)

function CardsBox() {
  const { t } = useTranslation()
  const { cards, setMain, removeCard } = useBilling()
  const [del, setDel] = useState<Card | null>(null)
  return (
    <Box title={t('bill.cards.title')}>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-xl border border-line p-4">
            <BrandMark brand={c.brand} />
            <div className="min-w-0 flex-1">
              <p className="num text-[15px]">•••• {c.last4}</p>
              <p className="mt-0.5 text-[12.5px] text-dim">
                {c.main ? (
                  <span className="text-accent-text">{t('bill.main')}</span>
                ) : (
                  <button type="button" onClick={() => setMain(c.id)} className="hover:text-ink">
                    {t('bill.makeMain')}
                  </button>
                )}
                <span className="num"> · {c.exp}</span>
              </p>
            </div>
            <button type="button" onClick={() => setDel(c)} aria-label={`${t('bill.remove')}: •••• ${c.last4}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-dim hover:bg-surface-2 hover:text-neg">
              <Trash2 size={15} strokeWidth={1.75} />
            </button>
          </li>
        ))}
        <li>
          <Link to="/profile/cards/new" className="flex h-full min-h-[70px] items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong p-4 text-[14px] text-mut transition-colors hover:bg-surface-2 hover:text-ink">
            <Plus size={16} strokeWidth={2} /> {t('bill.cards.add')}
          </Link>
        </li>
      </ul>
      <Sheet open={!!del} onClose={() => setDel(null)} title={t('bill.cards.delQ')}>
        <p className="text-[14.5px] leading-relaxed text-mut">{del && t('bill.cards.delLead', { c: `${t(`bill.brand.${del.brand}`)} •••• ${del.last4}` })}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => (del && removeCard(del.id), setDel(null))} className={btn('primary', 'md')}>
            {t('bill.cards.delYes')}
          </button>
          <button type="button" onClick={() => setDel(null)} className={btn('ghost', 'md')}>
            {t('me.cancel')}
          </button>
        </div>
      </Sheet>
    </Box>
  )
}

const COLS = 'sm:grid sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)_minmax(0,1.3fr)_80px_90px] sm:items-center sm:gap-4'

function HistoryBox() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { pro } = usePlan()
  const subs = useBilling().subs.filter((x) => x.ok)
  return (
    <Box title={t('bill.hist.title')}>
      {subs.length ? (
        <div>
          <div className={clsx('hidden border-b border-line pb-2.5 text-[12px] text-dim', COLS)}>
            <span>{t('bill.hist.plan')}</span>
            <span>{t('bill.hist.period')}</span>
            <span>{t('bill.hist.method')}</span>
            <span className="text-right">{t('bill.hist.sum')}</span>
            <span className="text-right">{t('bill.hist.status')}</span>
          </div>
          <ul className="divide-y divide-line">
            {subs.map((x) => {
              const on = isActive(x, pro)
              return (
                <li key={x.id} className={clsx('grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 py-4 last:pb-0', COLS)}>
                  <span className="text-[15px]">{t(`pricing.periods.${x.period}`)}</span>
                  <span className="col-start-2 row-start-1 text-right sm:hidden">
                    <Status on={on} />
                  </span>
                  <span className="num text-[13.5px] text-mut sm:text-[14px] sm:text-ink">
                    {fmtDate(x.from, lang, true)} – {fmtDate(x.to, lang, true)}
                  </span>
                  <span className="num col-start-2 text-right text-[15px] sm:hidden">${x.usd}</span>
                  <span className="col-span-2 min-w-0 text-[13.5px] text-mut sm:col-span-1">
                    <MethodLine m={x.method} />
                  </span>
                  <span className="num hidden text-right text-[15px] sm:block">${x.usd}</span>
                  <span className="hidden text-right sm:block">
                    <Status on={on} />
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <p className="text-[14px] text-mut">{t('bill.hist.none')}</p>
      )}
    </Box>
  )
}

function Status({ on }: { on: boolean }) {
  const { t } = useTranslation()
  return <span className={clsx('inline-flex rounded-md px-2 py-0.5 text-[12px]', on ? 'bg-pos-soft text-pos' : 'bg-surface-2 text-mut')}>{t(on ? 'bill.hist.active' : 'bill.hist.ended')}</span>
}

function PlanTab() {
  const { t } = useTranslation()
  const { pro } = usePlan()
  const used = pro ? 86 : 3
  const cap = pro ? 300 : 5
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
        <Box title={t('me.plan.title')}>
          <PlanStatus />
        </Box>
        <Box title={t('me.ai.title')}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="num text-[26px] leading-none">
              {cap - used} <span className="text-[14px] text-mut">/ {cap}</span>
            </p>
            <p className="text-[13px] text-mut">{pro ? t('me.ai.pro') : t('me.ai.free')}</p>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-accent" style={{ width: `${((cap - used) / cap) * 100}%` }} />
          </div>
        </Box>
      </div>
      <CardsBox />
      <HistoryBox />
    </div>
  )
}

function AlertsTab({ u }: { u: User }) {
  const { t } = useTranslation()
  const { update } = useAuth()
  const [linking, setLinking] = useState(false)
  const keys = ['price', 'expiry', 'lessons', 'news'] as const
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <Box title={t('me.tg.title')}>
        {u.telegram ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[15px]">
              <span className="grid size-8 place-items-center rounded-full bg-pos-soft text-pos">
                <Check size={16} strokeWidth={2} />
              </span>
              {t('me.tg.linked')} <span className="font-medium">{u.telegram}</span>
            </p>
            <button type="button" onClick={() => update({ telegram: undefined })} className={btn('ghost', 'sm')}>
              {t('me.tg.unlink')}
            </button>
          </div>
        ) : linking ? (
          <div>
            <ol className="space-y-2.5 text-[14.5px]">
              {(t('me.tg.steps', { returnObjects: true }) as string[]).map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-[12px] text-mut">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            <p className="num mt-4 inline-block rounded-lg bg-surface-2 px-4 py-2.5 text-[20px] tracking-[0.2em]">OPT-4821</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => (update({ telegram: tgHandle(u) }), setLinking(false))} className={btn('primary', 'md')}>
                {t('me.tg.done')}
              </button>
              <button type="button" onClick={() => setLinking(false)} className={btn('ghost', 'md')}>
                {t('me.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-[520px] text-[14px] text-mut">{t('me.tg.lead')}</p>
            <button type="button" onClick={() => setLinking(true)} className={btn('primary', 'md', 'shrink-0')}>
              <Send size={15} strokeWidth={1.75} /> {t('me.tg.link')}
            </button>
          </div>
        )}
      </Box>
      <Box title={t('me.alerts.title')}>
        <ul className={clsx(!u.telegram && 'opacity-50')}>
          {keys.map((k, i) => (
            <li key={k} className={clsx('flex items-center justify-between gap-4 py-3.5', i > 0 && 'border-t border-line')}>
              <div>
                <p className="text-[14.5px]">{t(`me.alerts.${k}.t`)}</p>
                <p className="mt-0.5 text-[12.5px] text-mut">{t(`me.alerts.${k}.d`)}</p>
              </div>
              <Toggle label={t(`me.alerts.${k}.t`)} on={!!u.telegram && u.alerts[k]} onChange={(v) => u.telegram && update({ alerts: { ...u.alerts, [k]: v } })} />
            </li>
          ))}
        </ul>
        {!u.telegram && <p className="mt-2 text-[12.5px] text-dim">{t('me.alerts.needTg')}</p>}
      </Box>
    </div>
  )
}

function PasswordBox() {
  const { t } = useTranslation()
  const [cur, setCur] = useState('')
  const [nw, setNw] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; s: string } | null>(null)
  return (
    <Box title={t('me.pw.title')}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (cur.length < 8) return setMsg({ ok: false, s: t('me.pw.wrong') })
          if (nw.length < 8) return setMsg({ ok: false, s: t('auth.pwShort', { n: 8 }) })
          setCur('')
          setNw('')
          setMsg({ ok: true, s: t('me.pw.saved') })
        }}
        className="grid max-w-[460px] gap-4"
      >
        <div>
          <label htmlFor="cpw" className="text-[13px] text-mut">{t('me.pw.current')}</label>
          <Password id="cpw" value={cur} onChange={(v) => (setCur(v), setMsg(null))} label={t('me.pw.current')} auto="current-password" />
        </div>
        <div>
          <label htmlFor="npw2" className="text-[13px] text-mut">{t('me.pw.new')}</label>
          <Password id="npw2" value={nw} onChange={(v) => (setNw(v), setMsg(null))} label={t('me.pw.new')} auto="new-password" />
          <p className="mt-1.5 text-[12.5px] text-dim">{t('auth.pwHint', { n: 8 })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={btn('secondary', 'md')}>{t('me.pw.save')}</button>
          {msg && <span role="status" className={clsx('text-[13px]', msg.ok ? 'text-pos' : 'text-neg')}>{msg.s}</span>}
        </div>
      </form>
    </Box>
  )
}

function SettingsTab({ u }: { u: User }) {
  const { t, i18n } = useTranslation()
  const { update, signOut } = useAuth()
  const nav = useNavigate()
  const [name, setName] = useState(u.name)
  const [saved, setSaved] = useState(false)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <Box title={t('me.set.title')}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            update({ name: name.trim() })
            setSaved(true)
            setTimeout(() => setSaved(false), 2000)
          }}
          className="grid max-w-[460px] gap-4"
        >
          <div>
            <label htmlFor="pn" className="text-[13px] text-mut">{t('auth.name')}</label>
            <input id="pn" value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-line bg-bg px-3.5 text-[15px] outline-none focus:border-accent" />
            <p className="mt-1 text-[12px] text-dim">{t('me.set.nameNote')}</p>
          </div>
          <div>
            <p className="text-[13px] text-mut">{t('me.set.signIn')}</p>
            <p className="mt-1.5 flex items-center gap-2 text-[15px]">
              {u.method === 'google' ? <GoogleG size={15} /> : u.method === 'telegram' ? <Send size={15} strokeWidth={1.75} className="text-[#2AABEE]" /> : null}
              {u.email || u.telegram || '—'}
            </p>
          </div>
          <div>
            <p className="text-[13px] text-mut">{t('me.set.lang')}</p>
            <div className="mt-1.5">
              <Segmented label={t('me.set.lang')} value={i18n.language as 'uz' | 'ru' | 'en'} onChange={(l) => i18n.changeLanguage(l)} options={[{ value: 'uz', label: 'Oʻzbekcha' }, { value: 'ru', label: 'Русский' }, { value: 'en', label: 'English' }]} />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className={btn('primary', 'md')}>{t('me.set.save')}</button>
            {saved && <span className="text-[13px] text-pos">{t('me.set.saved')}</span>}
          </div>
        </form>
      </Box>
      {u.method === 'email' && <PasswordBox />}
      <Box>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[15px] font-medium">{t('me.set.out')}</p>
            <p className="mt-0.5 text-[13px] text-mut">{t('me.set.outD')}</p>
          </div>
          <button type="button" onClick={() => (signOut(), nav('/'))} className={btn('secondary', 'md')}>
            <LogOut size={15} strokeWidth={1.75} /> {t('me.signOut')}
          </button>
        </div>
      </Box>
    </div>
  )
}

export default function Profile() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { pro } = usePlan()
  const [sp, setSp] = useSearchParams()
  const tab = (TABS.includes(sp.get('tab') as Tab) ? sp.get('tab') : 'overview') as Tab
  if (!user) return <Navigate to="/login?next=/profile" replace />
  const first = (user.name || '').split(' ')[0]

  return (
    <div className="wrap pb-24 pt-8 sm:pt-12">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar u={user} />
          <div className="min-w-0">
            <h1 className="display text-[28px] leading-tight sm:text-[34px]">{first ? t('me.hi', { n: first }) : t('me.hiAnon')}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[13.5px] text-mut">
              {user.admin ? <Tag>{t('me.roles.admin')}</Tag> : pro ? <Tag pro>{t('me.roles.student')}</Tag> : <Tag>{t('me.roles.user')}</Tag>}
              <span>{t('me.since', { d: fmtDate(user.joined, i18n.language, true) })}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          {user.admin && (
            <Link to="/admin" className={btn('secondary', 'sm')}>
              <Shield size={14} strokeWidth={1.75} /> {t('me.admin')}
            </Link>
          )}
          <RoleBar />
        </div>
      </div>

      <nav aria-label={t('me.tabsLabel')} className="-mx-4 mt-8 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        <div className="flex gap-1">
          {TABS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setSp(k === 'overview' ? {} : { tab: k }, { replace: true })}
              aria-current={tab === k ? 'page' : undefined}
              className={clsx('-mb-px shrink-0 border-b-2 px-3 py-3 text-[14px] transition-colors', tab === k ? 'border-accent text-ink' : 'border-transparent text-mut hover:text-ink')}
            >
              {t(`me.tabs.${k}`)}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-6">
        {tab === 'overview' && <Overview u={user} />}
        {tab === 'plan' && <PlanTab />}
        {tab === 'alerts' && <AlertsTab u={user} />}
        {tab === 'settings' && <SettingsTab u={user} />}
      </div>
    </div>
  )
}
