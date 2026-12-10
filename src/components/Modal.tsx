import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Sheet, usePhone } from './controls'

/** Centered dialog on desktop, bottom sheet on phones */
export default function Modal({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const phone = usePhone()
  useEffect(() => {
    if (!open || phone) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', esc)
    }
  }, [open, phone, onClose])

  if (phone)
    return (
      <Sheet open={open} onClose={onClose}>
        <div className="px-5 pb-2 pt-2">{children}</div>
      </Sheet>
    )
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center p-6">
      <div className="fade-in absolute inset-0 bg-black/50" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={label} className="fade-in relative w-full max-w-[440px] rounded-xl border border-line-strong bg-surface p-6 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)]">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-md text-dim hover:text-ink">
          <X size={17} strokeWidth={1.75} />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  )
}
