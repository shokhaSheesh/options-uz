import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import { ArrowLeft, Check, Loader2, Plus, X } from 'lucide-react'
import { btn, Tag } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { usePlan } from '../../lib/plan'
import { fmtDate, TODAY } from '../../lib/market'
import { iso, PLANS, useBilling, type Period, type Sub } from '../../lib/billing'
import { BrandMark, methodLabel } from './bits'

type Stage = 'form' | 'charging' | 'redirect' | 'result'
const PERIODS = Object.keys(PLANS) as Period[]

function Radio({ on }: { on: boolean }) {
  return (
    <span className={clsx('flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors', on ? 'border-accent bg-accent' : 'border-line-strong bg-bg')} aria-hidden>
      {on && <span className="h-1.5 w-1.5 rounded-full bg-bg" />}
    </span>
  )
}

function Option({ on, onPick, children, className }: { on: boolean; onPick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={clsx('flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors', on ? 'border-accent/60 bg-accent-soft/40 shadow-[0_0_0_3px_var(--accent-soft)]' : 'border-line bg-surface hover:bg-surface-2', className)}
    >
      <Radio on={on} />
      {children}
    </button>
  )
}

export default function Checkout() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [sp, setSp] = useSearchParams()
  const { user } = useAuth()
  const { setPro } = usePlan()
  const { cards, until, pay } = useBilling()
  const period = (PERIODS.includes(sp.get('period') as Period) ? sp.get('period') : 'm12') as Period
  const main = cards.find((c) => c.main) ?? cards[0]
  const [method, setMethod] = useState<string>(() => sp.get('card') || main?.id || 'ipak')
  const [stage, setStage] = useState<Stage>('form')
  const [res, setRes] = useState<Sub | null>(null)

  useEffect(() => {
    if (method !== 'ipak' && !cards.some((c) => c.id === method)) setMethod(main?.id || 'ipak')
  }, [cards, method, main])

  useEffect(() => {
    if (stage !== 'form' && stage !== 'charging') window.scrollTo({ top: 0 })
  }, [stage])

  useEffect(() => {
    if (stage !== 'charging') return
    const id = setTimeout(() => finish(true), 1400)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  const here = `/checkout?period=${period}`
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(here)}`} replace />

  const plan = PLANS[period]
  const card = cards.find((c) => c.id === method)
  const extending = until && until > iso(TODAY)
  const from = extending ? until! : iso(TODAY)
  const toD = new Date(from + 'T00:00:00Z')
  toD.setUTCMonth(toD.getUTCMonth() + plan.months)
  const to = iso(toD)
  const pm = plan.total / plan.months

  function finish(ok: boolean) {
    const m = card ? ({ kind: 'card', brand: card.brand, last4: card.last4 } as const) : ({ kind: 'ipak' } as const)
    const s = pay(period, m, ok)
    if (ok) setPro(true)
    setRes(s)
    setStage('result')
    window.scrollTo({ top: 0 })
  }

  if (stage === 'result' && res)
    return (
      <div className="wrap pb-24 pt-10 sm:pt-16">
        <div className="mx-auto max-w-[480px] rounded-2xl border border-line bg-surface p-6 text-center sm:p-8">
          <span className={clsx('mx-auto flex h-12 w-12 items-center justify-center rounded-full', res.ok ? 'bg-pos-soft text-pos' : 'bg-neg-soft text-neg')}>
            {res.ok ? <Check size={22} strokeWidth={2} /> : <X size={22} strokeWidth={2} />}
          </span>
          <h1 className="display mt-4 text-[28px] leading-tight">{res.ok ? t('bill.co.okTitle') : t('bill.co.failTitle')}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-mut">
            {res.ok
              ? user.email
                ? t('bill.co.okLead', { d: fmtDate(res.to, lang, true), e: user.email })
                : t('bill.co.okLeadNoMail', { d: fmtDate(res.to, lang, true) })
              : t('bill.co.failLead')}
          </p>
          <dl className="mt-6 grid gap-2 rounded-xl border border-line p-4 text-left text-[13.5px]">
            <div className="flex justify-between gap-3">
              <dt className="text-mut">{t('bill.co.sum')}</dt>
              <dd>Pro · {t(`pricing.periods.${res.period}`)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-mut">{t('bill.co.total')}</dt>
              <dd className="num">${res.usd}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-mut">{t('bill.co.method')}</dt>
              <dd className="num">{methodLabel(res.method, t)}</dd>
            </div>
          </dl>
          {res.ok ? (
            <div className="mt-6 grid gap-2">
              <Link to="/" className={btn('primary', 'lg', 'w-full')}>{t('bill.co.toHome')}</Link>
              <Link to="/profile?tab=plan" className={btn('ghost', 'md', 'w-full')}>{t('bill.co.toHistory')}</Link>
            </div>
          ) : (
            <div className="mt-6 grid gap-2">
              <button type="button" onClick={() => setStage(card ? 'charging' : 'redirect')} className={btn('primary', 'lg', 'w-full')}>{t('bill.co.retry')}</button>
              <button type="button" onClick={() => setStage('form')} className={btn('ghost', 'md', 'w-full')}>{t('bill.co.choose')}</button>
            </div>
          )}
        </div>
      </div>
    )

  if (stage === 'redirect')
    return (
      <div className="wrap pb-24 pt-10 sm:pt-16">
        <div className="mx-auto max-w-[480px] text-center">
          <img src="/brands/ipak-yuli.png" alt={t('bill.ipak')} className="mx-auto h-10 w-auto" />
          <Loader2 size={22} strokeWidth={1.75} className="mx-auto mt-6 animate-spin text-accent-text" />
          <h1 className="display mt-5 text-[26px] leading-tight">{t('bill.co.redirect')}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-mut">{t('bill.co.redirectLead')}</p>
          <div className="mt-8 rounded-xl border border-dashed border-line p-4">
            <p className="text-[12.5px] text-dim">{t('bill.co.protoBack')}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => finish(true)} className={btn('secondary', 'sm')}>{t('bill.co.protoOk')}</button>
              <button type="button" onClick={() => finish(false)} className={btn('secondary', 'sm')}>{t('bill.co.protoFail')}</button>
            </div>
          </div>
        </div>
      </div>
    )

  const charging = stage === 'charging'

  return (
    <div className="wrap pb-24 pt-8 sm:pt-12">
      <Link to="/pricing" className="inline-flex items-center gap-1.5 text-[13.5px] text-mut hover:text-ink">
        <ArrowLeft size={15} strokeWidth={1.75} /> {t('bill.co.back')}
      </Link>
      <h1 className="display mt-4 text-[30px] leading-tight sm:text-[38px]">{t('bill.co.title')}</h1>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
        <div className="min-w-0">
          <h2 className="text-[13px] text-dim">1 · {t('bill.co.period')}</h2>
          <div role="radiogroup" aria-label={t('bill.co.period')} className="mt-3 grid gap-3 sm:grid-cols-3">
            {PERIODS.map((k) => {
              const p = PLANS[k]
              const per = p.total / p.months
              return (
                <Option key={k} on={period === k} onPick={() => setSp({ period: k }, { replace: true })} className="sm:flex-col sm:items-start">
                  <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2 sm:w-full sm:flex-col sm:items-start sm:gap-1">
                    <span className="flex items-center gap-2 text-[15px] font-medium">
                      {t(`pricing.periods.${k}`)} {p.save && <Tag pro>−{p.save}%</Tag>}
                    </span>
                    <span className="text-right sm:text-left">
                      <span className="num block text-[17px]">${p.total}</span>
                      <span className="num block text-[12px] text-dim">{t('bill.co.perMonth', { x: `$${per % 1 ? per.toFixed(2) : per}` })}</span>
                    </span>
                  </span>
                </Option>
              )
            })}
          </div>

          <h2 className="mt-9 text-[13px] text-dim">2 · {t('bill.co.method')}</h2>
          <div role="radiogroup" aria-label={t('bill.co.method')} className="mt-3 grid gap-3">
            {cards.map((c) => (
              <Option key={c.id} on={method === c.id} onPick={() => setMethod(c.id)}>
                <BrandMark brand={c.brand} />
                <span className="min-w-0 flex-1">
                  <span className="num block text-[15px]">
                    {t(`bill.brand.${c.brand}`)} •••• {c.last4}
                  </span>
                  <span className="num block text-[12.5px] text-dim">{c.exp}</span>
                </span>
                {c.main && <Tag>{t('bill.main')}</Tag>}
              </Option>
            ))}
            <Link
              to={`/profile/cards/new?next=${encodeURIComponent(here)}`}
              className="flex items-center gap-3 rounded-xl border border-dashed border-line-strong p-4 transition-colors hover:bg-surface-2"
            >
              <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center text-accent-text">
                <Plus size={16} strokeWidth={2} />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px]">{t('bill.co.newCard')}</span>
                <span className="block text-[12.5px] text-dim">{t('bill.co.newCardD')}</span>
              </span>
            </Link>
            <Option on={method === 'ipak'} onPick={() => setMethod('ipak')}>
              <BrandMark brand="ipak" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px]">{t('bill.ipak')}</span>
                <span className="block text-[12.5px] leading-snug text-dim">{t('bill.co.intlD')}</span>
              </span>
            </Option>
          </div>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-[15px] font-medium">{t('bill.co.sum')}</h2>
            <dl className="mt-4 grid gap-3 text-[14px]">
              <div className="flex justify-between gap-3">
                <dt className="text-mut">{t('bill.co.plan')}</dt>
                <dd>Pro · {t(`pricing.periods.${period}`)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-mut">{t('bill.co.dates')}</dt>
                <dd className="num text-right">
                  {fmtDate(from, lang, true)} – {fmtDate(to, lang, true)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-mut">{t('bill.co.perMonthL')}</dt>
                <dd className="num">${pm % 1 ? pm.toFixed(2) : pm}</dd>
              </div>
            </dl>
            <div className="my-4 h-px bg-line" />
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-medium">{t('bill.co.total')}</span>
              <span className="num text-[26px] leading-none">${plan.total}</span>
            </div>
            {extending && <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2.5 text-[12.5px] leading-relaxed text-mut">{t('bill.co.extendNote', { d: fmtDate(until!, lang, true) })}</p>}
            <button
              type="button"
              disabled={charging}
              onClick={() => (card ? setStage('charging') : setStage('redirect'))}
              className={btn('primary', 'lg', 'mt-5 w-full disabled:opacity-80')}
            >
              {charging ? (
                <>
                  <Loader2 size={16} strokeWidth={2} className="animate-spin" /> {t('bill.co.processing')}
                </>
              ) : card ? (
                t('bill.co.pay', { x: `$${plan.total}` })
              ) : (
                t('bill.co.go')
              )}
            </button>
            <p className="mt-4 text-[12.5px] leading-relaxed text-dim">{t('bill.co.after')}</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
