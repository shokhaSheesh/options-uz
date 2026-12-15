import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import { ArrowLeft, BookOpenCheck, Check, Eye, EyeOff, LineChart, Send, Sparkles } from 'lucide-react'
import { btn, GoogleG } from '../../components/ui'
import { useAuth, type Level, type Method } from '../../lib/auth'

type Step = 'signin' | 'signup' | 'verify' | 'forgot' | 'reset' | 'welcome'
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
const MIN_PW = 8
const field = (bad?: boolean) =>
  clsx('mt-1.5 h-12 w-full rounded-lg border bg-bg px-3.5 text-[15px] outline-none transition-colors focus:border-accent', bad ? 'border-neg' : 'border-line')

export function Password({ id, value, onChange, label, auto, bad }: { id: string; value: string; onChange: (v: string) => void; label: string; auto: string; bad?: boolean }) {
  const { t } = useTranslation()
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} autoComplete={auto} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} aria-invalid={bad} className={clsx(field(bad), 'pr-12')} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? t('auth.hidePw') : t('auth.showPw')} className="absolute right-1.5 top-[calc(50%+3px)] flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-dim hover:text-ink">
        {show ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
      </button>
    </div>
  )
}

function Back({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 text-[13.5px] text-mut hover:text-ink">
      <ArrowLeft size={15} strokeWidth={1.75} /> {label}
    </button>
  )
}

export default function Login() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const next = sp.get('next') || ''
  const { user, signIn, update } = useAuth()
  const [step, setStep] = useState<Step>(sp.get('mode') === 'signup' ? 'signup' : 'signin')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(0)
  const [name, setName] = useState('')
  const [level, setLevel] = useState<Level | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (left <= 0) return
    const id = setTimeout(() => setLeft((x) => x - 1), 1000)
    return () => clearTimeout(id)
  }, [left])

  // sign-up: a full code confirms the email
  useEffect(() => {
    if (step === 'verify' && /^\d{6}$/.test(code)) finish('email', true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step])

  const done = (lv?: Level | null) => nav(next || (lv === 'pro' ? '/calculator' : '/academy'), { replace: true })
  const go = (s: Step) => (setErr(''), setCode(''), setStep(s))

  function finish(m: Method, isNew: boolean) {
    setBusy(true)
    setTimeout(() => {
      signIn(m, m === 'email' ? email.trim() : undefined)
      setBusy(false)
      if (isNew) {
        setName(m === 'google' ? 'Jasur Karimov' : '')
        setStep('welcome')
      } else nav(next || '/profile', { replace: true })
    }, 600)
  }

  if (user && step !== 'welcome') return <Navigate to={next || '/profile'} replace />

  const sendCode = () => (setCode(''), setLeft(45))
  const checkEmail = () => (okEmail(email) ? '' : t('auth.emailBad'))

  const googleBtn = (
    <>
      <button type="button" disabled={busy} onClick={() => finish('google', step === 'signup')} className={btn('secondary', 'lg', 'w-full justify-center')}>
        <GoogleG size={17} /> {t('auth.google')}
      </button>
      <div className="my-6 flex items-center gap-3 text-[12.5px] text-dim">
        <span className="h-px flex-1 bg-line" />
        {t('auth.or')}
        <span className="h-px flex-1 bg-line" />
      </div>
    </>
  )
  const emailField = (
    <>
      <label htmlFor="em" className="text-[13px] text-mut">{t('auth.email')}</label>
      <input id="em" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => (setEmail(e.target.value), setErr(''))} placeholder="ism@misol.uz" className={field()} />
    </>
  )
  const errLine = err && (
    <p role="alert" className="mt-3 text-[13px] text-neg">
      {err}
    </p>
  )
  const resend = (
    <p className="mt-4 text-[13.5px] text-mut">
      {busy ? (
        t('auth.wait')
      ) : left > 0 ? (
        t('auth.resendIn', { v: `0:${String(left).padStart(2, '0')}` })
      ) : (
        <button type="button" onClick={sendCode} className="text-accent-text hover:underline">
          {t('auth.resend')}
        </button>
      )}
    </p>
  )

  return (
    <div className="wrap grid min-h-[calc(100vh-56px)] grid-cols-[minmax(0,1fr)] items-start gap-10 pb-24 pt-8 sm:pt-14 lg:grid-cols-12 lg:gap-12">
      <section className="mx-auto w-full max-w-[440px] lg:col-span-6 lg:col-start-2 lg:mx-0">
        {step === 'signin' && (
          <>
            <h1 className="display text-[32px] leading-[1.1] sm:text-[40px]">{t('auth.title')}</h1>
            <div className="mt-8">{googleBtn}</div>
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                const bad = checkEmail() || (pw.length < MIN_PW ? t('auth.wrong') : '')
                if (bad) return setErr(bad)
                finish('email', false)
              }}
            >
              {emailField}
              <div className="mt-4 flex items-baseline justify-between">
                <label htmlFor="pw" className="text-[13px] text-mut">{t('auth.password')}</label>
                <button type="button" onClick={() => go('forgot')} className="text-[13px] text-accent-text hover:underline">
                  {t('auth.forgot')}
                </button>
              </div>
              <Password id="pw" value={pw} onChange={(v) => (setPw(v), setErr(''))} label={t('auth.password')} auto="current-password" />
              {errLine}
              <button type="submit" disabled={busy} className={btn('primary', 'lg', 'mt-5 w-full justify-center')}>
                {busy ? t('auth.wait') : t('auth.signIn')}
              </button>
            </form>
            <p className="mt-6 text-center text-[14px] text-mut">
              {t('auth.noAccount')}{' '}
              <button type="button" onClick={() => go('signup')} className="text-accent-text hover:underline">
                {t('auth.signUp')}
              </button>
            </p>
          </>
        )}

        {step === 'signup' && (
          <>
            <h1 className="display text-[32px] leading-[1.1] sm:text-[40px]">{t('auth.upTitle')}</h1>
            <div className="mt-8">{googleBtn}</div>
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                const bad = checkEmail() || (pw.length < MIN_PW ? t('auth.pwShort', { n: MIN_PW }) : '')
                if (bad) return setErr(bad)
                setErr('')
                sendCode()
                setStep('verify')
              }}
            >
              {emailField}
              <label htmlFor="pw" className="mt-4 block text-[13px] text-mut">{t('auth.newPassword')}</label>
              <Password id="pw" value={pw} onChange={(v) => (setPw(v), setErr(''))} label={t('auth.newPassword')} auto="new-password" />
              <p className="mt-1.5 text-[12.5px] text-dim">{t('auth.pwHint', { n: MIN_PW })}</p>
              {errLine}
              <button type="submit" className={btn('primary', 'lg', 'mt-5 w-full justify-center')}>
                {t('auth.create')}
              </button>
            </form>
            <p className="mt-4 text-[12.5px] leading-relaxed text-dim">{t('auth.terms')}</p>
            <p className="mt-6 text-center text-[14px] text-mut">
              {t('auth.haveAccount')}{' '}
              <button type="button" onClick={() => go('signin')} className="text-accent-text hover:underline">
                {t('auth.signIn')}
              </button>
            </p>
          </>
        )}

        {step === 'verify' && (
          <>
            <Back onClick={() => go('signup')} label={t('auth.back')} />
            <h1 className="display mt-5 text-[30px] leading-tight sm:text-[36px]">{t('auth.codeTitle')}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-mut">
              {t('auth.codeLead')} <span className="text-ink">{email.trim()}</span>
            </p>
            <div className="mt-7">
              <CodeInput value={code} onChange={setCode} label={t('auth.codeLabel')} />
            </div>
            {resend}
            <p className="mt-6 rounded-lg bg-surface-2 px-3.5 py-2.5 text-[12.5px] text-dim">{t('auth.codeProto')}</p>
          </>
        )}

        {step === 'forgot' && (
          <>
            <Back onClick={() => go('signin')} label={t('auth.back')} />
            <h1 className="display mt-5 text-[30px] leading-tight sm:text-[36px]">{t('auth.forgotTitle')}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-mut">{t('auth.forgotLead')}</p>
            <form
              noValidate
              className="mt-7"
              onSubmit={(e) => {
                e.preventDefault()
                const bad = checkEmail()
                if (bad) return setErr(bad)
                setPw('')
                sendCode()
                go('reset')
              }}
            >
              {emailField}
              {errLine}
              <button type="submit" className={btn('primary', 'lg', 'mt-5 w-full justify-center')}>
                {t('auth.sendCode')}
              </button>
            </form>
          </>
        )}

        {step === 'reset' && (
          <>
            <Back onClick={() => go('forgot')} label={t('auth.back')} />
            <h1 className="display mt-5 text-[30px] leading-tight sm:text-[36px]">{t('auth.resetTitle')}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-mut">
              {t('auth.codeLead')} <span className="text-ink">{email.trim()}</span>
            </p>
            <form
              noValidate
              className="mt-7"
              onSubmit={(e) => {
                e.preventDefault()
                if (!/^\d{6}$/.test(code)) return setErr(t('auth.codeNeed'))
                if (pw.length < MIN_PW) return setErr(t('auth.pwShort', { n: MIN_PW }))
                finish('email', false)
              }}
            >
              <CodeInput value={code} onChange={(v) => (setCode(v), setErr(''))} label={t('auth.codeLabel')} />
              {resend}
              <label htmlFor="npw" className="mt-6 block text-[13px] text-mut">{t('me.pw.new')}</label>
              <Password id="npw" value={pw} onChange={(v) => (setPw(v), setErr(''))} label={t('me.pw.new')} auto="new-password" />
              <p className="mt-1.5 text-[12.5px] text-dim">{t('auth.pwHint', { n: MIN_PW })}</p>
              {errLine}
              <button type="submit" disabled={busy} className={btn('primary', 'lg', 'mt-5 w-full justify-center')}>
                {busy ? t('auth.wait') : t('auth.saveAndIn')}
              </button>
            </form>
            <p className="mt-6 rounded-lg bg-surface-2 px-3.5 py-2.5 text-[12.5px] text-dim">{t('auth.codeProto')}</p>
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
            <input id="nm" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={field()} />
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
