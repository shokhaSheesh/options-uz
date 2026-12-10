import { clsx } from 'clsx'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check, ChevronDown, Link2 } from 'lucide-react'
import { InfoTip, Segmented } from '../../components/controls'
import { Tag, btn } from '../../components/ui'
import { fmtDate } from '../../lib/market'
import { MiniPayoff } from '../demo/bits'
import { NotFound } from '../states/Pages'
import { byStrategy, diffDays, getTrader, type Trade } from './data'
import { Avatar, Curve, FollowBtn, legsText, moneyS, pctS, toneOf, useFollow, useWhen } from './parts'

export default function Profile() {
  const { handle = '' } = useParams()
  const x = getTrader(handle)
  if (!x) return <NotFound />
  return <ProfileView key={x.handle} handle={x.handle} />
}

function ProfileView({ handle }: { handle: string }) {
  const { t, i18n } = useTranslation()
  const x = getTrader(handle)!
  const fol = useFollow()
  const [tab, setTab] = useState<'open' | 'closed' | 'strat'>(x.open.length ? 'open' : 'closed')
  const [copied, setCopied] = useState(false)
  const strat = byStrategy(x)
  const share = () => {
    navigator.clipboard?.writeText(`${location.origin}/journal/${x.handle}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }
  return (
    <div className="wrap pb-24 pt-5 sm:pt-8">
      <Link to="/journal" className="inline-flex items-center gap-1.5 text-[13px] text-mut hover:text-ink">
        <ArrowLeft size={14} strokeWidth={1.75} />
        {t('jr.p.back')}
      </Link>

      <header className="mt-4 flex flex-wrap items-start gap-4">
        <Avatar name={x.name} hue={x.hue} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold leading-tight sm:text-[28px]">{x.name}</h1>
            {x.rank && <span className={clsx('num rounded px-1.5 text-[12px] leading-[20px]', x.rank === 1 ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-mut')}>#{x.rank}</span>}
            <Tag>{t('jr.paper')}</Tag>
          </div>
          <p className="mt-0.5 text-[13px] text-dim">
            @{x.handle} · {t('jr.followersN', { n: x.followers + (fol.has(x.handle) ? 1 : 0) })} · {t('jr.p.since', { d: fmtDate(x.since, i18n.language, true) })}
          </p>
          <p className="mt-2 max-w-[560px] text-[14px] leading-snug text-mut">{t(`jr.style.${x.style}`)}</p>
        </div>
        <div className="flex gap-2 max-sm:w-full">
          <button type="button" onClick={share} className={btn('secondary', 'md', 'max-sm:flex-1')}>
            {copied ? <Check size={15} strokeWidth={2} className="text-pos" /> : <Link2 size={15} strokeWidth={1.75} />}
            {copied ? t('jr.p.copied') : t('jr.p.share')}
          </button>
          <FollowBtn on={fol.has(x.handle)} onClick={() => fol.toggle(x.handle)} size="md" className="max-sm:flex-1" />
        </div>
      </header>

      {!x.rank && <p className="mt-4 rounded-lg border border-line bg-surface-2/60 px-4 py-3 text-[13px] text-mut">{t('jr.p.notYet')}</p>}

      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
        <Tile label={t('jr.p.ret')} value={pctS(x.ret)} cls={toneOf(x.ret)} sub={moneyS(x.curve.at(-1)!.v - x.start)} />
        <Tile label={t('jr.col.dd')} tip={t('jr.p.ddTip')} value={x.dd > 0.001 ? `−${(x.dd * 100).toFixed(1)}%` : '0%'} cls={x.dd > 0.001 ? 'text-neg' : ''} />
        <Tile label={t('jr.col.trades')} value={String(x.closed.length)} sub={t('jr.p.openN', { n: x.open.length })} />
        <Tile label={t('jr.p.win')} value={x.winRate == null ? '—' : `${Math.round(x.winRate * 100)}%`} />
        <Tile label={t('jr.p.pf')} tip={t('jr.p.pfTip')} value={x.pf == null ? '—' : x.pf.toFixed(2)} cls={x.pf != null ? (x.pf >= 1 ? 'text-pos' : 'text-neg') : ''} />
        <Tile label={t('jr.p.hold')} value={x.closed.length ? t('jr.daysN', { n: Math.round(x.hold) }) : '—'} />
      </dl>

      <section className="mt-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-medium">{t('jr.p.curve')}</h2>
          <span className="num text-[12px] text-dim">{t('jr.p.startWith', { v: x.start.toLocaleString('en-US') })}</span>
        </div>
        <Curve pts={x.curve} start={x.start} />
      </section>

      <section className="mt-4">
        <Segmented
          label={t('jr.p.trades')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'open', label: `${t('jr.p.tOpen')} · ${x.open.length}` },
            { value: 'closed', label: `${t('jr.p.tClosed')} · ${x.closed.length}` },
            { value: 'strat', label: t('jr.p.tStrat') },
          ]}
        />
        <div className="mt-3">
          {tab === 'open' &&
            (x.open.length ? (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 lg:grid-cols-3">
                {x.open.map((tr) => <OpenCard key={tr.id} tr={tr} />)}
              </div>
            ) : (
              <Empty text={t('jr.p.noOpen')} />
            ))}
          {tab === 'closed' &&
            (x.closed.length ? (
              <ul className="overflow-hidden rounded-xl border border-line bg-surface">
                {x.closed.map((tr) => <ClosedRow key={tr.id} tr={tr} />)}
              </ul>
            ) : (
              <Empty text={t('jr.p.noClosed')} />
            ))}
          {tab === 'strat' &&
            (strat.length ? (
              <div className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="grid grid-cols-[minmax(0,1fr)_60px_70px_90px] gap-3 border-b border-line px-4 py-2.5 text-[12px] text-dim">
                  <span>{t('jr.p.strategy')}</span>
                  <span className="text-right">{t('jr.col.trades')}</span>
                  <span className="text-right">{t('jr.p.win')}</span>
                  <span className="text-right">{t('jr.p.result')}</span>
                </div>
                {strat.map((s) => (
                  <div key={s.label} className="grid grid-cols-[minmax(0,1fr)_60px_70px_90px] items-center gap-3 border-b border-line px-4 py-3 text-[13.5px] last:border-0">
                    <span className="truncate">{t(`demo.names.${s.label}`)}</span>
                    <span className="num text-right text-mut">{s.n}</span>
                    <span className="num text-right text-mut">{Math.round((s.w / s.n) * 100)}%</span>
                    <span className={clsx('num text-right font-medium', toneOf(s.pnl))}>{moneyS(s.pnl)}</span>
                  </div>
                ))}
                <p className="border-t border-line px-4 py-3 text-[12px] text-dim">{t('jr.p.stratNote')}</p>
              </div>
            ) : (
              <Empty text={t('jr.p.noClosed')} />
            ))}
        </div>
      </section>

      <p className="mt-8 text-[12px] leading-relaxed text-dim">{t('jr.p.disclaimer')}</p>
    </div>
  )
}

function OpenCard({ tr }: { tr: Trade }) {
  const { t, i18n } = useTranslation()
  const when = useWhen()
  const exp = tr.legs.find((l) => l.type !== 'S')?.exp
  return (
    <article className="rounded-xl border border-line bg-surface p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[15px]">
          <span className="font-medium">{tr.tk}</span> <span className="text-mut">{t(`demo.names.${tr.label}`)}</span>
        </p>
        <span className="num text-[11.5px] text-dim">{when(tr.opened)}</span>
      </div>
      <p className="num mt-1 text-[12px] text-dim">{legsText(tr)}</p>
      <div className="mt-2 rounded-lg border border-line px-1 py-1.5">
        <MiniPayoff legs={tr.legs} cost={tr.cost} spot={tr.spot} />
      </div>
      <p className="mt-2 flex justify-between text-[12.5px] text-mut">
        <span>{tr.cost >= 0 ? t('jr.paid', { v: Math.abs(tr.cost).toLocaleString('en-US') }) : t('jr.got', { v: Math.abs(tr.cost).toLocaleString('en-US') })}</span>
        {exp && <span className="num">{t('jr.p.expires', { d: fmtDate(exp, i18n.language) })}</span>}
      </p>
      {tr.note && <p className="mt-2 border-l-2 border-line-strong pl-3 text-[13px] italic text-mut">{t(`jr.note.${tr.note}`)}</p>}
    </article>
  )
}

function ClosedRow({ tr }: { tr: Trade }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const held = Math.max(1, diffDays(tr.opened, tr.closed!))
  const basis = Math.abs(tr.cost) || 1
  return (
    <li className="border-b border-line last:border-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/50">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px]">
            <span className="font-medium">{tr.tk}</span> <span className="text-mut">{t(`demo.names.${tr.label}`)}</span>
            {tr.how === 'expired' && <span className="ml-2 text-[11.5px] text-dim">{t('jr.kind.expire')}</span>}
          </p>
          <p className="num text-[12px] text-dim">
            {fmtDate(tr.opened, i18n.language)} → {fmtDate(tr.closed!, i18n.language)} · {t('jr.heldN', { n: held })}
          </p>
        </div>
        <div className="text-right">
          <p className={clsx('num text-[14px] font-medium', toneOf(tr.pnl!))}>{moneyS(tr.pnl!)}</p>
          <p className={clsx('num text-[11.5px]', toneOf(tr.pnl!))}>{pctS(tr.pnl! / basis, 0)}</p>
        </div>
        <ChevronDown size={15} strokeWidth={1.75} className={clsx('flex-none text-dim transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="fade-in grid gap-3 px-4 pb-4 sm:grid-cols-[minmax(0,1fr)_280px]">
          <div className="text-[13px] text-mut">
            <p className="num text-[12.5px]">{legsText(tr)}</p>
            <p className="mt-1.5">{tr.cost >= 0 ? t('jr.paid', { v: Math.abs(tr.cost).toLocaleString('en-US') }) : t('jr.got', { v: Math.abs(tr.cost).toLocaleString('en-US') })}</p>
            <p className="mt-0.5 text-[12px] text-dim">{t('jr.p.pctNote')}</p>
            {tr.note && <p className="mt-2 border-l-2 border-line-strong pl-3 italic">{t(`jr.note.${tr.note}`)}</p>}
          </div>
          <div className="rounded-lg border border-line px-1 py-1.5">
            <MiniPayoff legs={tr.legs} cost={tr.cost} spot={tr.spot} />
          </div>
        </div>
      )}
    </li>
  )
}

function Tile({ label, value, sub, cls, tip }: { label: string; value: string; sub?: string; cls?: string; tip?: string }) {
  return (
    <div className="bg-surface px-4 py-3">
      <dt className="flex items-center gap-1 text-[12px] text-dim">
        {label}
        {tip && <InfoTip text={tip} />}
      </dt>
      <dd className={clsx('num mt-1 text-[18px]', cls)}>{value}</dd>
      {sub && <p className="num text-[11.5px] text-dim">{sub}</p>}
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-line-strong px-5 py-10 text-center text-[14px] text-mut">{text}</p>
}
