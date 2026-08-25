import { forwardRef, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '../lib/cx.js'

const BUTTON_VARIANTS = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-500 focus-visible:ring-brand-400 disabled:bg-brand-800',
  secondary: 'bg-ink-800 text-ink-100 hover:bg-ink-700 border border-ink-700',
  ghost: 'bg-transparent text-ink-200 hover:bg-ink-800/70',
  danger: 'bg-red-600/90 text-white hover:bg-red-500',
}

const BUTTON_SIZES = {
  sm: 'px-2.5 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
}

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', className, loading = false, disabled, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-60',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner className="h-4 w-4" /> : null}
      {children}
    </button>
  )
})

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={cx('animate-spin', className)} viewBox="0 0 24 24" aria-hidden="true">
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
        fill="none"
      />
      <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  )
}

/**
 * A labelled input with its error wired through aria-describedby, so a screen reader
 * announces the validation message together with the field.
 */
export const Field = forwardRef(function Field(
  { label, error, hint, className, id: providedId, ...rest },
  ref,
) {
  const generatedId = useId()
  const id = providedId || generatedId
  const errorId = id + '-error'
  const hintId = id + '-hint'
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={cx(error ? errorId : null, hint ? hintId : null) || undefined}
        className={cx('input', error && 'border-red-500 focus:border-red-500 focus:ring-red-500')}
        {...rest}
      />
      {hint ? (
        <p id={hintId} className="mt-1 text-xs text-ink-400">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-xs text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  )
})

export function Chip({ as: Tag = 'span', className, children, ...rest }) {
  return (
    <Tag
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-800/70 px-3 py-1 text-sm text-ink-100',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function Badge({ tone = 'neutral', className, children }) {
  const tones = {
    neutral: 'bg-ink-800 text-ink-200 border-ink-700',
    brand: 'bg-brand-900/60 text-brand-200 border-brand-700',
    success: 'bg-emerald-900/50 text-emerald-200 border-emerald-700',
    warning: 'bg-amber-900/50 text-amber-200 border-amber-700',
    danger: 'bg-red-900/50 text-red-200 border-red-800',
  }
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-md bg-ink-800/80', className)} />
}

export function EmptyState({ title, description, action, icon }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-ink-700 bg-ink-900/30 px-6 py-12 text-center">
      {icon ? <div className="mb-3 text-3xl">{icon}</div> : null}
      <h3 className="text-base font-semibold text-ink-100">{title}</h3>
      {description ? <p className="mt-1 max-w-md text-sm text-ink-400">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

/**
 * Inline error. The envelope's message field is always safe to display, so it is shown
 * verbatim rather than replaced with a generic string.
 */
export function ErrorState({ error, onRetry, className }) {
  const message = error?.message || 'Something went wrong.'
  return (
    <div
      role="alert"
      className={cx(
        'rounded-lg border border-red-900/70 bg-red-950/40 px-4 py-3 text-sm text-red-200',
        className,
      )}
    >
      <p>{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  )
}

export function SectionHeading({ title, description, action, id }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id={id} className="text-lg font-semibold text-ink-50">
          {title}
        </h2>
        {description ? <p className="mt-0.5 text-sm text-ink-400">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}

/** Escape closes; focus moves into the dialog on open and returns to the opener on close. */
export function Modal({ open, onClose, title, children, footer }) {
  const panelRef = useRef(null)
  const openerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    openerRef.current = document.activeElement
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    panelRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (openerRef.current instanceof HTMLElement) openerRef.current.focus()
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0" onClick={onClose} role="presentation" aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-ink-700 bg-ink-900 p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold text-ink-50">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1 text-ink-400 hover:bg-ink-800 hover:text-ink-100"
          >
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden="true">
              <path d="M6.3 5 5 6.3 8.7 10 5 13.7 6.3 15 10 11.3 13.7 15 15 13.7 11.3 10 15 6.3 13.7 5 10 8.7z" />
            </svg>
          </button>
        </div>
        {children}
        {footer ? <div className="mt-5 flex justify-end gap-2">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}
