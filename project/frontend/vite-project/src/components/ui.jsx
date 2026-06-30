import { motion } from 'framer-motion'
import { Loader2 } from './icons.jsx'

// ---- Button ---------------------------------------------------------------
const VARIANTS = {
  primary:
    'bg-army-600 text-white hover:bg-army-500 active:bg-army-700 shadow-sm shadow-army-600/20 disabled:bg-army-600/50',
  success:
    'bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700 shadow-sm shadow-emerald-600/20 disabled:opacity-50',
  destructive:
    'bg-rose-600 text-white hover:bg-rose-500 active:bg-rose-700 shadow-sm shadow-rose-600/20 disabled:bg-rose-600/40 disabled:cursor-not-allowed',
  secondary:
    'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700',
  ghost:
    'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
  outline:
    'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800',
  danger:
    'text-slate-400 hover:text-rose-500 dark:text-slate-500 dark:hover:text-rose-400',
}

const SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  icon: 'h-9 w-9 justify-center',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  ...props
}) {
  const isDisabled = disabled || loading
  return (
    <motion.button
      disabled={isDisabled}
      whileHover={isDisabled ? undefined : { scale: 1.03 }}
      whileTap={isDisabled ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 400, damping: 17 }}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-army-500/50 disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </motion.button>
  )
}

// ---- Card -----------------------------------------------------------------
export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white/90 shadow-sm backdrop-blur-sm transition-shadow duration-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/85 dark:shadow-black/30 dark:hover:border-army-500/30 dark:hover:shadow-lg dark:hover:shadow-army-500/10 ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

// ---- Badge ----------------------------------------------------------------
const BADGE_TONES = {
  army:
    'bg-army-50 text-army-700 ring-army-600/15 dark:bg-army-500/10 dark:text-army-300 dark:ring-army-400/20',
  slate:
    'bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-400/20',
  amber:
    'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20',
  emerald:
    'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20',
}

export function Badge({ tone = 'slate', className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

// ---- Input ----------------------------------------------------------------
export function Input({ className = '', ...props }) {
  return (
    <input
      className={`w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-army-500 focus:ring-2 focus:ring-army-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 ${className}`}
      {...props}
    />
  )
}

export function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-slate-600 dark:text-slate-400">
        {label}
      </span>
      {children}
    </label>
  )
}

// ---- Spinner --------------------------------------------------------------
export function Spinner({ size = 18, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />
}
