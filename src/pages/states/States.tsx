import { clsx } from 'clsx'
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Check, CircleAlert, Clock, Info, Lock, Moon, Search, Sparkles, WifiOff, X } from 'lucide-react'
import Modal from '../../components/Modal'
import { GoogleG, Tag, btn } from '../../components/ui'
import { ErrorPage, Maintenance, NotFound } from './Pages'

const SECTIONS = ['pro', 'acc', 'conf', 'fb', 'data', 'pg'] as const

/** One specimen: name, when it appears, and the thing itself */
function Spec({ title, when, children, className }: { title: string; when: string; children: ReactNode; className?: string }) {
  const { t } = useTranslation()
  return (
    <div className="grid gap-4 border-t border-line py-8 lg:grid-cols-12 lg:gap-8">
      <div className="lg:col-span-4">
        <h3 className="text-[16px] font-medium">{title}</h3>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-mut">
          <span className="text-dim">{t('st.when')}: </span>
          {when}
        </p>
      </div>
      <div className={clsx('min-w-0 lg:col-span-8', className)}>{children}</div>
    </div>
  )
}

/** a dialog shown inline, the same markup the real Modal holds */
function Dialog({ children }: { children: ReactNode }) {
  return <div className="max-w-[440px] rounded-xl border border-line-strong bg-surface p-6 shadow-[0_20px_60px_-30px_rgb(0_0_0/0.5)]">{children}</div>
}

function ProOffer({ onClose }: { onClose?: () => void }) {
  const { t } = useTranslation()
  return (
    <>
      <Tag pro>Pro</Tag>
      <h4 className="display mt-2 text-[24px] leading-tight">{t('st.pro.modalH')}</h4>
      <p className="mt-2 text-[14px] text-mut">{t('st.pro.modalP')}</p>
      <ul className="mt-3 grid gap-2 text-[14px]">
        {(t('st.pro.modalItems', { returnObjects: true }) as string[]).map((x) => (
          <li key={x} className="flex gap-2.5"><Check size={15} strokeWidth={2} className="mt-0.5 flex-none text-accent-text" />{x}</li>
        ))}
      </ul>
      <div className="mt-5 flex items-baseline gap-2">
        <span className="num text-[26px] font-semibold">$19</span>
        <span className="text-[13px] text-dim">{t('st.pro.price')}</span>
      </div>
      <p className="mt-1 text-[12.5px] text-dim">{t('st.pro.priceNote')}</p>
      <div className="mt-5 grid gap-2">
        <Link to="/pricing" className={btn('primary', 'lg', 'w-full')}>{t('st.pro.modalCta')}</Link>
        <button type="button" onClick={onClose} className={btn('ghost', 'md', 'w-full')}>{t('st.pro.later')}</button>
      </div>
    </>
  )
}

function SignIn({ onClose }: { onClose?: () => void }) {
  const { t } = useTranslation()
  return (
    <>
      <h4 className="display text-[24px] leading-tight">{t('st.acc.signH')}</h4>
      <p className="mt-2 text-[14px] leading-relaxed text-mut">{t('st.acc.signP')}</p>
      <button type="button" onClick={onClose} className={btn('secondary', 'lg', 'mt-5 w-full')}><GoogleG /> {t('common.signInGoogle')}</button>
      <p className="mt-3 text-center text-[12px] text-dim">{t('st.acc.signNote')}</p>
    </>
  )
}

function Confirm({ onClose }: { onClose?: () => void }) {
  const { t } = useTranslation()
  return (
    <>
      <span className="grid h-10 w-10 place-items-center rounded-full bg-neg/12 text-neg"><AlertTriangle size={18} strokeWidth={1.75} /></span>
      <h4 className="mt-4 text-[18px] font-medium">{t('st.conf.delH')}</h4>
      <p className="mt-2 text-[14px] leading-relaxed text-mut">{t('st.conf.delP')}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className={btn('secondary', 'md')}>{t('st.conf.cancel')}</button>
        <button type="button" onClick={onClose} className={btn('primary', 'md', '!bg-neg !text-white hover:opacity-90')}>{t('st.conf.delCta')}</button>
      </div>
    </>
  )
}

function Leave({ onClose }: { onClose?: () => void }) {
  const { t } = useTranslation()
  return (
    <>
      <h4 className="text-[18px] font-medium">{t('st.conf.leaveH')}</h4>
      <p className="mt-2 text-[14px] leading-relaxed text-mut">{t('st.conf.leaveP')}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className={btn('ghost', 'md')}>{t('st.conf.leave')}</button>
        <button type="button" onClick={onClose} className={btn('primary', 'md')}>{t('st.conf.save')}</button>
      </div>
    </>
  )
}

type ToastK = 'ok' | 'err' | 'info'
function Toast({ k, onClose }: { k: ToastK; onClose: () => void }) {
  const { t } = useTranslation()
  const Icon = k === 'ok' ? Check : k === 'err' ? CircleAlert : Info
  return (
    <div role="status" className="fade-in flex w-full max-w-[420px] items-center gap-3 rounded-xl border border-line-strong bg-surface px-4 py-3 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.5)]">
      <Icon size={16} strokeWidth={2} className={clsx('flex-none', k === 'ok' && 'text-pos', k === 'err' && 'text-neg', k === 'info' && 'text-mut')} />
      <span className="flex-1 text-[14px] leading-snug">{t(`st.fb.${k}`)}</span>
      {k !== 'info' && <button type="button" onClick={onClose} className="text-[13px] font-medium text-accent-text">{k === 'ok' ? t('st.fb.undo') : t('st.fb.retry')}</button>}
      <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 grid h-7 w-7 place-items-center text-dim hover:text-ink"><X size={14} /></button>
    </div>
  )
}

function Banner({ icon, tone, children }: { icon: ReactNode; tone?: 'warn' | 'neg'; children: ReactNode }) {
  return (
    <div className={clsx('flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13.5px] leading-snug', tone === 'neg' ? 'border-neg/30 bg-neg/8 text-ink' : tone === 'warn' ? 'border-accent/30 bg-accent/8 text-ink' : 'border-line bg-surface text-mut')}>
      <span className={clsx('mt-0.5 flex-none', tone === 'neg' ? 'text-neg' : tone === 'warn' ? 'text-accent-text' : 'text-dim')}>{icon}</span>
      {children}
    </div>
  )
}

function Empty({ h, p, cta, to }: { h: string; p: string; cta: string; to?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong px-5 py-8 text-center">
      <p className="text-[15px] font-medium">{h}</p>
      <p className="mx-auto mt-1.5 max-w-[320px] text-[13.5px] leading-relaxed text-mut">{p}</p>
      {to ? <Link to={to} className={btn('secondary', 'sm', 'mt-4')}>{cta}</Link> : <button type="button" className={btn('secondary', 'sm', 'mt-4')}>{cta}</button>}
    </div>
  )
}

const bar = 'rounded bg-surface-2 animate-pulse'

export default function States() {
  const { t } = useTranslation()
  const [modal, setModal] = useState<null | 'pro' | 'sign' | 'del' | 'leave'>(null)
  const [toasts, setToasts] = useState<{ id: number; k: ToastK }[]>([])
  const seq = useRef(0)
  const close = () => setModal(null)
  const toast = (k: ToastK) => {
    const id = ++seq.current
    setToasts((x) => [...x.slice(-2), { id, k }])
    window.setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 4000)
  }
  const [q, setQ] = useState('APPL')

  return (
    <div className="wrap pb-24 pt-8 sm:pt-12">
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-8">
        <p className="text-[13px] text-dim lg:col-span-4 lg:pt-3">{t('st.label')}</p>
        <div className="lg:col-span-8">
          <h1 className="display text-[34px] leading-[1.06] sm:text-[48px]">{t('st.title')}</h1>
          <p className="mt-3 max-w-[560px] text-[15.5px] leading-relaxed text-mut">{t('st.lead')}</p>
        </div>
      </div>

      <nav aria-label={t('st.label')} className="sticky top-12 z-20 -mx-4 mt-8 flex gap-1 overflow-x-auto border-b border-line bg-bg/92 px-4 py-2 backdrop-blur-md md:top-14 [scrollbar-width:none]">
        {SECTIONS.map((s) => (
          <a key={s} href={`#st-${s}`} className="shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-[13.5px] text-mut transition-colors hover:bg-surface-2 hover:text-ink">
            {t(`st.nav.${s}`)}
          </a>
        ))}
      </nav>

      {/* ── Pro and limits ── */}
      <section id="st-pro" className="scroll-mt-28 pt-10">
        <h2 className="text-[13px] font-medium uppercase tracking-[0.06em] text-dim">{t('st.nav.pro')}</h2>
        <Spec title={t('st.pro.lockT')} when={t('st.pro.lockW')}>
          <div className="relative overflow-hidden rounded-xl border border-line">
            <div className="pointer-events-none select-none p-4 blur-[5px]" aria-hidden>
              {['NVDA', 'ORCL', 'ADBE', 'COST', 'MU'].map((tk, i) => (
                <div key={tk} className="flex items-center gap-4 border-b border-line py-2.5 last:border-b-0">
                  <span className="w-14 font-semibold">{tk}</span>
                  <span className="h-2 flex-1 rounded bg-surface-2" />
                  <span className="num w-16 text-right text-pos">±{(6.2 - i * 0.8).toFixed(1)}%</span>
                </div>
              ))}
            </div>
            <div className="absolute inset-0 grid place-items-center bg-bg/40 p-4">
              <div className="max-w-[360px] rounded-xl border border-line-strong bg-surface p-5 text-center shadow-[0_20px_50px_-24px_rgb(0_0_0/0.6)]">
                <span className="mx-auto grid h-9 w-9 place-items-center rounded-full bg-accent/12 text-accent-text"><Lock size={16} strokeWidth={1.75} /></span>
                <p className="mt-3 text-[16px] font-medium">{t('st.pro.lockH')}</p>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-mut">{t('st.pro.lockP')}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => setModal('pro')} className={btn('primary', 'sm')}>{t('st.pro.lockCta')}</button>
                  <Link to="/pricing" className={btn('ghost', 'sm')}>{t('st.pro.lockMore')}</Link>
                </div>
              </div>
            </div>
          </div>
        </Spec>
        <Spec title={t('st.pro.modalT')} when={t('st.pro.modalW')}>
          <Dialog><ProOffer /></Dialog>
          <button type="button" onClick={() => setModal('pro')} className={btn('secondary', 'sm', 'mt-3')}>{t('st.open')}</button>
        </Spec>
        <Spec title={t('st.pro.limitT')} when={t('st.pro.limitW')}>
          <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5 sm:flex-row sm:items-center">
            <div className="flex-1">
              <div className="flex items-center gap-2"><Clock size={15} strokeWidth={1.75} className="text-accent-text" /><p className="text-[15px] font-medium">{t('st.pro.limitH')}</p></div>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-mut">{t('st.pro.limitP')}</p>
              <div className="mt-3 flex gap-1">{[0, 1, 2].map((i) => <i key={i} className="h-1.5 w-10 rounded-full bg-accent" />)}</div>
            </div>
            <button type="button" onClick={() => setModal('pro')} className={btn('primary', 'sm')}>{t('st.pro.lockCta')}</button>
          </div>
        </Spec>
        <Spec title={t('st.pro.aiT')} when={t('st.pro.aiW')}>
          <div className="max-w-[420px] rounded-xl border border-line bg-surface p-4">
            <div className="ml-10 rounded-xl rounded-br-sm bg-surface-2 px-3.5 py-2.5 text-[14px]">{t('ai.q.pfHedge')}</div>
            <div className="mt-4 rounded-lg border border-line-strong p-4">
              <p className="flex items-center gap-2 text-[14.5px] font-medium"><Sparkles size={15} strokeWidth={1.75} className="text-accent-text" />{t('st.pro.aiH')}</p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-mut">{t('st.pro.aiP')}</p>
              <button type="button" onClick={() => setModal('pro')} className={btn('secondary', 'sm', 'mt-3')}>{t('st.pro.lockMore')}</button>
            </div>
          </div>
        </Spec>
      </section>

      {/* ── Account ── */}
      <section id="st-acc" className="scroll-mt-28 pt-10">
        <h2 className="text-[13px] font-medium uppercase tracking-[0.06em] text-dim">{t('st.nav.acc')}</h2>
        <Spec title={t('st.acc.signT')} when={t('st.acc.signW')}>
          <Dialog><SignIn /></Dialog>
          <button type="button" onClick={() => setModal('sign')} className={btn('secondary', 'sm', 'mt-3')}>{t('st.open')}</button>
        </Spec>
        <Spec title={t('st.acc.expT')} when={t('st.acc.expW')}>
          <Banner icon={<CircleAlert size={15} strokeWidth={1.75} />} tone="warn">
            <span className="flex-1">
              <b className="font-medium">{t('st.acc.expH')}.</b> {t('st.acc.expP')}
            </span>
            <button type="button" onClick={() => setModal('sign')} className="whitespace-nowrap text-[13px] font-medium text-accent-text">{t('st.acc.signAgain')}</button>
          </Banner>
        </Spec>
      </section>

      {/* ── Confirmations ── */}
      <section id="st-conf" className="scroll-mt-28 pt-10">
        <h2 className="text-[13px] font-medium uppercase tracking-[0.06em] text-dim">{t('st.nav.conf')}</h2>
        <Spec title={t('st.conf.delT')} when={t('st.conf.delW')}>
          <Dialog><Confirm /></Dialog>
          <button type="button" onClick={() => setModal('del')} className={btn('secondary', 'sm', 'mt-3')}>{t('st.open')}</button>
        </Spec>
        <Spec title={t('st.conf.leaveT')} when={t('st.conf.leaveW')}>
          <Dialog><Leave /></Dialog>
          <button type="button" onClick={() => setModal('leave')} className={btn('secondary', 'sm', 'mt-3')}>{t('st.open')}</button>
        </Spec>
      </section>

      {/* ── Messages ── */}
      <section id="st-fb" className="scroll-mt-28 pt-10">
        <h2 className="text-[13px] font-medium uppercase tracking-[0.06em] text-dim">{t('st.nav.fb')}</h2>
        <Spec title={t('st.fb.toastT')} when={t('st.fb.toastW')}>
          <div className="grid gap-2">
            <Toast k="ok" onClose={() => {}} />
            <Toast k="err" onClose={() => {}} />
            <Toast k="info" onClose={() => {}} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => toast('ok')} className={btn('secondary', 'sm')}>{t('st.fb.showOk')}</button>
            <button type="button" onClick={() => toast('err')} className={btn('secondary', 'sm')}>{t('st.fb.showErr')}</button>
            <button type="button" onClick={() => toast('info')} className={btn('secondary', 'sm')}>{t('st.fb.showInfo')}</button>
          </div>
        </Spec>
        <Spec title={t('st.fb.fieldT')} when={t('st.fb.fieldW')}>
          <div className="max-w-[360px]">
            <div className="flex h-11 items-center gap-2 rounded-lg border border-neg/60 bg-surface px-3 focus-within:border-neg">
              <Search size={15} strokeWidth={1.75} className="text-dim" />
              <input value={q} onChange={(e) => setQ(e.target.value.toUpperCase())} aria-invalid aria-describedby="st-field-err" className="flex-1 bg-transparent text-[15px] outline-none" />
            </div>
            <p id="st-field-err" className="mt-2 text-[13px] text-neg">
              {t('st.fb.fieldE', { v: q || '—' })}{' '}
              <button type="button" onClick={() => setQ('AAPL')} className="font-medium text-ink underline decoration-line-strong underline-offset-2">AAPL</button>?
            </p>
          </div>
        </Spec>
      </section>

      {/* ── Data states ── */}
      <section id="st-data" className="scroll-mt-28 pt-10">
        <h2 className="text-[13px] font-medium uppercase tracking-[0.06em] text-dim">{t('st.nav.data')}</h2>
        <Spec title={t('st.data.loadT')} when={t('st.data.loadW')}>
          <div className="overflow-hidden rounded-xl border border-line" aria-busy="true" aria-label={t('st.data.loadT')}>
            <div className="flex items-center gap-4 border-b border-line p-4">
              <span className={clsx(bar, 'h-4 w-16')} />
              <span className={clsx(bar, 'h-3 w-24')} />
              <span className={clsx(bar, 'ml-auto h-7 w-20')} />
            </div>
            <div className="grid grid-cols-3 gap-px bg-line">
              {[0, 1, 2].map((i) => (
                <div key={i} className="bg-bg p-4"><span className={clsx(bar, 'block h-2.5 w-14')} /><span className={clsx(bar, 'mt-2 block h-5 w-20')} /></div>
              ))}
            </div>
            <div className="p-4"><span className={clsx(bar, 'block h-[140px] w-full')} /></div>
          </div>
        </Spec>
        <Spec title={t('st.data.emptyT')} when={t('st.data.emptyW')} className="grid gap-3 md:grid-cols-3">
          <Empty h={t('st.data.e1H')} p={t('st.data.e1P')} cta={t('st.data.e1Cta')} to="/calculator" />
          <Empty h={t('st.data.e3H')} p={t('st.data.e3P')} cta={t('st.data.e3Cta')} to="/demo" />
          <Empty h={t('st.data.e2H')} p={t('st.data.e2P')} cta={t('st.data.e2Cta')} />
        </Spec>
        <Spec title={t('st.data.bannerT')} when={t('st.data.bannerW')} className="grid gap-2">
          <Banner icon={<Clock size={15} strokeWidth={1.75} />}>
            <span className="flex-1">{t('st.data.delayed')}</span>
            <Link to="/pricing" className="whitespace-nowrap text-[13px] font-medium text-accent-text">Pro</Link>
          </Banner>
          <Banner icon={<AlertTriangle size={15} strokeWidth={1.75} />} tone="warn">{t('st.data.stale')}</Banner>
          <Banner icon={<Moon size={15} strokeWidth={1.75} />}>{t('st.data.closed')}</Banner>
          <Banner icon={<WifiOff size={15} strokeWidth={1.75} />} tone="neg">{t('st.data.offline')}</Banner>
        </Spec>
      </section>

      {/* ── Full pages ── */}
      <section id="st-pg" className="scroll-mt-28 pt-10">
        <h2 className="text-[13px] font-medium uppercase tracking-[0.06em] text-dim">{t('st.nav.pg')}</h2>
        <Spec title={t('st.pg.nfT')} when={t('st.pg.nfW')}>
          <div className="overflow-hidden rounded-xl border border-line"><NotFound framed /></div>
          <Link to="/this-page-does-not-exist" className={btn('secondary', 'sm', 'mt-3')}>{t('st.openFull')}</Link>
        </Spec>
        <Spec title={t('st.pg.errT')} when={t('st.pg.errW')}>
          <div className="overflow-hidden rounded-xl border border-line"><ErrorPage framed /></div>
        </Spec>
        <Spec title={t('st.pg.mtT')} when={t('st.pg.mtW')}>
          <div className="overflow-hidden rounded-xl border border-line"><Maintenance framed /></div>
        </Spec>
      </section>

      <Modal open={modal === 'pro'} onClose={close} label={t('st.pro.modalH')}><ProOffer onClose={close} /></Modal>
      <Modal open={modal === 'sign'} onClose={close} label={t('st.acc.signH')}><SignIn onClose={close} /></Modal>
      <Modal open={modal === 'del'} onClose={close} label={t('st.conf.delH')}><Confirm onClose={close} /></Modal>
      <Modal open={modal === 'leave'} onClose={close} label={t('st.conf.leaveH')}><Leave onClose={close} /></Modal>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(70px+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6">
        {toasts.map((x) => (
          <div key={x.id} className="pointer-events-auto w-full max-w-[420px]">
            <Toast k={x.k} onClose={() => setToasts((y) => y.filter((z) => z.id !== x.id))} />
          </div>
        ))}
      </div>
    </div>
  )
}
