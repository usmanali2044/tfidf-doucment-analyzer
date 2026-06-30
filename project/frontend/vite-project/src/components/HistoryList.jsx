import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Clock,
  FileText,
  Tag,
  Trophy,
  Trash2,
  ChevronRight,
  Loader2,
  CheckCircle2,
  XCircle,
  FolderOpen,
  Monitor,
} from './icons.jsx'
import { Badge } from './ui.jsx'
import { formatDateTime, timeAgo } from '../format.js'

function StatusBadge({ status }) {
  if (status === 'done')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20">
        <CheckCircle2 size={11} /> Completed
      </span>
    )
  if (status === 'error')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20">
        <XCircle size={11} /> Failed
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20">
      <Loader2 size={11} className="animate-spin" /> Running
    </span>
  )
}

export default function HistoryList({ items, onDelete, showLocation = false }) {
  if (!items || items.length === 0) {
    return (
      <p className="px-5 py-10 text-center text-sm text-slate-400 dark:text-slate-500">
        No scans yet. Run a scan to see its history here.
      </p>
    )
  }

  return (
    <motion.ul
      className="divide-y divide-slate-100 dark:divide-slate-800"
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
    >
      {items.map((s) => (
        <motion.li
          key={s.id}
          variants={{
            hidden: { opacity: 0, y: 10 },
            show: { opacity: 1, y: 0 },
          }}
          className="group flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center dark:hover:bg-slate-800/30"
        >
          <div className="min-w-0 flex-1">
            {/* line 1: status + when + location */}
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={s.status} />
              <span
                className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400"
                title={formatDateTime(s.scanned_at)}
              >
                <Clock size={12} /> {formatDateTime(s.scanned_at)}
                <span className="text-slate-300 dark:text-slate-600">·</span>
                {timeAgo(s.scanned_at)}
              </span>
              {showLocation && s.group_name && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <FolderOpen size={12} /> {s.group_name}
                  <span className="text-slate-300 dark:text-slate-600">/</span>
                  <Monitor size={12} /> {s.pc_name}
                </span>
              )}
            </div>

            {/* line 2: counts */}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1">
                <FileText size={13} className="text-slate-400" />
                {s.doc_count} file{s.doc_count === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Trophy size={13} className="text-slate-400" />
                {s.total_hits} total hit{s.total_hits === 1 ? '' : 's'}
              </span>
              {s.top_document && (
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  Top: <strong className="font-medium text-slate-700 dark:text-slate-200">{s.top_document.filename}</strong>
                  ({s.top_document.hits})
                </span>
              )}
            </div>

            {/* line 3: formats + keywords */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {s.file_formats?.map((f) => (
                <Badge key={f} tone="slate" className="uppercase">
                  {f}
                </Badge>
              ))}
              {s.file_formats?.length > 0 && s.keywords?.length > 0 && (
                <span className="mx-1 h-3 w-px bg-slate-200 dark:bg-slate-700" />
              )}
              <Tag size={12} className="text-slate-400" />
              {s.keywords?.map((k) => (
                <Badge key={k} tone="army">
                  {k}
                </Badge>
              ))}
            </div>
          </div>

          {/* actions */}
          <div className="flex items-center gap-2 sm:flex-col sm:items-end">
            <Link
              to={`/pc/${s.pc_id}/results/${s.id}`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-army-400 hover:text-army-600 dark:border-slate-700 dark:text-slate-200 dark:hover:border-army-500 dark:hover:text-army-300"
            >
              View results <ChevronRight size={13} />
            </Link>
            {onDelete && (
              <button
                onClick={() => onDelete(s)}
                className="text-slate-300 transition hover:text-rose-500 dark:text-slate-600 dark:hover:text-rose-400"
                title="Delete this scan"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </motion.li>
      ))}
    </motion.ul>
  )
}
