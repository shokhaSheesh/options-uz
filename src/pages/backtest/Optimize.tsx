import { clsx } from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, Sparkles } from 'lucide-react'
import { btn } from '../../components/ui'
import { Select } from '../../components/controls'
import { AXES, STRATS, optimize, setAxis, type Axis, type Config } from './mock'
import { Card, money, pct } from './Results'

type Out = ReturnType<typeof optimize>

export default function Optimize({ c, onUse }: { c: Config; onUse: (c: Config) => void }) {
  const { t } = useTranslation()
  const m = STRATS[c.strat]
  const axes = (Object.keys(AXES) as Axis[]).filter((a) => a !== 'delta' || m.delta)
  const [ax, setAx] = useState<Axis>('tp')
  const [ay, setAy] = useState<Axis>(m.delta ? 'delta' : 'dte')
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState<Out | null>(null)
  const tm = useRef(0)
  useEffect(() => () => clearTimeout(tm.current), [])
  useEffect(() => setOut(null), [c, ax, ay])

  const fmt = (a: Axis, v: number) => (a === 'tp' || a === 'sl' ? `${v}%` : a === 'delta' ? `${v}Δ` : t('bt.b.days', { n: v }))
  const go = () => {
    setBusy(true)
    const o = optimize(c, ax, ay)
    tm.current = window.setTimeout(() => (setOut(o), setBusy(false)), 1600)
  }
  const n = AXES[ax].length * AXES[ay].length
  const mx = out ? Math.max(1, ...out.cells.map((x) => Math.abs(x.net))) : 1

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Card>
        <p className="max-w-[640px] text-[14.5px] leading-relaxed text-mut">{t('bt.o.lead', { s: t(`bt.s.${c.strat}.n`), tk: c.tickers.join(', ') })}</p>
        <div className="mt-5 flex flex-wrap items-end gap-4">
          <label className="grid gap-1.5 text-[13px] text-mut">
            {t('bt.o.x')}
            <Select label={t('bt.o.x')} value={ax} onChange={(v) => (setAx(v), v === ay && setAy(axes.find((a) => a !== v)!))} options={axes.map((a) => ({ value: a, label: t(`bt.o.axis.${a}`) }))} className="w-[220px]" />
          </label>
          <label className="grid gap-1.5 text-[13px] text-mut">
            {t('bt.o.y')}
            <Select label={t('bt.o.y')} value={ay} onChange={setAy} options={axes.filter((a) => a !== ax).map((a) => ({ value: a, label: t(`bt.o.axis.${a}`) }))} className="w-[220px]" />
          </label>
          <button type="button" onClick={go} disabled={busy || !c.tickers.length} className={btn('primary', 'md')}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} strokeWidth={1.75} />}
            {busy ? t('bt.o.busy', { n }) : t('bt.o.go', { n })}
          </button>
        </div>
      </Card>

      {out && (
        <>
          <Card title={t('bt.o.grid')} aside={<span className="text-[12px] text-dim">{t('bt.o.gridSub')}</span>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-separate border-spacing-1 text-center">
                <thead>
                  <tr>
                    <th className="w-24 text-left text-[11.5px] font-normal text-dim">{t(`bt.o.axisShort.${ay}`)} ↓ · {t(`bt.o.axisShort.${ax}`)} →</th>
                    {out.xs.map((x) => <th key={x} className="num text-[12px] font-normal text-mut">{fmt(ax, x)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {out.ys.map((y) => (
                    <tr key={y}>
                      <td className="num text-left text-[12px] text-mut">{fmt(ay, y)}</td>
                      {out.xs.map((x) => {
                        const cell = out.cells.find((q) => q.x === x && q.y === y)!
                        const a = Math.min(1, Math.abs(cell.net) / mx)
                        const isBest = cell === out.best
                        const isTop = cell === out.top && !isBest
                        return (
                          <td
                            key={x}
                            className={clsx('relative h-16 rounded-md px-1 align-middle', isBest && 'ring-2 ring-accent', isTop && 'ring-1 ring-line-strong')}
                            style={{ background: `color-mix(in oklab, var(${cell.net >= 0 ? '--pos' : '--neg'}) ${Math.round(6 + a * 40)}%, transparent)` }}
                          >
                            <span className="num block text-[13.5px]">{money(cell.net)}</span>
                            <span className="num block text-[11px] text-mut">{t('bt.o.cellDd', { v: pct(-cell.dd, 0) })}</span>
                            {isBest && <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-accent px-1.5 text-[10px] font-medium leading-4 text-accent-ink">{t('bt.o.steady')}</span>}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <Card title={t('bt.o.pickT')}>
              <p className="text-[15px] leading-relaxed">
                {t('bt.o.pick', { x: `${t(`bt.o.axisShort.${ax}`)} ${fmt(ax, out.best.x)}`, y: `${t(`bt.o.axisShort.${ay}`)} ${fmt(ay, out.best.y)}`, v: money(out.best.net), dd: pct(-out.best.dd), w: pct(out.best.win, 0, false) })}
              </p>
              <p className="mt-3 text-[14px] leading-relaxed text-mut">{t('bt.o.unseen', { v: money(out.unseen) })}</p>
              <button type="button" onClick={() => onUse(setAxis(setAxis(c, ax, out.best.x), ay, out.best.y))} className={btn('primary', 'md', 'mt-5')}>
                {t('bt.o.use')}
              </button>
            </Card>
            <Card title={t('bt.o.whyT')}>
              <ul className="grid gap-2.5 text-[14px] leading-relaxed text-mut">
                {(t('bt.o.why', { returnObjects: true, v: money(out.top.net) }) as string[]).map((x) => (
                  <li key={x} className="flex gap-2.5"><span className="mt-[9px] h-1 w-1 flex-none rounded-full bg-accent" />{x}</li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
