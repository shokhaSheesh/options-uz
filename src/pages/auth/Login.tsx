import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import { ArrowLeft, BookOpenCheck, Check, LineChart, Send, Sparkles } from 'lucide-react'
import { btn, GoogleG } from '../../components/ui'
import { useAuth, type Level, type Method } from '../../lib/auth'

type Step = 'start' | 'code' | 'tg' | 'welcome'
const okEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())

/* 6 boxes, one digit each; paste fills them all */
export function CodeInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const set = (i: number, d: string) => {
    const arr = value.padEnd(6, ' ').split('')
    arr[i] = d || ' '
    onChange(arr.join('').trimEnd())
  }
  return (
    <div role="group" aria-label={label} className="flex justify-between gap-2">
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`${label} ${i + 1}`}
          maxLength={1}
          value={value[i]?.trim() ?? ''}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, '').slice(-1)
            set(i, d)
            if (d && i < 5) refs.current[i + 1]?.focus()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !value[i]?.trim() && i > 0) refs.current[i - 1]?.focus()
          }}
          onPaste={(e) => {
            const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
            if (d) (e.preventDefault(), onChange(d), refs.current[Math.min(5, d.length)]?.focus())
          }}
          className="num h-14 w-full min-w-0 rounded-lg border border-line bg-bg text-center text-[22px] outline-none transition-colors focus:border-accent"
        />
      ))}
    </div>
  )
}

const LEVELS: Level[] = ['new', 'some', 'pro']

export default function Login() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const next = sp.get('next') || ''
  const { user, signIn, update } = useAuth()
  const [step, setStep] = useState<Step>('start')
  const [email, setEmail] = useState('')
  const [touched, setTouched] = useState(false)
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(0)
  const [name, setName] = useState('')
  const [level, setLevel] = useState<Level | null>(null)
  const [busy, setBusy] = useState<Method | null>(null)

  useEffect(() => {
    if (left <= 0) return
    const id = setTimeout(() => setLeft((x) => x - 1), 1000)
    return () => clearTimeout(id)
  }, [left])

  // a code of 6 digits signs in by itself
  useEffect(() => {
    if (step === 'code' && code.length === 6 && /^\d{6}$/.test(code)) finish('email', email.trim())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step])

  const done = (lv?: Level | null) => nav(next || (lv === 'pro' ? '/calculator' : '/academy'), { replace: true })

  function finish(m: Method, mail?: string) {
    setBusy(m)
    setTimeout(() => {
      signIn(m, mail)
      setBusy(null)
      setName(m === 'email' ? '' : 'Jasur Karimov')
      setStep('welcome')
    }, 700)
  }

  if (user && step !== 'welcome') return <Navigate to={next || '/profile'} replace />

  const bad = touched && !okEmail(email)

  return (
    <div className="wrap grid min-h-[calc(100vh-56px)] grid-cols-[minmax(0,1fr)] items-start gap-10 pb-24 pt-8 sm:pt-14 lg:grid-cols-12 lg:gap-12">
      <section className="mx-auto w-full max-w-[440px] lg:col-span-6 lg:col-start-2 lg:mx-0">
        {step === 'start' && (
          <>
            <h1 className="display text-[32px] leading-[1.1] sm:text-[40px]">{t('auth.title')}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-mut">{t('auth.lead')}</p>
            <div className="mt-8 grid gap-3">
              <button type="button" disabled={!!busy} onClick={() => finish('google')} className={btn('secondary', 'lg', 'w-full justify-center')}>
                <GoogleG size={17} /> {busy === 'google' ? t('auth.wait') : t('auth.google')}
              </button>
              <button type="button" disabled={!!busy} onClick={() => setStep('tg')} className={btn('secondary', 'lg', 'w-full justify-center')}>
                <Send size={16} strokeWidth={1.75} className="text-[#2AABEE]" /> {t('auth.telegram')}
              </button>
            </div>
            <div className="my-6 flex items-center gap-3 text-[12.5px] text-dim">
              <span className="h-px flex-1 bg-line" />
              {t('auth.or')}
              <span className="h-px flex-1 bg-line" />
            </div>
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                setTouched(true)
                if (!okEmail(email)) return
                setCode('')
                setLeft(45)
                setStep('code')
              }}
            >
              <label htmlFor="em" className="text-[13px] text-mut">
                {t('auth.email')}
              </label>
              <input
                id="em"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => email && setTouched(true)}
                placeholder="ism@misol.uz"
                aria-invalid={bad}
                aria-describedby={bad ? 'em-err' : undefined}
                className={clsx('mt-1.5 h-12 w-full rounded-lg border bg-bg px-3.5 text-[15px] outline-none transition-colors focus:border-accent', bad ? 'border-neg' : 'border-line')}
              />
              {bad && (
                <p id="em-err" className="mt-1.5 text-[12.5px] text-neg">
                  {t('auth.emailBad')}
                </p>
              )}
              <button type="submit" className={btn('primary', 'lg', 'mt-3 w-full justify-center')}>
                {t('auth.getCode')}
              </button>
            </form>
            <p className="mt-6 text-[12.5px] leading-relaxed text-dim">{t('auth.terms')}</p>
          </>
        )}

        {step === 'code' && (
          <>
            <button type="button" onClick={() => setStep('start')} className="inline-flex items-center gap-1.5 text-[13.5px] text-mut hover:text-ink">
              <ArrowLeft size={15} strokeWidth={1.75} /> {t('auth.changeEmail')}
            </button>
            <h1 className="display mt-5 text-[30px] leading-tight sm:text-[36px]">{t('auth.codeTitle')}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-mut">
              {t('auth.codeLead')} <span className="text-ink">{email.trim()}</span>
            </p>
            <div className="mt-7">
              <CodeInput value={code} onChange={setCode} label={t('auth.codeLabel')} />
            </div>
            <p className="mt-4 text-[13.5px] text-mut">
              {busy ? (
                t('auth.wait')
              ) : left > 0 ? (
                t('auth.resendIn', { v: `0:${String(left).padStart(2, '0')}` })
              ) : (
                <button type="button" onClick={() => (setLeft(45), setCode(''))} className="text-accent-text hover:underline">
                  {t('auth.resend')}
                </button>
              )}
            </p>
            <p className="mt-6 rounded-lg bg-surface-2 px-3.5 py-2.5 text-[12.5px] text-dim">{t('auth.codeProto')}</p>
          </>
        )}

        {step === 'tg' && (
          <>
            <button type="button" onClick={() => setStep('start')} className="inline-flex items-center gap-1.5 text-[13.5px] text-mut hover:text-ink">
              <ArrowLeft size={15} strokeWidth={1.75} /> {t('auth.back')}
            </button>
            <h1 className="display mt-5 text-[30px] leading-tight sm:text-[36px]">{t('auth.tgTitle')}</h1>
            <ol className="mt-5 space-y-3 text-[15px] leading-relaxed">
              {(t('auth.tgSteps', { returnObjects: true }) as string[]).map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-[12px] text-mut">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
            <a href="#tg" onClick={(e) => e.preventDefault()} className={btn('secondary', 'lg', 'mt-6 w-full justify-center')}>
              <Send size={16} strokeWidth={1.75} className="text-[#2AABEE]" /> @optionsuz_bot
            </a>
            <button type="button" disabled={!!busy} onClick={() => finish('telegram')} className={btn('primary', 'lg', 'mt-3 w-full justify-center')}>
              {busy ? t('auth.wait') : t('auth.tgDone')}
            </button>
            <p className="mt-3 text-center text-[12px] text-dim">{t('auth.tgProto')}</p>
          </>
        )}

        {step === 'welcome' && (
          <>
            <span className="grid size-11 place-items-center rounded-full bg-pos-soft text-pos">
              <Check size={20} strokeWidth={2} />
            </span>
            <h1 className="display mt-5 text-[30px] leading-tight sm:text-[36px]">{t('auth.welcome')}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-mut">{t('auth.welcomeLead')}</p>
            <label htmlFor="nm" className="mt-7 block text-[13px] text-mut">
              {t('auth.name')}
            </label>
            <input id="nm" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-1.5 h-12 w-full rounded-lg border border-line bg-bg px-3.5 text-[15px] outline-none focus:border-accent" />
            <p className="mt-6 text-[13px] text-mut">{t('auth.levelQ')}</p>
            <div className="mt-2 grid gap-2" role="radiogroup" aria-label={t('auth.levelQ')}>
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  role="radio"
                  aria-checked={level === lv}
                  onClick={() => setLevel(lv)}
                  className={clsx('rounded-lg border px-4 py-3 text-left transition-colors', level === lv ? 'border-accent bg-accent-soft' : 'border-line hover:bg-surface-2')}
                >
                  <span className="block text-[14.5px] font-medium">{t(`auth.level.${lv}.t`)}</span>
                  <span className="mt-0.5 block text-[13px] text-mut">{t(`auth.level.${lv}.d`)}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                update({ name: name.trim() || undefined, level: level ?? undefined })
                done(level)
              }}
              className={btn('primary', 'lg', 'mt-6 w-full justify-center')}
            >
              {level === 'pro' ? t('auth.goCalc') : t('auth.goAcademy')}
            </button>
            <button type="button" onClick={() => done(null)} className="mt-3 w-full text-center text-[13px] text-dim hover:text-ink">
              {t('auth.skip')}
            </button>
          </>
        )}
      </section>

      {/* what an account keeps for you */}
      <aside className="hidden rounded-2xl border border-line bg-surface p-8 lg:col-span-4 lg:col-start-8 lg:mt-4 lg:block">
        <p className="text-[13px] font-medium uppercase tracking-wide text-dim">{t('auth.why.title')}</p>
        <ul className="mt-5 space-y-5">
          {[
            { k: 'academy', icon: BookOpenCheck },
            { k: 'demo', icon: LineChart },
            { k: 'ai', icon: Sparkles },
            { k: 'tg', icon: Send },
          ].map((x) => (
            <li key={x.k} className="flex gap-3">
              <x.icon size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-accent-text" />
              <div>
                <p className="text-[15px] font-medium">{t(`auth.why.${x.k}.t`)}</p>
                <p className="mt-0.5 text-[13.5px] leading-relaxed text-mut">{t(`auth.why.${x.k}.d`)}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-8 border-t border-line pt-5 text-[13px] text-mut">
          {t('auth.free')}{' '}
          <Link to="/pricing" className="text-accent-text hover:underline">
            {t('auth.seePlans')}
          </Link>
        </p>
      </aside>
    </div>
  )
}
