import { useEffect, useState, useRef, lazy, Suspense } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ChevronRight,
  BarChart3,
  AlertTriangle,
  FileText,
  Tag,
} from '../components/icons.jsx'
import { motion } from 'framer-motion'
import ScanResults from '../components/ScanResults.jsx'
import ScannerLoader from '../components/ScannerLoader.jsx'
import BackButton from '../components/BackButton.jsx'
import { Card, Spinner } from '../components/ui.jsx'
import { api } from '../api.js'

// Charts pull in recharts (heavy) — load only when results are shown.
const ScanCharts = lazy(() => import('../components/ScanCharts.jsx'))

export default function Results() {
  const { pcId, sessionId } = useParams()
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('pending')
  const [progress, setProgress] = useState('Starting…')
  const [error, setError] = useState(null)
  const timer = useRef(null)

  useEffect(() => {
    let cancelled = false

    const poll = async () => {
      try {
        const res = await api.getResults(sessionId)
        if (cancelled) return
        if (res.status === 'done') {
          setData(res)
          setStatus('done')
          return
        }
        if (res.status === 'error') {
          setError(res.error || 'Scan failed')
          setStatus('error')
          return
        }
        setStatus(res.status)
        setProgress(res.progress || 'Scanning…')
        timer.current = setTimeout(poll, 2000)
      } catch (e) {
        if (cancelled) return
        setError(e.message)
        setStatus('error')
      }
    }

    poll()
    return () => {
      cancelled = true
      if (timer.current) clearTimeout(timer.current)
    }
  }, [sessionId])

  return (
    <div className="flex flex-col gap-6">
      {/* Back + breadcrumb */}
      <div className="flex flex-wrap items-center gap-3">
        <BackButton to={`/pc/${pcId}`} label="PC" />
        <nav className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
          <Link to="/" className="transition hover:text-slate-900 dark:hover:text-slate-100">
            Dashboard
          </Link>
          <ChevronRight size={14} />
          <Link
            to={`/pc/${pcId}`}
            className="transition hover:text-slate-900 dark:hover:text-slate-100"
          >
            PC
          </Link>
          <ChevronRight size={14} />
          <span className="font-medium text-slate-700 dark:text-slate-200">
            Scan Results
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-army-50 text-army-600 dark:bg-army-500/15 dark:text-army-300">
          <BarChart3 size={22} />
        </span>
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Scan Results</h2>
          {status === 'done' && data && (
            <p className="mt-0.5 flex flex-wrap items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <FileText size={13} /> {data.doc_count} document
                {data.doc_count === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Tag size={13} /> {data.keywords.length} keyword
                {data.keywords.length === 1 ? '' : 's'}
              </span>
            </p>
          )}
        </div>
      </div>

      {status !== 'done' && status !== 'error' && (
        <Card>
          <ScannerLoader progress={progress} />
        </Card>
      )}

      {status === 'error' && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertTriangle size={20} />
          <div>
            <p className="font-medium">Scan failed</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      )}

      {status === 'done' && data && (
        <motion.div
          className="flex flex-col gap-6"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <Suspense
            fallback={
              <Card className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500 dark:text-slate-400">
                <Spinner /> Loading charts…
              </Card>
            }
          >
            <ScanCharts data={data} />
          </Suspense>
          <ScanResults data={data} />
        </motion.div>
      )}
    </div>
  )
}
