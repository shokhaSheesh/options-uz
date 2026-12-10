import { clsx } from 'clsx'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react'
import { btn } from '../../components/ui'
import { InfoTip, Segmented } from '../../components/controls'
import { EXPIRIES, fmtDate } from '../../lib/market'
import { blank, encodeState, newId, type Leg } from '../calculator/model'
import { IV_MIN, band, closeBefore, findItem, firstOpenAfter, ratioOf, type Item } from './data'
import { SCENS, SCEN_DEFAULT, analyse, sigmaLevels, type Basis, type Cand, type Dir, type Family, type ScenId } from './analysis'
import EarnChart, { type View } from './EarnChart'
import { useWhen } from './Scanner'

const usd = (v: number) => (isFinite(v) ? `$${Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 })}` : '∞')
const signed = (v: number) => (isFinite(v) ? `${v >= 0 ? '+' : '−'}${usd(v)}` : '∞')

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx('rounded-xl border border-line bg-surface', className)}>{children}</section>
}
function Num({ label, value, sub, tip, cls }: { label: string; value: string; sub?: ReactNode; tip?: string; cls?: string }) {
  return (
    <div className="min-w-0 px-4 py-3 sm:px-5">
      <dt className="flex items-center gap-1.5 text-[12px] text-dim">
        {label}
        {tip && <InfoTip text={tip} align="left" />}
      </dt>
      <dd className={clsx('num mt-1 whitespace-nowrap text-[17px] leading-snug', cls)}>{value}</dd>
      {sub && <dd className="mt-0.5 text-[11.5px] text-dim">{sub}</dd>}
    </div>
  )
}

/** plain-words legs: "Buy 1 call 190" */
function LegList({ c }: { c: Cand }) {
  const { t } = useTranslation()
  return (
    <ul className="text-[14px]">
      {c.legs.map((l, i) => (
        <li key={i} className="flex items-baseline justify-between gap-3 border-t border-line py-2 first:border-t-0">
          <span>
            <span className={l.q > 0 ? 'text-pos' : 'text-neg'}>{l.q > 0 ? t('calc.buy') : t('calc.sell')}</span> <span className="num">{Math.abs(l.q)}</span> {l.type === 'C' ? 'call' : 'put'} <span className="num">{l.K}</span>
          </span>
          <span className="num text-[13px] text-mut">
            ${l.px.toFixed(2)} <span className="text-dim">· {l.bid.toFixed(2)} × {l.ask.toFixed(2)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function toCalc(x: Item, c: Cand, basis: Basis) {
  const h = firstOpenAfter(x)
  const exp = EXPIRIES.find((e) => e.date >= h)?.date ?? EXPIRIES[0].date
  const legs: Leg[] = c.legs.map((l) => ({ id: newId(), side: l.q > 0 ? 1 : -1, type: l.type, K: l.K, qty: Math.abs(l.q), exp, manual: true, prem: l.px }))
  return `/calculator#s=${encodeState({ ...blank(), tk: x.tk, legs, px: basis === 'mid' ? 'mid' : 'fill' })}`
}

export default function EarningsAnalysis() {
  const { tk = '' } = useParams()
  const { t, i18n } = useTranslation()
  const nav = useNavigate()
  const when = useWhen()
  const x = findItem(tk)
  const [dir, setDir] = useState<Dir | null>(null)
  const [basis, setBasis] = useState<Basis>('fill')
  const [view, setView] = useState<View>('before')
  const [allScens, setAllScens] = useState(false)
  const [pick, setPick] = useState<Family | null>(null)
  const a = useMemo(() => (x && dir ? analyse(x, dir, basis) : null), [x, dir, basis])

  if (!x)
    return (
      <div className="wrap py-20">
        <Link to="/earnings" className="inline-flex items-center gap-1.5 text-[13.5px] text-mut hover:text-ink"><ArrowLeft size={15} /> {t('er.back')}</Link>
        <p className="mt-6 text-[16px]">{t('er.a.notFound', { tk })}</p>
      </div>
    )

  const b = band(x)
  const r = ratioOf(x)
  const cur: Cand | null = a ? (pick ? a.byFamily[pick] ?? a.best : a.best) : null
  const outer = cur && dir ? (dir === 'up' ? cur.rightTail : cur.leftTail) : 0
  const lang = i18n.language

  return (
    <div className="wrap pb-20 pt-5 sm:pt-8">
      <Link to="/earnings" className="inline-flex items-center gap-1.5 text-[13.5px] text-mut hover:text-ink">
        <ArrowLeft size={15} strokeWidth={1.75} /> {t('er.back')}
      </Link>

      {/* header */}
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <div className="flex items-baseline gap-3">
            <h1 className="text-[28px] font-semibold leading-none sm:text-[32px]">{x.tk}</h1>
            <span className="text-[15px] text-mut">{x.name}</span>
          </div>
          <p className="mt-2 text-[14px] text-mut">
            {t('er.a.reports', { w: when(x, true) as string })} · <span className="num text-ink">${x.S.toFixed(2)}</span>
          </p>
        </div>
        <p className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[12.5px] text-mut">
          <i className="h-1.5 w-1.5 rounded-full bg-accent" />
          {t('er.a.live')}
          <InfoTip text={t('er.a.liveTip', { d: fmtDate(closeBefore(x), lang) })} align="right" />
        </p>
      </div>

      {/* 1 — before the report */}
      <section className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-4">
          <span className="num text-[12.5px] text-dim">01</span>
          <h2 className="mt-2 text-[20px] font-medium leading-snug">{t('er.a.s1')}</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-mut">
            {b ? t('er.a.s1Lead', { tk: x.tk, l: `$${b.L.toFixed(2)}`, u: `$${b.U.toFixed(2)}` }) : t('er.a.noData')}
          </p>
        </div>
        <Card className="lg:col-span-8">
          <dl className="grid grid-cols-2 md:grid-cols-4 [&>div]:border-line max-md:[&>div:nth-child(2n)]:border-l max-md:[&>div:nth-child(n+3)]:border-t md:[&>div:nth-child(n+2)]:border-l">
            <Num label={t('er.f.price')} value={`$${x.S.toFixed(2)}`} />
            <Num label={t('er.f.range')} tip={t('er.f.rangeTip')} value={b ? `$${b.L.toFixed(0)}–$${b.U.toFixed(0)}` : '—'} sub={b ? `−${((1 - b.L / x.S) * 100).toFixed(1)}% / +${((b.U / x.S - 1) * 100).toFixed(1)}%` : undefined} />
            <Num label={t('er.a.jump')} tip={t('er.a.jumpTip')} value={b ? `±${(Math.sqrt(b.J) * 100).toFixed(1)}%` : '—'} sub={b ? t('er.a.bg', { v: b.bgIv }) : undefined} />
            <Num label={t('er.f.ratio')} tip={t('er.f.ratioTip')} value={r != null ? `${r.toFixed(2)}×` : '—'} cls={r != null && r < IV_MIN ? 'text-neg' : ''} sub={r != null ? <span className={r >= IV_MIN ? 'text-pos' : 'text-neg'}>{r >= IV_MIN ? t('er.a.ratioOk') : t('er.a.ratioLow')}</span> : undefined} />
          </dl>
        </Card>
      </section>

      {/* 2 — your view */}
      <section className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-4">
          <span className="num text-[12.5px] text-dim">02</span>
          <h2 className="mt-2 text-[20px] font-medium leading-snug">{t('er.a.s2', { tk: x.tk })}</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-mut">{t('er.a.s2Lead')}</p>
        </div>
        <div className="lg:col-span-8">
          <div role="radiogroup" aria-label={t('er.a.s2', { tk: x.tk })} className="grid grid-cols-2 gap-2">
            {(['up', 'down'] as Dir[]).map((d) => {
              const on = dir === d
              const Icon = d === 'up' ? TrendingUp : TrendingDown
              return (
                <button key={d} role="radio" aria-checked={on} disabled={!b} onClick={() => (setDir(d), setPick(null))} className={clsx('flex items-center gap-3 rounded-xl border p-4 text-left transition-colors disabled:opacity-40', on ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-strong')}>
                  <Icon size={22} strokeWidth={1.75} className={on ? 'text-accent-text' : 'text-mut'} />
                  <span>
                    <span className="block text-[16px] font-medium">{t(`er.a.dir.${d}`)}</span>
                    <span className="block text-[12.5px] text-mut">{t(`er.a.dirSub.${d}`, { a: b ? `$${(d === 'up' ? b.U : b.L).toFixed(0)}` : '' })}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12.5px] text-mut">
            {t('er.a.basis')}
            <Segmented label={t('er.a.basis')} value={basis} onChange={setBasis} options={[{ value: 'fill', label: t('er.a.fill') }, { value: 'mid', label: t('er.a.mid') }]} />
            <span className="text-dim">{basis === 'fill' ? t('er.a.fillT') : t('er.a.midT')}</span>
          </div>
        </div>
      </section>

      {/* 3 — result */}
      {a && dir && (
        <section className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <span className="num text-[12.5px] text-dim">03</span>
            <h2 className="mt-2 text-[20px] font-medium leading-snug">{a.decision === 'none' ? t('er.a.noneTitle') : t(`er.a.dec.${a.decision}`)}</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-mut">{a.decision === 'none' ? t('er.a.noneLead') : t('er.a.s3Lead', { l: `$${a.lo.toFixed(0)}`, u: `$${a.hi.toFixed(0)}` })}</p>
          </div>

          {cur && (
            <div className="grid min-w-0 gap-5 lg:col-span-8">
              <Card>
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
                  <h3 className="text-[15.5px] font-medium">{t(`er.fam.${cur.family}`)} · {t(`er.a.dir.${dir}`)}</h3>
                  <span className="num text-[12.5px] text-dim">{t('er.a.exp', { d: fmtDate(EXPIRIES.find((e) => e.date >= firstOpenAfter(x))?.date ?? EXPIRIES[0].date, lang, true) })}</span>
                </div>
                <div className="px-4 py-2 sm:px-5">
                  <LegList c={cur} />
                </div>
                <dl className="grid grid-cols-2 border-t border-line md:grid-cols-4 [&>div]:border-line max-md:[&>div:nth-child(2n)]:border-l max-md:[&>div:nth-child(n+3)]:border-t md:[&>div:nth-child(n+2)]:border-l">
                  <Num label={cur.cost >= 0 ? t('calc.stats.pay') : t('calc.stats.receive')} value={usd(cur.cost)} sub={t('er.a.perSet')} />
                  <Num label={t('calc.stats.maxLoss')} tip={t('calc.stats.lossTip')} value={usd(cur.maxLoss)} cls="text-neg" />
                  <Num label={t('er.a.peak')} tip={t('er.a.peakTip')} value={isFinite(cur.peak) ? usd(cur.peak) : t('calc.stats.unlimited')} cls="text-pos" sub={isFinite(cur.peakAt) ? t('er.a.at', { k: cur.peakAt }) : undefined} />
                  <Num label={t('er.a.outer')} tip={t('er.a.outerTip')} value={signed(outer)} cls={outer > 0 ? 'text-pos' : outer < 0 ? 'text-neg' : ''} sub={dir === 'up' ? t('er.a.above', { k: Math.max(...cur.legs.map((l) => l.K)) }) : t('er.a.below', { k: Math.min(...cur.legs.map((l) => l.K)) })} />
                </dl>
                <div className="border-t border-line bg-accent-soft/60 px-4 py-3.5 sm:px-5">
                  <p className="flex flex-wrap items-center gap-x-2 text-[14.5px]">
                    <span className="font-medium">{cur.limit >= 0 ? t('er.a.limitDebit', { v: usd(cur.limit) }) : t('er.a.limitCredit', { v: usd(cur.limit) })}</span>
                    <InfoTip text={t('er.a.limitTip')} />
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-mut">{t('er.a.limitSub', { v: usd(Math.abs(cur.limit - cur.cost)) })}</p>
                </div>
                <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3.5 sm:px-5">
                  <button type="button" onClick={() => nav(toCalc(x, cur, basis))} className={btn('primary', 'md')}>
                    {t('er.a.toCalc')} <ArrowRight size={15} strokeWidth={2} />
                  </button>
                  <Link to="/portfolio" className={btn('secondary', 'md')}>{t('calc.tools.portfolio')}</Link>
                  <Link to="/historical" className={btn('ghost', 'md')}>{t('er.a.toHist')}</Link>
                </div>
              </Card>

              {/* three views */}
              <Card className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-5">
                  <Segmented label={t('er.a.views')} value={view} onChange={setView} options={(['before', 'after', 'expiry'] as View[]).map((v) => ({ value: v, label: t(`er.a.view.${v}`) }))} />
                  {view === 'after' && (
                    <button type="button" onClick={() => setAllScens((s) => !s)} className="text-[12.5px] text-accent-text hover:underline">
                      {allScens ? t('er.a.fewer') : t('er.a.allScens')}
                    </button>
                  )}
                </div>
                <p className="px-4 pt-3 text-[13px] leading-snug text-mut sm:px-5">{t(`er.a.viewLead.${view}`)}</p>
                <div className="px-2 pt-2 sm:px-3">
                  <EarnChart x={x} a={a} c={cur} view={view} scens={allScens ? SCENS : SCEN_DEFAULT} />
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 px-4 pb-4 text-[12px] text-mut sm:px-5">
                  {view === 'before' && (
                    <>
                      <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 bg-accent/20" />{t('er.a.lg.range')}</span>
                      <span className="flex items-center gap-1.5"><i className="h-1.5 w-4 bg-accent" />{t('er.a.lg.corridor')}</span>
                      <span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t border-dashed border-mut" />{t('er.a.lg.sigma')}</span>
                      <span className="flex items-center gap-1.5"><i className="h-0 w-4 border-t-[1.5px] border-dashed border-mut/60" />{t('er.a.lg.ref')}</span>
                    </>
                  )}
                  {view === 'after' &&
                    (allScens ? SCENS : SCEN_DEFAULT).map((id: ScenId) => (
                      <span key={id} className="flex items-center gap-1.5">
                        <i className={clsx('h-0 w-4 border-t-2', id === 'crushFull' ? 'border-accent' : 'border-mut/60', id.startsWith('bg') && 'border-dashed', id.startsWith('skew') && 'border-dotted')} />
                        {t(`er.scen.${id}`)}
                      </span>
                    ))}
                  {view === 'expiry' && <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-accent" />{t('er.a.lg.exact')}</span>}
                </div>
              </Card>
            </div>
          )}
        </section>
      )}

      {/* 4 — compare */}
      {a && dir && (
        <section className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <span className="num text-[12.5px] text-dim">04</span>
            <h2 className="mt-2 text-[20px] font-medium leading-snug">{t('er.a.s4')}</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-mut">{t('er.a.s4Lead')}</p>
          </div>
          <Card className="min-w-0 overflow-hidden lg:col-span-8">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-[13px]">
                <thead>
                  <tr className="border-b border-line text-left text-[11.5px] text-dim">
                    <th className="px-4 py-2.5 font-normal sm:px-5">{t('er.a.col.type')}</th>
                    <th className="py-2.5 font-normal">{t('er.a.col.legs')}</th>
                    <th className="py-2.5 text-right font-normal">{t('er.a.col.cost')}</th>
                    <th className="py-2.5 text-right font-normal">{t('er.a.col.loss')}</th>
                    <th className="py-2.5 text-right font-normal">{t('er.a.col.peak')}</th>
                    <th className="px-4 py-2.5 font-normal sm:px-5">{t('er.a.col.fit')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(['bwb', 'fly', 'condor', 'vertical', 'long'] as Family[]).map((f) => {
                    const k = a.byFamily[f]
                    if (!k) return null
                    const on = cur === k
                    return (
                      <tr key={f} onClick={() => k.pass && setPick(f)} className={clsx('border-b border-line last:border-b-0', k.pass && 'cursor-pointer hover:bg-surface-2/60', on && 'bg-accent-soft')}>
                        <td className="px-4 py-3 sm:px-5">{t(`er.fam.${f}`)}</td>
                        <td className="num py-3 text-mut">{k.legs.map((l) => `${l.q > 0 ? '+' : '−'}${Math.abs(l.q)} ${l.K}${l.type}`).join(' ')}</td>
                        <td className="num py-3 text-right">{usd(k.cost)}</td>
                        <td className="num py-3 text-right text-neg">{usd(k.maxLoss)}</td>
                        <td className="num py-3 text-right text-pos">{isFinite(k.peak) ? usd(k.peak) : '∞'}</td>
                        <td className={clsx('px-4 py-3 sm:px-5', k.pass ? 'text-pos' : 'text-dim')}>{k.pass ? (on ? t('er.a.shown') : t('er.a.fits')) : t(`er.a.fail.${k.fails[0]}`)}</td>
                      </tr>
                    )
                  })}
                  <tr className="text-dim">
                    <td className="px-4 py-3 sm:px-5">{t('er.a.noTradeRow')}</td>
                    <td colSpan={5} className="px-4 py-3 sm:px-5">{t('er.a.noTradeSub')}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </section>
      )}

      {/* 5 — context (collapsed) */}
      {b && (
        <details className="group mt-10 rounded-xl border border-line bg-surface">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 sm:px-5 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-[15px] font-medium">{t('er.a.ctx')}</span>
              <span className="block text-[12.5px] text-mut">{t('er.a.ctxLead')}</span>
            </span>
            <ChevronRight size={16} className="text-dim transition-transform group-open:rotate-90" />
          </summary>
          <div className="grid gap-6 border-t border-line px-4 py-5 sm:px-5 md:grid-cols-3">
            <div>
              <h4 className="text-[13.5px] font-medium">{t('er.f.calm')}</h4>
              <p className="mt-1 text-[14px]">{t(`er.vc.${x.vc.state}`)}</p>
              <ul className="num mt-2 grid gap-1 text-[12.5px] text-mut">
                <li>{t('er.a.vcRv')} {x.vc.rv.toFixed(2)}</li>
                <li>{t('er.a.vcAtr')} {x.vc.atr.toFixed(2)}</li>
                <li>{t('er.a.vcPct', { a: x.vc.prRv, b: x.vc.prBbw, c: x.vc.prDcw })}</li>
                <li>{t(`er.a.zone.${x.vc.zone}`)}</li>
              </ul>
              <p className="mt-2 text-[12px] text-dim">{t('er.a.vcNote')}</p>
            </div>
            <div>
              <h4 className="text-[13.5px] font-medium">{t('er.a.sigma')}</h4>
              <table className="num mt-2 w-full text-[12.5px]">
                <tbody>
                  {sigmaLevels(x, b.dH + 1).map((s) => (
                    <tr key={s.k} className="border-b border-line last:border-b-0">
                      <td className="py-1.5 text-dim">{s.k}σ</td>
                      <td className="py-1.5 text-right">${s.lo.toFixed(2)}</td>
                      <td className="py-1.5 text-right">${s.hi.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[12px] text-dim">{t('er.a.sigmaNote')}</p>
            </div>
            <div>
              <h4 className="text-[13.5px] font-medium">{t('er.a.factors')}</h4>
              <ul className="mt-2 grid gap-1 text-[12.5px] text-mut">
                <li className="flex justify-between"><span>{t('er.a.p20')}</span><span className="num">{x.price20 > 0 ? '+' : ''}{x.price20}%</span></li>
                <li className="flex justify-between"><span>{t('er.a.p60')}</span><span className="num">{x.price60 > 0 ? '+' : ''}{x.price60}%</span></li>
                <li className="flex justify-between"><span>{t('er.a.rel')}</span><span className="num">{x.rel20 > 0 ? '+' : ''}{x.rel20}%</span></li>
                <li className="flex justify-between gap-3"><span>{t('er.a.last4')}</span><span className="num text-right">{x.past.map((p) => `${p > 0 ? '+' : ''}${p}%`).join(' ')}</span></li>
              </ul>
              <p className="mt-2 text-[12px] text-dim">{t('er.a.factorsNote')}</p>
            </div>
          </div>
        </details>
      )}

      <p className="mt-8 max-w-[860px] text-[12px] leading-relaxed text-dim">{t('er.a.footer')}</p>
    </div>
  )
}
