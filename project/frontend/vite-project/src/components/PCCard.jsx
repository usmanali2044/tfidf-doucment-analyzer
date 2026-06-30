import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MonitorArt, FileText, Trash2 } from './icons.jsx'

export default function PCCard({ pc, onDelete }) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
      className="group flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/60 pr-2 transition-colors hover:border-army-300 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-army-500/50 dark:hover:bg-slate-800"
    >
      <Link
        to={`/pc/${pc.id}`}
        className="flex min-w-0 flex-1 items-center gap-2.5 py-2.5 pl-3"
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-slate-100 dark:bg-slate-700/60">
          <MonitorArt size={18} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
            {pc.name}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            {pc.ip_address || 'No IP'}
          </p>
        </div>
        <span className="ml-auto flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-700/60 dark:text-slate-300">
          <FileText size={11} />
          {pc.document_count}
        </span>
      </Link>

      <button
        type="button"
        onClick={() => onDelete(pc)}
        aria-label={`Delete ${pc.name}`}
        title="Delete PC"
        className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-400 transition hover:bg-rose-100 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
      >
        <Trash2 size={16} />
      </button>
    </motion.div>
  )
}
