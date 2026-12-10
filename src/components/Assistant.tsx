import { clsx } from 'clsx'
import { Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowUp, Check, FileText, History, Loader2, Paperclip, Sparkles, Square, SquarePen, Trash2, X } from 'lucide-react'
import { AssistantCtx } from '../lib/ai/context'
import { answer, attachAnswer, fallback, match, pageOf, questions } from '../lib/ai/script'
import type { Answer, Block, Question } from '../lib/ai/types'
import { MiniPayoff } from '../pages/demo/bits'
import { usePhone } from './controls'
import { Tag, btn } from './ui'

/** an attached file; images keep a small preview (data URL) so they survive a reload */
type Att = { id: number; name: string; size: number; image: boolean; url?: string }
type Msg =
  | { id: number; role: 'user'; text: string; files?: Att[] }
  | { id: number; role: 'ai'; ans: Answer; step: number; shown: number; done: boolean; stopped?: boolean }
type Chat = { id: string; title: string; at: number; msgs: Msg[] }

const KEY = 'ouz_ai_chats'
const MAX_CHATS = 30
const MAX_FILES = 4
const MAX_SIZE = 10 * 1024 * 1024
const ACCEPT = 'image/*,.pdf,.csv,.xls,.xlsx,.txt'

let seq = Date.now()

function loadChats(): Chat[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
/** answers still revealing are saved as finished, so a reload shows them whole */
function saveChats(chats: Chat[]) {
  const done = (keepImg: boolean) =>
    chats.map((c) => ({
      ...c,
      msgs: c.msgs.map((m) =>
        m.role === 'ai'
          ? m.done ? m : { ...m, step: m.ans.steps.length, shown: m.ans.blocks.length, done: true }
          : keepImg ? m : { ...m, files: m.files?.map(({ url: _u, ...f }) => f) },
      ),
    }))
  try {
    localStorage.setItem(KEY, JSON.stringify(done(true)))
  } catch {
    try {
      localStorage.setItem(KEY, JSON.stringify(done(false))) // storage full: drop the image previews
    } catch {
      /* nothing more to do in a prototype */
    }
  }
}

/** images are shrunk to a small preview; other files keep only their name and size */
function readFile(f: File): Promise<Att> {
  const base = { id: ++seq, name: f.name, size: f.size, image: f.type.startsWith('image/') }
  if (!base.image) return Promise.resolve(base)
  return new Promise((res) => {
    const src = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, 640 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(src)
      res({ ...base, url: c.toDataURL('image/jpeg', 0.8) })
    }
    img.onerror = () => (URL.revokeObjectURL(src), res({ ...base, image: false }))
    img.src = src
  })
}

const fmtSize = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`)

export function AssistantProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const phone = usePhone()
  const page = pageOf(pathname)
  const [open, setOpen] = useState(false)
  const [chats, setChats] = useState<Chat[]>(loadChats)
  const [cur, setCurState] = useState<string | null>(null) // null: a new, empty chat
  const curRef = useRef<string | null>(null)
  const setCur = useCallback((id: string | null) => {
    curRef.current = id
    setCurState(id)
  }, [])
  const msgs = useMemo(() => chats.find((c) => c.id === cur)?.msgs ?? [], [chats, cur])

  useEffect(() => saveChats(chats), [chats])

  const setMsgs = useCallback((f: (m: Msg[]) => Msg[]) => {
    setChats((cs) => cs.map((c) => (c.id === curRef.current ? { ...c, msgs: f(c.msgs) } : c)))
  }, [])

  const send = useCallback(
    (text: string, id?: string, files: Att[] = []) => {
      const qid = files.length ? null : (id ?? match(text, page))
      const ans = files.length ? attachAnswer(t, files) : qid ? answer(t, qid) : fallback(t)
      const add: Msg[] = [
        { id: ++seq, role: 'user', text, files: files.length ? files : undefined },
        { id: ++seq, role: 'ai', ans, step: 0, shown: 0, done: false },
      ]
      const now = Date.now()
      const cid = curRef.current
      if (cid && chats.some((c) => c.id === cid)) {
        setChats((cs) =>
          cs.map((c) =>
            c.id === cid
              ? { ...c, at: now, msgs: [...c.msgs.map((x) => (x.role === 'ai' && !x.done ? { ...x, done: true, stopped: true } : x)), ...add] }
              : c,
          ),
        )
      } else {
        const nid = String(++seq)
        const title = (text || files[0]?.name || '').slice(0, 80)
        setChats((cs) => [{ id: nid, title, at: now, msgs: add }, ...cs].slice(0, MAX_CHATS))
        setCur(nid)
      }
    },
    [page, t, chats, setCur],
  )

  const api = useMemo(
    () => ({
      open: () => setOpen(true),
      ask: (id: string) => {
        setOpen(true)
        send(t(`ai.q.${id}`), id)
      },
    }),
    [send, t],
  )

  // phones: the panel is a full screen, so leaving the page closes it
  useEffect(() => {
    if (phone) setOpen(false)
  }, [pathname, phone])

  const remove = (id: string) => {
    setChats((cs) => cs.filter((c) => c.id !== id))
    if (curRef.current === id) setCur(null)
  }

  return (
    <AssistantCtx.Provider value={api}>
      {children}
      {open && (
        <Panel
          phone={phone}
          page={page}
          msgs={msgs}
          setMsgs={setMsgs}
          send={send}
          chats={chats}
          cur={cur}
          onOpenChat={setCur}
          onNew={() => setCur(null)}
          onDelete={remove}
          onClose={() => setOpen(false)}
        />
      )}
    </AssistantCtx.Provider>
  )
}

type PanelProps = {
  phone: boolean
  page: ReturnType<typeof pageOf>
  msgs: Msg[]
  setMsgs: (f: (m: Msg[]) => Msg[]) => void
  send: (text: string, id?: string, files?: Att[]) => void
  chats: Chat[]
  cur: string | null
  onOpenChat: (id: string) => void
  onNew: () => void
  onDelete: (id: string) => void
  onClose: () => void
}

function Panel({ phone, page, msgs, setMsgs, send, chats, cur, onOpenChat, onNew, onDelete, onClose }: PanelProps) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [files, setFiles] = useState<Att[]>([])
  const [err, setErr] = useState('')
  const [view, setView] = useState<'chat' | 'history'>('chat')
  const [drag, setDrag] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const qs = questions(t, page)
  const last = msgs[msgs.length - 1]
  const busy = last?.role === 'ai' && !last.done

  // reveal: steps one by one, then the answer block by block
  useEffect(() => {
    if (!last || last.role !== 'ai' || last.done) return
    const { step, shown, ans } = last
    const ms = step < ans.steps.length ? 650 : shown === 0 ? 420 : 240
    const id = window.setTimeout(() => {
      setMsgs((m) =>
        m.map((x) => {
          if (x.id !== last.id || x.role !== 'ai') return x
          if (x.step < x.ans.steps.length) return { ...x, step: x.step + 1 }
          if (x.shown < x.ans.blocks.length) return { ...x, shown: x.shown + 1, done: x.shown + 1 >= x.ans.blocks.length }
          return { ...x, done: true }
        }),
      )
    }, ms)
    return () => clearTimeout(id)
  }, [last, setMsgs])

  useEffect(() => {
    if (view === 'chat') scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, view])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    let prev = ''
    if (phone) {
      prev = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', esc)
      if (phone) document.body.style.overflow = prev
    }
  }, [onClose, phone])

  useEffect(() => {
    if (!err) return
    const id = window.setTimeout(() => setErr(''), 4000)
    return () => clearTimeout(id)
  }, [err])

  const addFiles = async (list: FileList | File[] | null) => {
    const arr = Array.from(list ?? [])
    if (!arr.length) return
    const big = arr.find((f) => f.size > MAX_SIZE)
    if (big) setErr(t('ai.tooBig', { name: big.name }))
    const ok = arr.filter((f) => f.size <= MAX_SIZE)
    const room = MAX_FILES - files.length
    if (ok.length > room) setErr(t('ai.tooMany'))
    const read = await Promise.all(ok.slice(0, Math.max(0, room)).map(readFile))
    setFiles((fs) => [...fs, ...read].slice(0, MAX_FILES))
    setView('chat')
    input.current?.focus()
  }

  const submit = () => {
    const v = text.trim()
    if ((!v && !files.length) || busy) return
    send(v, undefined, files)
    setText('')
    setFiles([])
    if (input.current) input.current.style.height = 'auto'
    input.current?.focus()
  }
  const stop = () => setMsgs((m) => m.map((x) => (x.role === 'ai' && !x.done ? { ...x, done: true, stopped: true } : x)))
  const iconBtn = 'grid h-10 w-10 place-items-center rounded-md text-dim hover:text-ink'

  const body = (
    <aside
      role="dialog"
      aria-label={t('ai.name')}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        addFiles(e.dataTransfer.files)
      }}
      className={clsx(
        'fixed z-[75] flex flex-col bg-surface',
        phone ? 'sheet-up inset-0 pt-[env(safe-area-inset-top)]' : 'sheet-right bottom-0 right-0 top-0 w-[420px] border-l border-line-strong shadow-[-24px_0_60px_-30px_rgb(0_0_0/0.55)]',
      )}
    >
      <header className="flex h-14 flex-none items-center gap-2 border-b border-line px-4">
        {view === 'history' ? (
          <>
            <button type="button" onClick={() => setView('chat')} aria-label={t('ai.back')} title={t('ai.back')} className={clsx(iconBtn, '-ml-2')}>
              <ArrowLeft size={18} strokeWidth={1.75} />
            </button>
            <h2 className="text-[15px] font-medium">{t('ai.history')}</h2>
          </>
        ) : (
          <>
            <Sparkles size={16} strokeWidth={1.75} className="text-accent-text" />
            <h2 className="text-[15px] font-medium">{t('ai.name')}</h2>
            <Tag className="ml-1">{t('ai.previewTag')}</Tag>
          </>
        )}
        <div className="ml-auto flex items-center">
          {view === 'chat' && (
            <button type="button" onClick={() => setView('history')} title={t('ai.history')} aria-label={t('ai.history')} className={iconBtn}>
              <History size={17} strokeWidth={1.75} />
            </button>
          )}
          {(msgs.length > 0 || view === 'history') && (
            <button type="button" onClick={() => (onNew(), setView('chat'))} title={t('ai.newChat')} aria-label={t('ai.newChat')} className={iconBtn}>
              <SquarePen size={16} strokeWidth={1.75} />
            </button>
          )}
          <button type="button" onClick={onClose} aria-label={t('ai.close')} className={clsx(iconBtn, '-mr-2')}>
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {view === 'history' ? (
        <HistoryList chats={chats} cur={cur} onOpen={(id) => (onOpenChat(id), setView('chat'))} onDelete={onDelete} />
      ) : (
        <>
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5">
            {msgs.length === 0 ? (
              <div>
                <p className="display text-[24px] leading-tight">{t('ai.hello')}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-mut">{t('ai.helloLead')}</p>
                {qs.page.length > 0 && <QList title={t('ai.forPage')} items={qs.page} onPick={(q) => send(q.label, q.id)} />}
                <QList title={t('ai.general')} items={qs.general} onPick={(q) => send(q.label, q.id)} />
              </div>
            ) : (
              <div className="grid gap-5">
                {msgs.map((m) =>
                  m.role === 'user' ? (
                    <UserMsg key={m.id} m={m} />
                  ) : (
                    <AiMsg key={m.id} m={m} isLast={m === last} onPick={(id) => send(t(`ai.q.${id}`), id)} onLink={phone ? onClose : undefined} />
                  ),
                )}
              </div>
            )}
          </div>

          <div className="flex-none border-t border-line px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
            {err && <p role="alert" className="mb-2 rounded-md bg-neg/10 px-3 py-2 text-[12.5px] text-neg">{err}</p>}
            <div className="rounded-xl border border-line-strong bg-bg focus-within:border-mut">
              {files.length > 0 && (
                <div className="flex gap-2 overflow-x-auto px-2.5 pt-2.5 [scrollbar-width:none]">
                  {files.map((f) => (
                    <div key={f.id} className="relative flex-none">
                      {f.url ? (
                        <img src={f.url} alt={f.name} className="h-14 w-14 rounded-lg border border-line object-cover" />
                      ) : (
                        <div className="flex h-14 w-44 items-center gap-2 rounded-lg border border-line bg-surface px-2.5">
                          <FileText size={18} strokeWidth={1.5} className="flex-none text-accent-text" />
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] leading-tight">{f.name}</p>
                            <p className="num text-[11px] text-dim">{fmtSize(f.size)}</p>
                          </div>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setFiles((fs) => fs.filter((x) => x.id !== f.id))}
                        aria-label={`${t('ai.removeFile')}: ${f.name}`}
                        className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full border border-line-strong bg-surface text-mut hover:text-ink"
                      >
                        <X size={11} strokeWidth={2} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-end gap-1.5 px-2 py-2">
                <button type="button" onClick={() => picker.current?.click()} disabled={files.length >= MAX_FILES} aria-label={t('ai.attach')} title={t('ai.attachHint')} className="grid h-8 w-8 flex-none place-items-center rounded-lg text-dim transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-35">
                  <Paperclip size={16} strokeWidth={1.75} />
                </button>
                <input
                  ref={picker}
                  type="file"
                  multiple
                  accept={ACCEPT}
                  className="hidden"
                  onChange={(e) => {
                    addFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
                <textarea
                  ref={input}
                  rows={1}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value)
                    e.target.style.height = 'auto'
                    e.target.style.height = Math.min(120, e.target.scrollHeight) + 'px'
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      submit()
                    }
                  }}
                  onPaste={(e) => {
                    if (e.clipboardData.files.length) {
                      e.preventDefault()
                      addFiles(e.clipboardData.files)
                    }
                  }}
                  placeholder={t('ai.placeholder')}
                  aria-label={t('ai.placeholder')}
                  className="max-h-[120px] min-h-[24px] flex-1 resize-none bg-transparent py-1 text-[14.5px] leading-snug outline-none placeholder:text-dim"
                />
                {busy ? (
                  <button type="button" onClick={stop} aria-label={t('ai.stop')} title={t('ai.stop')} className="grid h-8 w-8 flex-none place-items-center rounded-lg border border-line-strong text-ink">
                    <Square size={11} fill="currentColor" />
                  </button>
                ) : (
                  <button type="button" onClick={submit} disabled={!text.trim() && !files.length} aria-label={t('ai.send')} className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-accent text-accent-ink disabled:opacity-35">
                    <ArrowUp size={16} strokeWidth={2} />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-2 text-center text-[11.5px] leading-snug text-dim">{t('ai.disclaimer')}</p>
          </div>
        </>
      )}

      {drag && (
        <div className="pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-xl border-2 border-dashed border-accent bg-surface/90">
          <div className="text-center">
            <Paperclip size={22} strokeWidth={1.75} className="mx-auto text-accent-text" />
            <p className="mt-2 text-[14px] font-medium">{t('ai.drop')}</p>
            <p className="mt-1 text-[12px] text-dim">{t('ai.attachHint')}</p>
          </div>
        </div>
      )}
    </aside>
  )
  return createPortal(body, document.body)
}

function UserMsg({ m }: { m: Extract<Msg, { role: 'user' }> }) {
  const imgs = m.files?.filter((f) => f.url) ?? []
  const docs = m.files?.filter((f) => !f.url) ?? []
  return (
    <div className="ml-10 grid justify-items-end gap-1.5">
      {imgs.length > 0 && (
        <div className="flex flex-wrap justify-end gap-1.5">
          {imgs.map((f) => (
            <img key={f.id} src={f.url} alt={f.name} className={clsx('rounded-xl border border-line object-cover', imgs.length === 1 ? 'max-h-48 max-w-[240px]' : 'h-24 w-24')} />
          ))}
        </div>
      )}
      {docs.map((f) => (
        <div key={f.id} className="flex max-w-[260px] items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2">
          <FileText size={18} strokeWidth={1.5} className="flex-none text-accent-text" />
          <div className="min-w-0">
            <p className="truncate text-[13px] leading-tight">{f.name}</p>
            <p className="num text-[11px] text-dim">{fmtSize(f.size)}</p>
          </div>
        </div>
      ))}
      {m.text && <div className="rounded-xl rounded-br-sm bg-surface-2 px-3.5 py-2.5 text-[14px] leading-snug">{m.text}</div>}
    </div>
  )
}

function HistoryList({ chats, cur, onOpen, onDelete }: { chats: Chat[]; cur: string | null; onOpen: (id: string) => void; onDelete: (id: string) => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'uz' ? 'uz-Latn' : i18n.language
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const sorted = [...chats].sort((a, b) => b.at - a.at)
  const groups = [
    { k: 'today', items: sorted.filter((c) => c.at >= start.getTime()) },
    { k: 'earlier', items: sorted.filter((c) => c.at < start.getTime()) },
  ].filter((g) => g.items.length)
  const when = (at: number) =>
    at >= start.getTime()
      ? new Date(at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })
      : new Date(at).toLocaleDateString(lang, { day: 'numeric', month: 'short' })

  if (!chats.length)
    return (
      <div className="grid flex-1 place-items-center px-8 text-center">
        <div>
          <History size={22} strokeWidth={1.5} className="mx-auto text-dim" />
          <p className="mt-3 text-[14px] text-mut">{t('ai.historyEmpty')}</p>
        </div>
      </div>
    )
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3">
      {groups.map((g) => (
        <section key={g.k} className="mb-3">
          <p className="px-2.5 pb-1.5 pt-1 text-[12px] text-dim">{t(`ai.${g.k}`)}</p>
          <ul>
            {g.items.map((c) => (
              <li key={c.id} className={clsx('group flex items-center rounded-lg transition-colors hover:bg-surface-2', c.id === cur && 'bg-surface-2')}>
                <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 px-2.5 py-2.5 text-left">
                  <p className="truncate text-[14px] leading-snug">{c.title}</p>
                  <p className="num mt-0.5 text-[11.5px] text-dim">{when(c.at)}</p>
                </button>
                <button type="button" onClick={() => onDelete(c.id)} aria-label={`${t('ai.del')}: ${c.title}`} title={t('ai.del')} className="mr-1 grid h-9 w-9 flex-none place-items-center rounded-md text-dim hover:text-neg sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover:opacity-100">
                  <Trash2 size={15} strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function QList({ title, items, onPick }: { title: string; items: Question[]; onPick: (q: Question) => void }) {
  return (
    <div className="mt-6">
      <p className="text-[12px] text-dim">{title}</p>
      <ul className="mt-2 grid gap-1.5">
        {items.map((q) => (
          <li key={q.id}>
            <button type="button" onClick={() => onPick(q)} className="w-full rounded-lg border border-line px-3.5 py-2.5 text-left text-[14px] leading-snug transition-colors hover:border-line-strong hover:bg-surface-2">
              {q.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function AiMsg({ m, isLast, onPick, onLink }: { m: Extract<Msg, { role: 'ai' }>; isLast: boolean; onPick: (id: string) => void; onLink?: () => void }) {
  const { t } = useTranslation()
  const { ans, step, shown, done, stopped } = m
  const stepsDone = step >= ans.steps.length
  const thinking = !done && stepsDone && shown === 0
  return (
    <div className="grid gap-3">
      {ans.steps.length > 0 && (
        <ul className="grid gap-1.5">
          {ans.steps.slice(0, done ? (stopped ? step : ans.steps.length) : step + 1).map((s, i) => {
            const ok = i < step || (done && !stopped)
            return (
              <li key={i} className="flex items-center gap-2 text-[12.5px] text-dim">
                {ok ? <Check size={13} strokeWidth={2} className="text-pos" /> : <Loader2 size={13} strokeWidth={2} className="animate-spin" />}
                {s}
              </li>
            )
          })}
        </ul>
      )}
      {thinking && (
        <div className="flex items-center gap-1 py-1" aria-label={t('ai.thinking')}>
          {[0, 1, 2].map((i) => (
            <i key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-dim" style={{ animationDelay: `${i * 160}ms` }} />
          ))}
        </div>
      )}
      {ans.blocks.slice(0, shown).map((b, i) => (
        <div key={i} className="fade-in">
          <BlockView b={b} onLink={onLink} />
        </div>
      ))}
      {stopped && <p className="text-[12.5px] italic text-dim">{t('ai.stopped')}</p>}
      {done && !stopped && isLast && ans.follow && ans.follow.length > 0 && (
        <div className="mt-1">
          <p className="text-[12px] text-dim">{t('ai.more')}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ans.follow.map((id) => (
              <button key={id} type="button" onClick={() => onPick(id)} className="rounded-full border border-line px-3 py-1.5 text-left text-[13px] leading-snug text-mut transition-colors hover:border-line-strong hover:text-ink">
                {t(`ai.q.${id}`)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** **bold** only */
function Rich({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g)
  return (
    <>
      {parts.map((p, i) => (i % 2 ? <strong key={i} className="font-semibold text-ink">{p}</strong> : <Fragment key={i}>{p}</Fragment>))}
    </>
  )
}

function StatGrid({ items, flat }: { items: { label: string; value: string; tone?: 'pos' | 'neg' }[]; flat?: boolean }) {
  return (
    <dl className={clsx('grid grid-cols-2 gap-px overflow-hidden bg-line', !flat && 'rounded-lg border border-line')}>
      {items.map((s) => (
        <div key={s.label} className="bg-surface px-3 py-2.5">
          <dt className="text-[11.5px] text-dim">{s.label}</dt>
          <dd className={clsx('num mt-0.5 text-[15px]', s.tone === 'pos' && 'text-pos', s.tone === 'neg' && 'text-neg')}>{s.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function BlockView({ b, onLink }: { b: Block; onLink?: () => void }) {
  switch (b.k) {
    case 'p':
      return <p className="text-[14.5px] leading-relaxed text-mut"><Rich text={b.text} /></p>
    case 'h':
      return <p className="text-[13px] font-medium text-ink">{b.text}</p>
    case 'list':
      return (
        <ul className="grid gap-2 text-[14px] leading-relaxed text-mut">
          {b.items.map((x, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="mt-[9px] h-1 w-1 flex-none rounded-full bg-accent" />
              <span><Rich text={x} /></span>
            </li>
          ))}
        </ul>
      )
    case 'stats':
      return <StatGrid items={b.items} />
    case 'card':
      return (
        <div className="overflow-hidden rounded-lg border border-line">
          <div className="px-3.5 pt-3">
            <p className="text-[14px] font-medium">{b.title}</p>
            {b.sub && <p className="num mt-0.5 text-[12px] text-dim">{b.sub}</p>}
          </div>
          <div className="px-1 py-2">
            <MiniPayoff legs={b.legs} cost={b.cost} spot={b.spot} />
          </div>
          <div className="border-t border-line">
            <StatGrid flat items={b.stats} />
          </div>
        </div>
      )
    case 'actions':
      return (
        <div className="flex flex-wrap gap-2">
          {b.items.map((a) => (
            <Link key={a.to} to={a.to} onClick={onLink} className={btn('secondary', 'sm')}>
              {a.label}
            </Link>
          ))}
        </div>
      )
  }
}

/** small "Ask AI" button for page headers: opens the assistant on a page question */
export function AskButton({ q, className }: { q: string; className?: string }) {
  const { t } = useTranslation()
  const ai = useContext(AssistantCtx)
  return (
    <button type="button" onClick={() => ai.ask(q)} className={btn('secondary', 'sm', className)}>
      <Sparkles size={14} strokeWidth={1.75} className="text-accent-text" />
      {t('ai.short')}
    </button>
  )
}
