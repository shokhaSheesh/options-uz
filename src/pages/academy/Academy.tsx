import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import clsx from 'clsx'
import { ArrowRight, BookOpenCheck, CirclePlay, ClipboardCheck, GraduationCap, ListChecks, Lock, Sparkles } from 'lucide-react'
import { btn, Tag } from '../../components/ui'
import { Segmented } from '../../components/controls'
import { useAssistant } from '../../lib/ai/context'
import { COURSES, itemsOf, lessonCount, minutesOf, tr, type Course } from './data'
import { courseProgress, resumeOf, stateOf, useAcademy, type Role } from './store'
import { itemTitle } from './Lesson'

const STEPS = [
  { k: 'watch', icon: CirclePlay },
  { k: 'quiz', icon: ListChecks },
  { k: 'hw', icon: BookOpenCheck },
  { k: 'test', icon: ClipboardCheck },
] as const

export function RoleSwitch() {
  const { t } = useTranslation()
  const { role, setRole } = useAcademy()
  return (
    <div className="flex items-center gap-2">
      <span className="text-[12.5px] text-dim">{t('ac.role.label')}</span>
      <Segmented<Role>
        label={t('ac.role.label')}
        value={role}
        onChange={setRole}
        options={[
          { value: 'visitor', label: t('ac.role.visitor') },
          { value: 'student', label: t('ac.role.student') },
        ]}
      />
    </div>
  )
}

function CourseCard({ c }: { c: Course }) {
  const { t, i18n } = useTranslation()
  const { p, role } = useAcademy()
  const lang = i18n.language
  const pr = courseProgress(c, p)
  const paid = role === 'visitor' && !c.free
  const started = pr.done > 0 || itemsOf(c).some((_, i) => stateOf(c, i, p, role) === 'current')
  const cta = c.soon ? t('ac.soon') : pr.done === pr.total && pr.total > 0 ? t('ac.review') : started ? t('ac.continue') : paid ? t('ac.firstFree') : t('ac.start')
  return (
    <article className={clsx('flex flex-col rounded-2xl border border-line bg-surface p-5 sm:p-6', c.soon && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-dim">
        <span>{t(`ac.level.${c.level}`)}</span>
        {c.free ? <Tag>{t('ac.free')}</Tag> : <Tag pro>{t('ac.students')}</Tag>}
      </div>
      <h3 className="mt-3 text-[19px] font-medium leading-snug">{tr(c.title, lang)}</h3>
      <p className="mt-2 text-[14px] leading-relaxed text-mut">{tr(c.desc, lang)}</p>
      {!c.soon && (
        <>
          <p className="num mt-4 text-[12.5px] text-dim">
            {t('ac.meta', { l: lessonCount(c), tp: c.topics.length, m: minutesOf(c) })}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-accent" style={{ width: `${pr.share * 100}%` }} />
          </div>
          <p className="num mt-1.5 text-[12.5px] text-mut">{t('ac.doneOf', { d: pr.done, n: pr.total })}</p>
        </>
      )}
      <div className="mt-5 flex-1" />
      {c.soon ? (
        <span className={btn('secondary', 'md', 'pointer-events-none w-full sm:w-auto')}>{cta}</span>
      ) : (
        <Link to={`/academy/${c.id}`} className={btn(started ? 'primary' : 'secondary', 'md', 'w-full sm:w-auto')}>
          {cta} <ArrowRight size={15} strokeWidth={1.75} />
        </Link>
      )}
    </article>
  )
}

export default function Academy() {
  const { t, i18n } = useTranslation()
  const { p, role } = useAcademy()
  const ai = useAssistant()
  const lang = i18n.language
  const resume = resumeOf(p, role)
  const resumeItem = resume ? itemsOf(resume.c)[resume.idx] : null
  const resumeState = resume ? stateOf(resume.c, resume.idx, p, role) : null

  return (
    <div className="wrap pb-24 pt-8 sm:pt-14">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[13px] text-dim">
            <GraduationCap size={15} strokeWidth={1.75} /> {t('nav.top.academy')}
          </div>
          <h1 className="display mt-4 max-w-[720px] text-[34px] leading-[1.08] sm:text-[48px]">{t('ac.title')}</h1>
          <p className="mt-4 max-w-[600px] text-[16px] leading-relaxed text-mut">{t('ac.lead')}</p>
        </div>
        <RoleSwitch />
      </section>

      {resume && resumeItem && (
        <Link
          to={`/academy/${resume.c.id}/${resumeItem.item.id}`}
          className="group mt-8 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:p-6"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-ink">
            <CirclePlay size={20} strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] text-dim">
              {resumeState === 'current' ? t('ac.resume.cont') : t('ac.resume.next')} · {tr(resume.c.title, lang)}
            </p>
            <p className="mt-1 text-[17px] font-medium">{itemTitle(resumeItem, lang, t)}</p>
            {resumeItem.item.kind === 'lesson' && (p.watch[resumeItem.item.id] ?? 0) > 0 && (
              <p className="num mt-1 text-[13px] text-mut">{t('ac.watched', { v: Math.round((p.watch[resumeItem.item.id] ?? 0) * 100) })}</p>
            )}
          </div>
          <span className={btn('primary', 'md', 'shrink-0')}>
            {resumeState === 'current' ? t('ac.continue') : t('ac.start')} <ArrowRight size={15} strokeWidth={1.75} />
          </span>
        </Link>
      )}

      {/* how a lesson works */}
      <section className="mt-12">
        <h2 className="text-[13px] font-medium uppercase tracking-wide text-dim">{t('ac.how.title')}</h2>
        <ol className="mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.k} className="flex gap-3 bg-surface p-5">
              <s.icon size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-accent-text" />
              <div>
                <p className="text-[14.5px] font-medium">
                  <span className="num text-dim">{i + 1}.</span> {t(`ac.how.${s.k}.t`)}
                </p>
                <p className="mt-1 text-[13.5px] leading-relaxed text-mut">{t(`ac.how.${s.k}.d`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12">
        <h2 className="text-[22px] font-medium">{t('ac.courses')}</h2>
        {role === 'visitor' && (
          <p className="mt-2 flex items-start gap-2 text-[14px] text-mut">
            <Lock size={14} strokeWidth={1.75} className="mt-1 shrink-0" /> {t('ac.visitorNote')}
          </p>
        )}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {COURSES.map((c) => (
            <CourseCard key={c.id} c={c} />
          ))}
        </div>
      </section>

      <section className="mt-12 flex flex-col gap-4 rounded-2xl border border-line bg-surface-2 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <Sparkles size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-accent-text" />
          <div>
            <p className="text-[16px] font-medium">{t('ac.ai.title')}</p>
            <p className="mt-1 max-w-[560px] text-[14px] leading-relaxed text-mut">{t('ac.ai.lead')}</p>
          </div>
        </div>
        <button type="button" onClick={() => ai.ask('acadPath')} className={btn('secondary', 'md', 'shrink-0')}>
          {t('ac.ai.cta')}
        </button>
      </section>
    </div>
  )
}
