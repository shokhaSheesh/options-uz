import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Check, Lock } from 'lucide-react'
import { btn } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { brandOf, useBilling, type Brand } from '../../lib/billing'
import { TODAY } from '../../lib/market'
import { CodeInput } from '../auth/Login'
import { BrandMark } from './bits'

type Step = 'form' | 'sms' | 'done'
const fmtNum = (v: string) => v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})(?=.)/g, '$1 ')
const fmtExp = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d
}

export default function AddCard() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const next = sp.get('next') || ''
  const { user } = useAuth()
  const { addCard } = useBilling()
  const [step, setStep] = useState<Step>('form')
  const [num, setNum] = useState('')
  const [exp, setExp] = useState('')
  const [err, setErr] = useState('')
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(0)
  const [card, setCard] = useState<{ id: string; brand: Brand; last4: string } | null>(null)

  useEffect(() => {
    if (left <= 0) return
    const id = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(id)
  }, [left])

  const digits = num.replace(/\D/g, '')
  const brand = brandOf(digits)

  useEffect(() => {
    if (step === 'sms' && code.length === 6 && !/\s/.test(code)) {
      const c = addCard(brand as Brand, digits.slice(-4), exp)
      setCard(c)
      setStep('done')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step])

  if (!user) return <Navigate to={`/login?next=${encodeURIComponent('/profile/cards/new' + (next ? `?next=${encodeURIComponent(next)}` : ''))}`} replace />

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (brand === 'intl') return setErr(t('bill.add.errIntl'))
    if (digits.length !== 16) return setErr(t('bill.add.errNum'))
    if (brand !== 'uzcard' && brand !== 'humo') return setErr(t('bill.add.errBrand'))
    const m = /^(\d{2})\/(\d{2})$/.exec(exp)
    if (!m || +m[1] < 1 || +m[1] > 12) return setErr(t('bill.add.errExp'))
    const y = 2000 + +m[2]
    if (y < TODAY.getUTCFullYear() || (y === TODAY.getUTCFullYear() && +m[1] < TODAY.getUTCMonth() + 1)) return setErr(t('bill.add.errOld'))
    setErr('')
    setCode('')
    setLeft(60)
    setStep('sms')
  }

  const backTo = next || '/profile?tab=plan'
  const finish = () => nav(next ? `${next}${next.includes('?') ? '&' : '?'}card=${card?.id}` : '/profile?tab=plan')

  return (
    <div className="wrap pb-24 pt-8 sm:pt-12">
      <div className="mx-auto max-w-[460px]">
        {step === 'form' && (
          <Link to={backTo} className="inline-flex items-center gap-1.5 text-[13.5px] text-mut hover:text-ink">
            <ArrowLeft size={15} strokeWidth={1.75} /> {t('bill.add.back')}
          </Link>
        )}
        {step === 'sms' && (
          <button type="button" onClick={() => setStep('form')} className="inline-flex items-center gap-1.5 text-[13.5px] text-mut hover:text-ink">
            <ArrowLeft size={15} strokeWidth={1.75} /> {t('bill.add.back')}
          </button>
        )}

        {step === 'form' && (
          <>
            <h1 className="display mt-5 text-[30px] leading-tight sm:text-[36px]">{t('bill.add.title')}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-mut">{t('bill.add.lead')}</p>

            <form noValidate onSubmit={submit} className="mt-7 rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <label htmlFor="cn" className="text-[13px] text-mut">{t('bill.add.num')}</label>
              <div className="relative mt-1.5">
                <input
                  id="cn"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  placeholder="0000 0000 0000 0000"
                  value={num}
                  onChange={(e) => (setNum(fmtNum(e.target.value)), setErr(''))}
                  className="num h-12 w-full rounded-lg border border-line bg-bg pl-3.5 pr-16 text-[17px] tracking-[0.04em] outline-none placeholder:text-dim focus:border-accent"
                />
                {(brand === 'uzcard' || brand === 'humo') && <BrandMark brand={brand} className="absolute right-3 top-1/2 -translate-y-1/2" />}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ce" className="text-[13px] text-mut">{t('bill.add.exp')}</label>
                  <input
                    id="ce"
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    placeholder={t('bill.add.expPh')}
                    value={exp}
                    onChange={(e) => (setExp(fmtExp(e.target.value)), setErr(''))}
                    className="num mt-1.5 h-12 w-full rounded-lg border border-line bg-bg px-3.5 text-[17px] outline-none placeholder:text-dim focus:border-accent"
                  />
                </div>
              </div>
              {err && (
                <p role="alert" className="mt-3 text-[13px] leading-relaxed text-neg">
                  {err}
                </p>
              )}
              <button type="submit" className={btn('primary', 'lg', 'mt-6 w-full')}>
                {t('bill.add.go')}
              </button>
              <p className="mt-4 flex gap-2 text-[12.5px] leading-relaxed text-dim">
                <Lock size={13} strokeWidth={1.75} className="mt-[3px] shrink-0" /> {t('bill.add.safe')}
              </p>
            </form>
            <p className="mt-4 rounded-lg border border-dashed border-line px-4 py-3 text-[12.5px] text-dim">{t('bill.add.proto')}</p>
          </>
        )}

        {step === 'sms' && (
          <>
            <h1 className="display mt-5 text-[30px] leading-tight sm:text-[36px]">{t('bill.add.sms')}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-mut">{t('bill.add.smsLead', { p: '+998 ** *** ** 67' })}</p>
            <div className="mt-7 rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <p className="mb-4 flex items-center gap-2 text-[14px]">
                {(brand === 'uzcard' || brand === 'humo') && <BrandMark brand={brand} />}
                <span className="num">•••• {digits.slice(-4)}</span>
              </p>
              <CodeInput value={code} onChange={setCode} label={t('bill.add.code')} />
              <p className="mt-4 text-[13px] text-mut">
                {left > 0 ? (
                  t('bill.add.resendIn', { s: left })
                ) : (
                  <button type="button" onClick={() => (setLeft(60), setCode(''))} className="text-accent-text hover:underline">
                    {t('bill.add.resend')}
                  </button>
                )}
              </p>
            </div>
            <p className="mt-4 rounded-lg border border-dashed border-line px-4 py-3 text-[12.5px] text-dim">{t('bill.add.smsProto')}</p>
          </>
        )}

        {step === 'done' && card && (
          <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-center sm:p-8">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-pos-soft text-pos">
              <Check size={22} strokeWidth={2} />
            </span>
            <h1 className="display mt-4 text-[28px] leading-tight">{t('bill.add.done')}</h1>
            <p className="mt-2 text-[15px] text-mut">{t('bill.add.doneLead', { c: `${t(`bill.brand.${card.brand}`)} •••• ${card.last4}` })}</p>
            <button type="button" onClick={finish} className={btn('primary', 'lg', 'mt-6 w-full')}>
              {next ? t('bill.add.toPay') : t('bill.add.toProfile')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
