import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import clsx from 'clsx'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CirclePlay, ClipboardCheck, ListTree, Lock, Pause, Play, Sparkles } from 'lucide-react'
import { btn } from '../../components/ui'
import { Sheet } from '../../components/controls'
import { useAssistant } from '../../lib/ai/context'
import { courseOf, itemsOf, PASS, testQuestions, tr, WATCHED, type Course, type Item, type Lesson as LessonT, type Q, type Topic } from './data'
import { courseProgress, isDone, resumeOf, stateOf, useAcademy, type State } from './store'

type Row = { item: Item; topic: Topic; n: number }

export function itemTitle(x: Row, lang: string, t: TFunction) {
  return x.item.kind === 'lesson' ? tr(x.item.title, lang) : t('ac.test.title', { tp: tr(x.topic.title, lang) })
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const SPEEDS = [1, 1.5, 2, 60] as const

/** stable shuffle of answer order per question, so the right answer is not always first */
function order(q: Q): number[] {
  let h = 0
  for (const ch of q.q.uz) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const idx = q.opts.map((_, i) => i)
  for (let i = idx.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0
    const j = h % (i + 1)
    ;[idx[i], idx[j]] = [idx[j], idx[i]]
  }
  return idx
}

/* Mock player: no file, no download, no skipping past what was already watched. */
function Player({ lesson, topicNo, n, watched, onWatch }: { lesson: LessonT; topicNo: number; n: number; watched: number; onWatch: (v: number) => void }) {
  const { t, i18n } = useTranslation()
  const [pos, setPos] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1)
  const [hint, setHint] = useState(false)
  const dur = lesson.min * 60
  const maxRef = useRef(watched)
  maxRef.current = Math.max(maxRef.current, watched)

  useEffect(() => {
    setPos(0)
    setPlaying(false)
    maxRef.current = watched
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id])

  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => {
      setPos((x) => {
        const n = Math.min(1, x + (0.25 * speed) / dur)
        if (n > maxRef.current) {
          const step = Math.floor(n * 100) > Math.floor(maxRef.current * 100)
          maxRef.current = n
          if (step || n >= 1) onWatch(n)
        }
        if (n >= 1) setPlaying(false)
        return n
      })
    }, 250)
    return () => clearInterval(id)
  }, [playing, speed, dur, onWatch])

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const v = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    if (v > maxRef.current + 0.005) {
      setPos(maxRef.current)
      setHint(true)
      setTimeout(() => setHint(false), 2200)
    } else setPos(v)
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-[#0e1013] text-white" onContextMenu={(e) => e.preventDefault()}>
      <div className="relative aspect-video select-none">
        {/* the lesson's one idea, as the slide on screen */}
        <div className="absolute inset-0 flex flex-col justify-center px-6 sm:px-12">
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/45 sm:text-[12px]">{t('ac.kicker', { tp: topicNo, n })}</p>
          <p className="display mt-2 max-w-[560px] !text-white text-[20px] leading-tight sm:mt-3 sm:text-[32px]">{tr(lesson.key, i18n.language)}</p>
        </div>
        {/* watermark: the viewer's account, so screen recordings can be traced */}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-2 place-items-center opacity-[0.09]" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="-rotate-12 whitespace-nowrap text-[11px] sm:text-[13px]">
              talaba@misol.uz · ID 10482
            </span>
          ))}
        </div>
        {!playing && (
          <button
            type="button"
            onClick={() => (pos >= 1 ? (setPos(0), setPlaying(true)) : setPlaying(true))}
            aria-label={t('ac.player.play')}
            className="group absolute inset-0 flex items-end justify-start p-4 sm:p-6"
          >
            <span className="grid size-11 place-items-center rounded-full bg-white text-[#0e1013] transition-transform group-hover:scale-105 sm:size-14">
              <Play size={24} strokeWidth={1.75} className="ml-0.5" />
            </span>
          </button>
        )}
        {hint && <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-md bg-black/70 px-3 py-1.5 text-[12.5px]">{t('ac.player.noSkip')}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/10 px-3 py-2.5 sm:px-4">
        <button type="button" onClick={() => setPlaying((x) => !x)} aria-label={playing ? t('ac.player.pause') : t('ac.player.play')} className="grid size-8 place-items-center rounded-md hover:bg-white/10">
          {playing ? <Pause size={16} strokeWidth={1.75} /> : <Play size={16} strokeWidth={1.75} />}
        </button>
        <span className="num text-[12px] text-white/70">
          {mmss(pos * dur)} / {mmss(dur)}
        </span>
        <div className="order-last basis-full sm:order-none sm:basis-auto sm:flex-1">
          <div role="presentation" onClick={seek} className="relative h-5 cursor-pointer">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/15" />
            <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/30" style={{ width: `${maxRef.current * 100}%` }} />
            <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white" style={{ width: `${pos * 100}%` }} />
          </div>
        </div>
        <div className="ml-auto flex items-center gap-0.5 sm:ml-0" role="radiogroup" aria-label={t('ac.player.speed')}>
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={speed === s}
              onClick={() => setSpeed(s)}
              title={s === 60 ? t('ac.player.demoTip') : undefined}
              className={clsx('num rounded px-1.5 py-1 text-[11.5px]', speed === s ? 'bg-white/15 text-white' : 'text-white/55 hover:text-white')}
            >
              {s === 60 ? t('ac.player.demo') : `${s}×`}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* The AI teacher, right where questions come up: under the lesson, with ready questions */
const AI_QS = ['acadLesson', 'greeks', 'acadPath'] as const
function AiCard() {
  const { t } = useTranslation()
  const ai = useAssistant()
  return (
    <section className="rounded-2xl border border-accent/30 bg-accent-soft p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-ink">
            <Sparkles size={17} strokeWidth={1.75} />
          </span>
          <div>
            <p className="text-[16px] font-medium">{t('ac.aiCard.title')}</p>
            <p className="mt-0.5 text-[13.5px] leading-relaxed text-mut">{t('ac.aiCard.lead')}</p>
          </div>
        </div>
        <button type="button" onClick={() => ai.open()} className={btn('primary', 'md', 'shrink-0')}>
          {t('ac.askAi')}
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {AI_QS.map((id) => (
          <button key={id} type="button" onClick={() => ai.ask(id)} className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-left text-[13.5px] transition-colors hover:border-accent hover:bg-surface-2">
            {t(`ai.q.${id}`)}
          </button>
        ))}
      </div>
    </section>
  )
}

/* Quiz after a lesson, or a topic test: pass at 70%, retry as often as needed */
function Quiz({ qs, passed, onPass, title, lead }: { qs: Q[]; passed: boolean; onPass: (score: number) => void; title: string; lead: string }) {
  const { t, i18n } = useTranslation()
  const ai = useAssistant()
  const lang = i18n.language
  const [ans, setAns] = useState<(number | null)[]>(() => qs.map(() => null))
  const [sent, setSent] = useState(false)
  useEffect(() => (setAns(qs.map(() => null)), setSent(false)), [qs])
  const right = ans.filter((a, i) => a === qs[i].a).length
  const score = qs.length ? right / qs.length : 0
  const ok = score >= PASS

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[17px] font-medium">{title}</h2>
        {passed && (
          <span className="inline-flex items-center gap-1 text-[13px] text-pos">
            <CheckCircle2 size={14} strokeWidth={1.75} /> {t('ac.quiz.passed')}
          </span>
        )}
      </div>
      <p className="mt-1 text-[13.5px] text-mut">{lead}</p>
      <ol className="mt-5 space-y-6">
        {qs.map((q, qi) => (
          <li key={qi}>
            <p className="text-[15px] font-medium leading-snug">
              <span className="num text-dim">{qi + 1}.</span> {tr(q.q, lang)}
            </p>
            <div className="mt-3 grid gap-2" role="radiogroup" aria-label={tr(q.q, lang)}>
              {order(q).map((oi) => {
                const o = q.opts[oi]
                const chosen = ans[qi] === oi
                const good = sent && oi === q.a
                const bad = sent && chosen && oi !== q.a
                return (
                  <button
                    key={oi}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    disabled={sent}
                    onClick={() => setAns((a) => a.map((x, i) => (i === qi ? oi : x)))}
                    className={clsx(
                      'flex items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left text-[14px] transition-colors',
                      good ? 'border-pos bg-pos-soft' : bad ? 'border-neg bg-neg-soft' : chosen ? 'border-accent bg-accent-soft' : 'border-line hover:bg-surface-2',
                    )}
                  >
                    <span className={clsx('mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border', chosen ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong')}>
                      {chosen && <Check size={10} strokeWidth={3} />}
                    </span>
                    {tr(o, lang)}
                  </button>
                )
              })}
            </div>
            {sent && <p className={clsx('mt-2 text-[13.5px] leading-relaxed', ans[qi] === q.a ? 'text-mut' : 'text-ink')}>{tr(q.why, lang)}</p>}
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {!sent ? (
          <button
            type="button"
            disabled={ans.some((a) => a == null)}
            onClick={() => {
              setSent(true)
              if (ok) onPass(score)
            }}
            className={btn('primary', 'md')}
          >
            {t('ac.quiz.check')}
          </button>
        ) : (
          <>
            <p className={clsx('num text-[14px] font-medium', ok ? 'text-pos' : 'text-neg')}>
              {t('ac.quiz.score', { r: right, n: qs.length })} · {ok ? t('ac.quiz.ok') : t('ac.quiz.fail', { v: Math.round(PASS * 100) })}
            </p>
            {!ok && (
              <button type="button" onClick={() => (setAns(qs.map(() => null)), setSent(false))} className={btn('secondary', 'md')}>
                {t('ac.quiz.retry')}
              </button>
            )}
            {!ok && (
              <button type="button" onClick={() => ai.ask('acadLesson')} className={btn('ghost', 'md')}>
                <Sparkles size={15} strokeWidth={1.75} /> {t('ac.quiz.askAi')}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}

function Homework({ lesson }: { lesson: LessonT }) {
  const { t, i18n } = useTranslation()
  const { p, update } = useAcademy()
  const hw = p.hw[lesson.id]
  const [text, setText] = useState(hw?.text ?? '')
  const [edit, setEdit] = useState(!hw)
  useEffect(() => {
    if (hw?.status !== 'sent') return
    const id = setTimeout(() => update((x) => x.hw[lesson.id] && (x.hw[lesson.id].status = 'ai')), 1600)
    return () => clearTimeout(id)
  }, [hw?.status, lesson.id, update])
  if (!lesson.hw) return null

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[17px] font-medium">{t('ac.hw.title')}</h2>
        <span className="text-[12.5px] text-dim">{t('ac.hw.optional')}</span>
      </div>
      <p className="mt-2 text-[14.5px] leading-relaxed">{tr(lesson.hw, i18n.language)}</p>
      {edit ? (
        <>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder={t('ac.hw.ph')}
            className="mt-4 w-full resize-y rounded-lg border border-line bg-bg px-3.5 py-3 text-[14px] leading-relaxed outline-none focus:border-accent"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={text.trim().length < 10}
              onClick={() => {
                update((x) => (x.hw[lesson.id] = { text: text.trim(), at: new Date().toISOString(), status: 'sent' }))
                setEdit(false)
              }}
              className={btn('primary', 'md')}
            >
              {t('ac.hw.send')}
            </button>
            <span className="text-[12.5px] text-dim">{t('ac.hw.how')}</span>
          </div>
        </>
      ) : (
        hw && (
          <div className="mt-4 space-y-3">
            <p className="whitespace-pre-wrap rounded-lg bg-surface-2 px-3.5 py-3 text-[14px] leading-relaxed">{hw.text}</p>
            {hw.status === 'sent' ? (
              <p className="text-[13.5px] text-mut">{t('ac.hw.checking')}</p>
            ) : (
              <div className="rounded-lg border border-line px-3.5 py-3">
                <p className="flex items-center gap-1.5 text-[13px] font-medium">
                  <Sparkles size={14} strokeWidth={1.75} className="text-accent-text" /> {t('ac.hw.aiTitle')}
                </p>
                <p className="mt-1.5 text-[14px] leading-relaxed text-mut">{t('ac.hw.aiText')}</p>
                <p className="mt-2 text-[12.5px] text-dim">{hw.status === 'done' ? t('ac.hw.done') : t('ac.hw.wait')}</p>
              </div>
            )}
            <button type="button" onClick={() => setEdit(true)} className={btn('ghost', 'sm')}>
              {t('ac.hw.edit')}
            </button>
          </div>
        )
      )}
    </section>
  )
}

function StateIcon({ s, test }: { s: State; test: boolean }) {
  if (s === 'done') return <CheckCircle2 size={16} strokeWidth={1.75} className="text-pos" />
  if (s === 'locked' || s === 'paid') return <Lock size={15} strokeWidth={1.75} className="text-dim" />
  return test ? <ClipboardCheck size={16} strokeWidth={1.75} className="text-accent-text" /> : <CirclePlay size={16} strokeWidth={1.75} className="text-accent-text" />
}

function Outline({ c, active, onPick }: { c: Course; active: string; onPick?: () => void }) {
  const { t, i18n } = useTranslation()
  const { p, role } = useAcademy()
  const lang = i18n.language
  const list = itemsOf(c)
  const pr = courseProgress(c, p)
  return (
    <nav aria-label={t('ac.outline')}>
      <p className="text-[15px] font-medium">{tr(c.title, lang)}</p>
      <p className="num mt-0.5 text-[12.5px] text-dim">{t('ac.doneOf', { d: pr.done, n: pr.total })}</p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <div className="h-full rounded-full bg-accent" style={{ width: `${pr.share * 100}%` }} />
      </div>
      <div className="mt-4 space-y-4">
        {c.topics.map((tp, ti) => {
          const rows = list.map((x, i) => ({ ...x, i })).filter((x) => x.topic.id === tp.id)
          const done = rows.filter((x) => isDone(p, x.item)).length
          return (
            <div key={tp.id}>
              <p className="flex items-baseline justify-between gap-2 text-[12px] uppercase tracking-wide text-dim">
                <span>{t('ac.topicN', { n: ti + 1 })}: {tr(tp.title, lang)}</span>
                <span className="num shrink-0">
                  {done}/{rows.length}
                </span>
              </p>
              <ul className="mt-1.5">
                {rows.map((x) => {
                  const s = stateOf(c, x.i, p, role)
                  const on = x.item.id === active
                  return (
                    <li key={x.item.id}>
                      <Link
                        to={`/academy/${c.id}/${x.item.id}`}
                        onClick={onPick}
                        aria-current={on ? 'page' : undefined}
                        className={clsx(
                          'flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] transition-colors',
                          on ? 'bg-accent-soft text-ink' : 'hover:bg-surface-2',
                          (s === 'locked' || s === 'paid') && !on && 'text-dim',
                        )}
                      >
                        <span className="mt-0.5 shrink-0">
                          <StateIcon s={s} test={x.item.kind === 'test'} />
                        </span>
                        <span className="min-w-0 flex-1 leading-snug">{itemTitle(x, lang, t)}</span>
                        {x.item.kind === 'lesson' && <span className="num shrink-0 text-[12px] text-dim">{x.item.min}′</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    </nav>
  )
}

/** /academy/:course → the next thing to study in it */
export function CourseRedirect() {
  const { course } = useParams()
  const { p, role } = useAcademy()
  const c = courseOf(course ?? '')
  if (!c || c.soon) return <Navigate to="/academy" replace />
  const list = itemsOf(c)
  const r = resumeOf({ ...p, last: undefined }, role)
  const idx = r && r.c.id === c.id ? r.idx : Math.max(0, list.findIndex((_, i) => !['done', 'paid'].includes(stateOf(c, i, p, role))))
  return <Navigate to={`/academy/${c.id}/${list[idx].item.id}`} replace />
}

export default function LessonPage() {
  const { course, item } = useParams()
  const { t, i18n } = useTranslation()
  const { p, role, setRole, update } = useAcademy()
  const [sheet, setSheet] = useState(false)
  const lang = i18n.language
  const c = courseOf(course ?? '')
  const list = useMemo(() => (c ? itemsOf(c) : []), [c])
  const idx = list.findIndex((x) => x.item.id === item)
  const row = list[idx]
  const state = c && row ? stateOf(c, idx, p, role) : 'locked'
  const open = state !== 'locked' && state !== 'paid'

  useEffect(() => {
    if (c && row && open) update((x) => (x.last = { c: c.id, i: row.item.id }))
  }, [c, row, open, update])

  const testQs = useMemo(() => (row?.item.kind === 'test' ? testQuestions(row.topic) : []), [row])
  const onWatch = useMemo(() => (v: number) => row && update((x) => (x.watch[row.item.id] = Math.max(x.watch[row.item.id] ?? 0, v))), [row, update])

  if (!c || c.soon) return <Navigate to="/academy" replace />
  if (!row) return <Navigate to={`/academy/${c.id}`} replace />

  const topicNo = c.topics.indexOf(row.topic) + 1
  const prev = list[idx - 1]
  const next = list[idx + 1]
  const nextOpen = next ? !['locked', 'paid'].includes(stateOf(c, idx + 1, p, role)) : false
  const watched = row.item.kind === 'lesson' ? (p.watch[row.item.id] ?? 0) : 0
  const lesson = row.item.kind === 'lesson' ? row.item : null

  return (
    <div className="wrap pb-24 pt-6 sm:pt-10">
      <div className="flex items-center justify-between gap-3">
        <Link to="/academy" className="inline-flex items-center gap-1.5 text-[13.5px] text-mut hover:text-ink">
          <ArrowLeft size={15} strokeWidth={1.75} /> {t('nav.top.academy')}
        </Link>
        <button type="button" onClick={() => setSheet(true)} className={btn('secondary', 'sm', 'lg:hidden')}>
          <ListTree size={15} strokeWidth={1.75} /> {t('ac.outline')}
        </button>
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {!open ? (
            <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
              <Lock size={20} strokeWidth={1.75} className="text-dim" />
              <h1 className="mt-4 text-[22px] font-medium leading-snug">{itemTitle(row, lang, t)}</h1>
              {state === 'paid' ? (
                <>
                  <p className="mt-2 max-w-[520px] text-[14.5px] leading-relaxed text-mut">{t('ac.lock.paid')}</p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link to="/pricing" className={btn('primary', 'md')}>
                      {t('ac.lock.plans')}
                    </Link>
                    <button type="button" onClick={() => setRole('student')} className={btn('secondary', 'md')}>
                      {t('ac.lock.asStudent')}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-2 text-[14.5px] text-mut">{t('ac.lock.after', { x: itemTitle(prev, lang, t) })}</p>
                  <Link to={`/academy/${c.id}/${prev.item.id}`} className={btn('primary', 'md', 'mt-5')}>
                    {t('ac.lock.goPrev')} <ArrowRight size={15} strokeWidth={1.75} />
                  </Link>
                </>
              )}
            </section>
          ) : lesson ? (
            <>
              <Player lesson={lesson} topicNo={topicNo} n={row.n} watched={watched} onWatch={onWatch} />
              <section>
                <p className="text-[12px] uppercase tracking-[0.12em] text-dim">
                  {t('ac.topicN', { n: topicNo })}: {tr(row.topic.title, lang)} · {t('ac.lessonN', { n: row.n })}
                </p>
                <h1 className="display mt-2 text-[28px] leading-tight sm:text-[34px]">{tr(lesson.title, lang)}</h1>
                <p className="num mt-2 text-[13.5px] text-mut">
                  {t('ac.min', { v: lesson.min })} ·{' '}
                  {watched >= WATCHED ? <span className="text-pos">{t('ac.watchedAll')}</span> : t('ac.watchRule', { v: Math.round(watched * 100) })}
                </p>
                <p className="mt-4 max-w-[680px] text-[15px] leading-relaxed">{tr(lesson.desc, lang)}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  {lesson.try && (
                    <Link to={lesson.try === 'calculator' ? '/calculator' : '/demo'} className={btn('secondary', 'md')}>
                      {t(`ac.try.${lesson.try}`)} <ArrowRight size={15} strokeWidth={1.75} />
                    </Link>
                  )}
                </div>
              </section>
              <AiCard />
              {watched >= WATCHED ? (
                <Quiz
                  qs={lesson.quiz}
                  passed={!!p.quiz[lesson.id]}
                  onPass={() => update((x) => (x.quiz[lesson.id] = true))}
                  title={t('ac.quiz.title')}
                  lead={t('ac.quiz.lead', { n: lesson.quiz.length })}
                />
              ) : (
                <section className="flex items-start gap-3 rounded-2xl border border-dashed border-line p-5 text-[14px] text-mut">
                  <Lock size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" /> {t('ac.quiz.locked')}
                </section>
              )}
              <Homework lesson={lesson} />
            </>
          ) : (
            <>
              <section>
                <p className="text-[12px] uppercase tracking-[0.12em] text-dim">{t('ac.topicN', { n: topicNo })}</p>
                <h1 className="display mt-2 text-[28px] leading-tight sm:text-[34px]">{itemTitle(row, lang, t)}</h1>
                <p className="mt-2 text-[14.5px] text-mut">{t('ac.test.lead', { n: testQs.length, v: Math.round(PASS * 100) })}</p>
                {(p.test[row.item.id] ?? 0) > 0 && <p className="num mt-1 text-[13.5px] text-mut">{t('ac.test.best', { v: Math.round((p.test[row.item.id] ?? 0) * 100) })}</p>}
              </section>
              <Quiz
                qs={testQs}
                passed={isDone(p, row.item)}
                onPass={(s) => update((x) => (x.test[row.item.id] = Math.max(x.test[row.item.id] ?? 0, s)))}
                title={t('ac.test.qs')}
                lead={t('ac.test.qsLead')}
              />
            </>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            {prev ? (
              <Link to={`/academy/${c.id}/${prev.item.id}`} className="inline-flex items-center gap-1.5 text-[14px] text-mut hover:text-ink">
                <ArrowLeft size={15} strokeWidth={1.75} /> {itemTitle(prev, lang, t)}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              nextOpen ? (
                <Link to={`/academy/${c.id}/${next.item.id}`} className={btn('primary', 'md')}>
                  {t('ac.next')}: {itemTitle(next, lang, t)} <ArrowRight size={15} strokeWidth={1.75} />
                </Link>
              ) : (
                <span className="text-[13.5px] text-dim">{stateOf(c, idx + 1, p, role) === 'paid' ? t('ac.lock.nextPaid') : t('ac.lock.nextAfter')}</span>
              )
            ) : (
              courseProgress(c, p).done === list.length && <span className="text-[14px] font-medium text-pos">{t('ac.courseDone')}</span>
            )}
          </div>
        </div>

        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-24 rounded-2xl border border-line bg-surface p-5">
            <Outline c={c} active={row.item.id} />
          </div>
        </aside>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title={t('ac.outline')}>
        <Outline c={c} active={row.item.id} onPick={() => setSheet(false)} />
      </Sheet>
    </div>
  )
}
