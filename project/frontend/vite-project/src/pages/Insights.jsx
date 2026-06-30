import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Sliders,
  TrendUp,
  Trophy,
  Tag,
  ChevronRight,
  RefreshCw,
  MonitorArt,
  ArticleArt,
  TableArt,
} from '../components/icons.jsx'
import { Card, Button, Spinner, Badge } from '../components/ui.jsx'
import AnimatedNumber from '../components/AnimatedNumber.jsx'
import { api } from '../api.js'
import { formatDateTime, timeAgo } from '../format.js'

// Three weight presets the user can pick from. Numbers are intentionally
// round so a casual user gets the idea without thinking about it.
const WEIGHT_PRESETS = {
  Low: 1,
  Medium: 3,
  High: 10,
}
const DEFAULT_WEIGHT = WEIGHT_PRESETS.Medium

function presetForWeight(w) {
  for (const [name, val] of Object.entries(WEIGHT_PRESETS)) {
    if (val === w) return name
  }
  return null
}

function fmtDate(iso) {
  if (!iso) return '—'
  return `${formatDateTime(iso)} (${timeAgo(iso)})`
}

// Tint a row by where it sits on the risk distribution.
function riskTint(score, max) {
  if (max <= 0 || score === 0) return ''
  const r = score / max
  if (r >= 0.75)
    return 'border-l-4 border-rose-500 bg-rose-50/40 dark:bg-rose-500/[0.07]'
  if (r >= 0.4)
    return 'border-l-4 border-amber-500 bg-amber-50/40 dark:bg-amber-500/[0.07]'
  return 'border-l-4 border-emerald-500 bg-emerald-50/30 dark:bg-emerald-500/[0.05]'
}

const MEDALS = ['🥇', '🥈', '🥉']

export default function Insights() {
  const [groups, setGroups] = useState([])
  const [data, setData] = useState({ keywords: [], pcs: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [groupId, setGroupId] = useState('')
  const [weights, setWeights] = useState({}) // keyword -> number
  const [showWeights, setShowWeights] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const res = await api.pcLeaderboard(groupId || undefined)
      setData(res)
      // Seed weights for any newly-seen keywords with the default.
      setWeights((prev) => {
        const next = { ...prev }
        for (const k of res.keywords) {
          if (!(k in next)) next[k] = DEFAULT_WEIGHT
        }
        return next
      })
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    api
      .listGroups()
      .then(setGroups)
      .catch(() => {})
  }, [])

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId])

  // Compute risk scores client-side (lets the user retune live).
  const scored = useMemo(() => {
    const rows = data.pcs.map((pc) => {
      let score = 0
      for (const [kw, hits] of Object.entries(pc.by_keyword || {})) {
        score += (weights[kw] ?? DEFAULT_WEIGHT) * hits
      }
      return { ...pc, risk_score: score }
    })
    rows.sort((a, b) => b.risk_score - a.risk_score)
    return rows
  }, [data.pcs, weights])

  const maxScore = scored.reduce((m, r) => Math.max(m, r.risk_score), 0)
  const totalHits = scored.reduce((m, r) => m + r.total_hits, 0)
  const matchedPcs = scored.filter((r) => r.total_hits > 0).length

  const setWeight = (kw, w) =>
    setWeights((prev) => ({ ...prev, [kw]: w }))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <MonitorArt size={28} />
          </span>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              PC Insights
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Across every PC you've scanned — who's carrying the most
              sensitive content. Top of the list = look here first.
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={load}>
          <RefreshCw size={15} /> Refresh
        </Button>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            icon: MonitorArt,
            label: 'PCs with at least one match',
            value: matchedPcs,
            brand: true,
          },
          {
            icon: TableArt,
            label: 'Keywords ever searched',
            value: data.keywords.length,
            brand: true,
          },
          {
            icon: ArticleArt,
            label: 'Matches found across every PC',
            value: totalHits,
            brand: true,
          },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-3 p-4">
            <span className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <s.icon size={24} />
            </span>
            <div>
              <p className="text-2xl font-semibold leading-none tracking-tight">
                <AnimatedNumber value={s.value} />
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.label}
              </p>
            </div>
          </Card>
        ))}
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
        <select
          value={groupId}
          onChange={(e) => setGroupId(e.target.value)}
          className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-700 outline-none focus:border-army-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="">All groups</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>

        <button
          onClick={() => setShowWeights((s) => !s)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-army-400 hover:text-army-700 dark:border-slate-700 dark:text-slate-200 dark:hover:border-army-500 dark:hover:text-army-300"
        >
          <Sliders size={14} />
          {showWeights ? 'Hide' : 'Show'} importance settings
        </button>
      </div>

      {/* How the score works — plain English */}
      <Card className="p-4">
        <p className="text-sm text-slate-700 dark:text-slate-200">
          <strong className="font-semibold text-slate-900 dark:text-slate-100">
            How the Importance score works:
          </strong>{' '}
          every keyword gets an importance — <em>Low</em>, <em>Medium</em>, or{' '}
          <em>High</em>. A PC's score is just the number of times each keyword
          was found on it, multiplied by that importance, added up.
        </p>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Example: if "top secret" is High (×10) and you find it 5 times on a
          PC, that's <strong>50 points</strong>. Higher score = more important
          PC to check first.
        </p>
      </Card>

      {/* Importance settings panel */}
      <AnimatePresence initial={false}>
        {showWeights && data.keywords.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            style={{ overflow: 'hidden' }}
          >
            <Card className="p-4">
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                How important is each keyword?
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.keywords.map((kw) => {
                  const w = weights[kw] ?? DEFAULT_WEIGHT
                  const preset = presetForWeight(w)
                  return (
                    <div
                      key={kw}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                        {kw}
                      </span>
                      <div className="flex gap-1">
                        {Object.entries(WEIGHT_PRESETS).map(([name, val]) => (
                          <button
                            key={name}
                            onClick={() => setWeight(kw, val)}
                            title={`Each match counts as ${val} point${val === 1 ? '' : 's'}`}
                            className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                              preset === name
                                ? 'bg-army-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                            }`}
                          >
                            {name} ×{val}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Leaderboard */}
      <Card className="overflow-hidden">
        <header className="flex items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
          <Trophy size={17} className="text-army-500" />
          <h3 className="text-sm font-semibold">
            Which PC should you check first?
          </h3>
          <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
            <TrendUp size={12} /> ranked by Importance score
          </span>
        </header>

        {loading ? (
          <div className="flex items-center justify-center gap-2 px-5 py-10 text-sm text-slate-500 dark:text-slate-400">
            <Spinner /> Crunching scans…
          </div>
        ) : scored.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400 dark:text-slate-500">
            No completed scans yet. Run a scan on any PC to start seeing
            rankings.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  <th className="w-20 px-5 py-2.5 font-medium">Rank</th>
                  <th className="px-5 py-2.5 font-medium">PC</th>
                  <th className="px-5 py-2.5 font-medium">Group</th>
                  <th className="px-5 py-2.5 font-medium" title="Higher = more important. Click 'How importance works' above for the formula.">
                    Importance score
                  </th>
                  <th className="px-5 py-2.5 font-medium" title="Raw count of all keyword matches found on this PC.">
                    Matches found
                  </th>
                  <th className="px-5 py-2.5 font-medium">Top keywords</th>
                  <th className="px-5 py-2.5 font-medium">Last scanned</th>
                </tr>
              </thead>
              <motion.tbody
                className="divide-y divide-slate-100 dark:divide-slate-800"
                initial="hidden"
                animate="show"
                variants={{
                  hidden: {},
                  show: { transition: { staggerChildren: 0.04 } },
                }}
              >
                {scored.map((pc, i) => {
                  const rank = i + 1
                  const medal = MEDALS[rank - 1]
                  const topKws = Object.entries(pc.by_keyword || {})
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 4)
                  const pct = maxScore > 0 ? (pc.risk_score / maxScore) * 100 : 0
                  return (
                    <motion.tr
                      key={pc.pc_id}
                      variants={{
                        hidden: { opacity: 0, y: 8 },
                        show: { opacity: 1, y: 0 },
                      }}
                      className={`transition hover:bg-slate-50/40 dark:hover:bg-slate-800/20 ${riskTint(
                        pc.risk_score,
                        maxScore,
                      )}`}
                    >
                      <td className="px-5 py-3 tabular-nums">
                        {medal ? (
                          <span className="inline-flex items-center gap-1">
                            <span className="text-base leading-none">
                              {medal}
                            </span>
                            <span className="font-medium text-slate-500 dark:text-slate-400">
                              {rank}
                            </span>
                          </span>
                        ) : (
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {rank}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <Link
                          to={`/pc/${pc.pc_id}`}
                          className="inline-flex items-center gap-1 font-medium text-slate-800 transition hover:text-army-600 dark:text-slate-100 dark:hover:text-army-300"
                        >
                          {pc.pc_name}
                          <ChevronRight size={13} />
                        </Link>
                        {pc.ip_address && (
                          <p className="text-[11px] text-slate-400 dark:text-slate-500">
                            {pc.ip_address}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                        {pc.group_name || '—'}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <motion.div
                              className="h-full rounded-full bg-army-500"
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{
                                duration: 0.8,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                            />
                          </div>
                          <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                            <AnimatedNumber value={pc.risk_score} duration={0.7} />
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 tabular-nums text-slate-600 dark:text-slate-300">
                        {pc.total_hits}
                      </td>
                      <td className="px-5 py-3">
                        {topKws.length === 0 ? (
                          <span className="text-slate-300 dark:text-slate-600">
                            —
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {topKws.map(([kw, hits]) => (
                              <span
                                key={kw}
                                className="inline-flex items-center gap-1 rounded-md bg-army-50 px-1.5 py-0.5 text-[11px] font-medium text-army-700 dark:bg-army-500/10 dark:text-army-300"
                              >
                                {kw}
                                <span className="rounded bg-army-600/10 px-1 tabular-nums text-army-700 dark:text-army-300">
                                  {hits}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {pc.last_scanned_at ? (
                          <span title={formatDateTime(pc.last_scanned_at)}>
                            {timeAgo(pc.last_scanned_at)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </motion.tr>
                  )
                })}
              </motion.tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Keyword × PC heatmap */}
      {!loading && data.keywords.length > 0 && scored.some((p) => p.total_hits) && (
        <Card className="overflow-hidden">
          <header className="flex items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
            <Tag size={17} className="text-army-500" />
            <h3 className="text-sm font-semibold">
              Heatmap — every PC, every keyword
            </h3>
            <span className="ml-auto text-xs text-slate-400 dark:text-slate-500">
              darker green = more matches
            </span>
          </header>
          <div className="overflow-x-auto">
            <Heatmap rows={scored} keywords={data.keywords} />
          </div>
        </Card>
      )}
    </div>
  )
}

function Heatmap({ rows, keywords }) {
  const max = rows.reduce(
    (m, r) =>
      Math.max(m, ...keywords.map((k) => (r.by_keyword?.[k] || 0))),
    1,
  )
  const cellColor = (v) => {
    if (!v) return ''
    const a = Math.min(0.95, 0.08 + (v / max) * 0.85)
    // army-600 with variable alpha — readable on both modes.
    return `rgba(76, 101, 39, ${a})`
  }
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr>
          <th className="sticky left-0 z-10 bg-slate-50/70 px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
            PC
          </th>
          {keywords.map((kw) => (
            <th
              key={kw}
              className="whitespace-nowrap px-3 py-2 text-left text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              {kw}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((pc) => (
          <tr key={pc.pc_id}>
            <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:bg-slate-900 dark:text-slate-200">
              {pc.pc_name}
            </td>
            {keywords.map((kw) => {
              const v = pc.by_keyword?.[kw] || 0
              const bg = cellColor(v)
              return (
                <td
                  key={kw}
                  title={`${kw}: ${v}`}
                  className="px-3 py-1.5 text-center text-xs font-medium tabular-nums"
                  style={{
                    background: bg,
                    color: v && v / max > 0.55 ? 'white' : 'inherit',
                  }}
                >
                  {v || ''}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
