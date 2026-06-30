import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  RefreshCw,
  X,
  Tag,
  ScanBrand,
  Monitor,
  Folder,
} from '../components/icons.jsx'
import HistoryList from '../components/HistoryList.jsx'
import { Card, Button, Input, Spinner } from '../components/ui.jsx'
import { api } from '../api.js'

const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'done', label: 'Completed' },
  { value: 'running', label: 'Running' },
  { value: 'pending', label: 'Pending' },
  { value: 'error', label: 'Failed' },
]

// Lightweight debounce so typing in the search box doesn't fire one request
// per keystroke.
function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

function selectClass() {
  return 'h-9 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-700 outline-none focus:border-army-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
}

export default function History() {
  const [groups, setGroups] = useState([])
  const [data, setData] = useState({ items: [], total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Filters
  const [groupId, setGroupId] = useState('')
  const [pcId, setPcId] = useState('')
  const [status, setStatus] = useState('')
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounced(query)

  // Load groups once for the cascading PC dropdown.
  useEffect(() => {
    api.listGroups().then(setGroups).catch(() => {})
  }, [])

  // PCs for the chosen group (or all PCs across groups when no group filter).
  const pcOptions = useMemo(() => {
    const list = []
    for (const g of groups) {
      if (groupId && String(g.id) !== groupId) continue
      for (const p of g.pcs)
        list.push({ id: p.id, label: `${g.name} / ${p.name}` })
    }
    return list
  }, [groups, groupId])

  const groupFileCount = (group) =>
    group.pcs.reduce((sum, pc) => sum + (pc.document_count || 0), 0)

  // Refetch whenever any filter changes.
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api
      .globalHistory({
        group_id: groupId || undefined,
        pc_id: pcId || undefined,
        status: status || undefined,
        q: debouncedQuery || undefined,
      })
      .then((res) => !cancelled && (setData(res), setError(null)))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [groupId, pcId, status, debouncedQuery])

  // Reset group and PC when the chosen group no longer exists or no longer contains the selected PC.
  useEffect(() => {
    if (groupId && !groups.some((g) => String(g.id) === groupId)) {
      setGroupId('')
      setPcId('')
      return
    }
    if (!pcId) return
    if (!pcOptions.some((o) => String(o.id) === pcId)) setPcId('')
  }, [groups, groupId, pcId, pcOptions])

  const remove = async (s) => {
    if (!confirm('Delete this scan from history?')) return
    await api.deleteSession(s.id)
    // Optimistic refetch with current filters.
    const res = await api.globalHistory({
      group_id: groupId || undefined,
      pc_id: pcId || undefined,
      status: status || undefined,
      q: debouncedQuery || undefined,
    })
    setData(res)
  }

  const clearFilters = () => {
    setGroupId('')
    setPcId('')
    setStatus('')
    setQuery('')
  }

  const hasFilters = !!(groupId || pcId || status || query)
  const done = data.items.filter((s) => s.status === 'done').length

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <ScanBrand size={28} />
          </span>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              Scan History
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {hasFilters
                ? `${data.items.length} of ${data.total} matching scans`
                : `Every scan across all groups and PCs — ${data.total} total, ${done} completed`}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            // re-trigger by resetting state to identical values
            setData((d) => ({ ...d }))
            // explicit refetch
            api
              .globalHistory({
                group_id: groupId || undefined,
                pc_id: pcId || undefined,
                status: status || undefined,
                q: debouncedQuery || undefined,
              })
              .then(setData)
          }}
        >
          <RefreshCw size={15} /> Refresh
        </Button>
      </div>

      {/* Filter bar */}
      <motion.div
        layout
        className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
      >
        <select
          value={groupId}
          onChange={(e) => setGroupId(e.target.value)}
          className={selectClass()}
        >
          <option value="">All groups</option>
          {groups.map((g) => {
            const fileCount = groupFileCount(g)
            return (
              <option key={g.id} value={g.id}>
                {g.name} ({g.pcs.length} PC{g.pcs.length === 1 ? '' : 's'}, {fileCount} file{fileCount === 1 ? '' : 's'})
              </option>
            )
          })}
        </select>

        <select
          value={pcId}
          onChange={(e) => setPcId(e.target.value)}
          className={selectClass()}
          disabled={pcOptions.length === 0}
        >
          <option value="">{groupId ? 'All PCs in group' : 'All PCs'}</option>
          {pcOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={selectClass()}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <div className="relative min-w-[180px] flex-1">
          <Tag
            size={14}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search keywords…"
            className="h-9 pl-7"
          />
        </div>

        {hasFilters && (
          <button
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X size={13} /> Clear filters
          </button>
        )}
      </motion.div>

      {groupId && groups.some((g) => String(g.id) === groupId) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          <span className="font-medium">Selected group:</span>
          {(() => {
            const group = groups.find((g) => String(g.id) === groupId)
            const fileCount = groupFileCount(group)
            return (
              <>
                <span className="inline-flex items-center gap-1 rounded-full bg-army-50 px-2 py-1 text-army-700 dark:bg-army-500/15 dark:text-army-300">
                  <Monitor size={12} /> {group.pcs.length} PC{group.pcs.length === 1 ? '' : 's'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Folder size={12} /> {fileCount} file{fileCount === 1 ? '' : 's'}
                </span>
              </>
            )
          })()}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-5 py-10 text-sm text-slate-500 dark:text-slate-400">
            <Spinner /> Loading…
          </div>
        ) : data.items.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400 dark:text-slate-500">
            {hasFilters
              ? 'No scans match these filters.'
              : 'No scans yet. Run a scan to see its history here.'}
          </p>
        ) : (
          <HistoryList items={data.items} onDelete={remove} showLocation />
        )}
      </Card>
    </div>
  )
}
