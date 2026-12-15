import { clsx } from 'clsx'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw, X } from 'lucide-react'
import { EXPIRIES, dteOf, fmtDate, quote, roundK, strikeStep, strikes } from '../../lib/market'
import { Checkbox, InfoTip, Select, Stepper } from '../../components/controls'
import { legQuote, prem, type Ctx, type Leg } from './model'
import type { Calc } from './useCalc'
import { AddLegMenu } from './Pickers'

/** keeps a draft while typing; commits on blur / Enter */
function PriceInput({ value, onCommit, label }: { value: number; onCommit: (v: number) => void; label: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const done = () => {
    if (draft != null && draft.trim() !== '' && isFinite(+draft) && Math.abs(+draft - value) > 1e-9) onCommit(Math.max(0, +draft))
    setDraft(null)
  }
  return (
    <div className="flex h-8 items-center rounded-md border border-line bg-bg px-2.5 focus-within:border-mut">
      <span className="text-[12px] text-dim">$</span>
      <input
        aria-label={label}
        inputMode="decimal"
        value={draft ?? value.toFixed(2)}
        onFocus={(e) => {
          setDraft(value.toFixed(2))
          e.target.select()
        }}
        onChange={(e) => setDraft(e.target.value.replace(',', '.'))}
        onBlur={done}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur()
        }}
        className="num w-full min-w-0 bg-transparent pl-1 text-right text-[13px] text-ink outline-none"
      />
    </div>
  )
}

const Lbl = ({ children, tip }: { children: ReactNode; tip?: string }) => (
  <span className="mb-1 flex items-center gap-1 text-[11.5px] text-dim">
    {children}
    {tip && <InfoTip text={tip} align="left" />}
  </span>
)

function Toggle<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; l: string; cls?: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="inline-flex rounded-md border border-line p-0.5" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={clsx('h-6 rounded px-2.5 text-[12.5px] transition-colors', value === o.v ? (o.cls ?? 'bg-surface-2 text-ink') : 'text-dim hover:text-ink')}
        >
          {o.l}
        </button>
      ))}
    </div>
  )
}

function Row({ l, c, calc }: { l: Leg; c: Ctx; calc: Calc }) {
  const { t, i18n } = useTranslation()
  const stock = l.type === 'S'
  const q = legQuote(c, l)
  const p = prem(c, l)
  const step = strikeStep(c.t.S)
  const up = (patch: Partial<Leg>) => calc.updateLeg(l.id, patch)
  const dte = dteOf(l.exp)
  const d = t('calc.dte') === 'd' ? 'd' : ' ' + t('calc.dte')

  const atm = roundK(c.t.S, step)
  const ks = strikes(c.t.S)
  if (!stock && !ks.includes(l.K)) {
    ks.push(l.K)
    ks.sort((a, b) => a - b)
  }
  const strikeOpts = ks.map((k) => ({ value: k, label: k, mark: k === atm, hint: stock ? undefined : quote(c.t, l.type, k, dte)?.mid.toFixed(2) }))
  const expOpts = EXPIRIES.filter((e) => e.dte > 0).map((e) => ({ value: e.date, label: fmtDate(e.date, i18n.language), hint: `${e.dte}${d}` }))

  return (
    <li className={clsx('border-b border-line px-4 py-3.5 transition-opacity sm:px-5', l.off && 'opacity-45')}>
      <div className="flex items-center gap-2">
        <Checkbox checked={!l.off} onChange={(v) => up({ off: !v })} label={t('calc.legs.toggle')} />
        <Toggle
          label={t('calc.legs.side')}
          value={l.side}
          onChange={(v) => up({ side: v })}
          options={[
            { v: 1, l: t('calc.buy'), cls: 'bg-pos/12 text-pos' },
            { v: -1, l: t('calc.sell'), cls: 'bg-neg/12 text-neg' },
          ]}
        />
        {stock ? (
          <span className="text-[13px] text-mut">
            {t('calc.stock')} · {c.t.tk}
          </span>
        ) : (
          <Toggle label={t('calc.legs.kind')} value={l.type} onChange={(v) => up({ type: v })} options={[{ v: 'C', l: 'Call' }, { v: 'P', l: 'Put' }]} />
        )}
        <button
          type="button"
          onClick={() => calc.removeLeg(l.id)}
          className="ml-auto grid h-7 w-7 place-items-center rounded-md text-dim transition-colors hover:bg-surface-2 hover:text-neg"
          aria-label={t('calc.legs.del')}
        >
          <X size={15} strokeWidth={1.75} />
        </button>
      </div>

      <div className={clsx('mt-3 grid gap-2', stock ? 'grid-cols-2' : 'grid-cols-[80px_minmax(0,1fr)_minmax(0,1fr)]')}>
        <div className="min-w-0">
          <Lbl>{stock ? t('calc.legs.shares') : t('calc.legs.qty')}</Lbl>
          <Stepper value={l.qty} min={1} step={stock ? 100 : 1} onChange={(v) => up({ qty: Math.max(1, Math.round(v)) })} label={t('calc.legs.qty')} />
        </div>
        {stock ? (
          <div className="min-w-0">
            <Lbl>{t('calc.legs.entry')}</Lbl>
            <PriceInput value={p} onCommit={(v) => up({ manual: true, prem: v })} label={t('calc.legs.entry')} />
          </div>
        ) : (
          <>
            <div className="min-w-0">
              <Lbl tip={t('calc.legs.strikeTip')}>{t('calc.legs.strike')}</Lbl>
              <Stepper value={l.K} step={step} min={step} onChange={(v) => up({ K: v })} label={t('calc.legs.strike')}>
                <Select bare value={l.K} options={strikeOpts} onChange={(v) => up({ K: v })} label={t('calc.legs.strike')} className="min-w-0 flex-1 border-x border-line" buttonClass="num justify-center" menuWidth={156} />
              </Stepper>
            </div>
            <div className="min-w-0">
              <Lbl>{t('calc.legs.exp')}</Lbl>
              <Select value={l.exp} options={expOpts} onChange={(v) => up({ exp: v })} label={t('calc.legs.exp')} buttonClass="num px-2" menuWidth={156} />
            </div>
          </>
        )}
      </div>

      {!stock && (
        <div className="mt-2.5 grid grid-cols-[96px_minmax(0,1fr)] items-end gap-2">
          <div>
            <Lbl tip={t('calc.legs.premTip')}>{t('calc.legs.premium')}</Lbl>
            <PriceInput value={p} onCommit={(v) => up({ manual: true, prem: v })} label={t('calc.legs.premium')} />
          </div>
          <div className="num flex h-8 min-w-0 items-center gap-x-3 overflow-hidden text-[11.5px] text-dim">
            {l.manual ? (
              <button type="button" onClick={() => up({ manual: false, prem: undefined })} className="inline-flex items-center gap-1 whitespace-nowrap text-accent-text hover:underline" title={t('calc.legs.reprice')}>
                <RotateCcw size={11} /> {t('calc.legs.manual')}
              </button>
            ) : (
              q && (
                <span className="whitespace-nowrap">
                  <span className="font-sans">{t('calc.legs.market')}</span> {q.bid.toFixed(2)} × {q.ask.toFixed(2)}
                </span>
              )
            )}
            {q && <span className="whitespace-nowrap max-[400px]:hidden">IV {q.iv.toFixed(0)}%</span>}
          </div>
        </div>
      )}
    </li>
  )
}

export default function LegsPanel({ c, calc }: { c: Ctx; calc: Calc }) {
  const { t } = useTranslation()
  return (
    <ul>
      {c.st.legs.map((l) => (
        <Row key={l.id} l={l} c={c} calc={calc} />
      ))}
      {c.st.legs.length === 0 && <li className="px-5 py-8 text-[13.5px] text-dim">{t('calc.legs.empty')}</li>}
      {/* add a leg right where the legs are (client, 10 Dec 02:04) */}
      <li className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <span className="text-[12.5px] text-dim">{t('calc.legs.addHere')}</span>
        <AddLegMenu onAdd={calc.addLeg} />
      </li>
    </ul>
  )
}
