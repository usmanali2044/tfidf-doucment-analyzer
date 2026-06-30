import { motion } from 'framer-motion'
import { ClipboardList, ListFilter, Trophy } from './icons.jsx'
import { Card } from './ui.jsx'

const MEDALS = ['🥇', '🥈', '🥉']

const rowsContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.1 } },
}
const rowItem = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 26 } },
}

function Rank({ rank }) {
  const medal = MEDALS[rank - 1]
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      {medal ? (
        <span className="text-base leading-none">{medal}</span>
      ) : (
        <span className="grid h-5 w-5 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {rank}
        </span>
      )}
      {medal && (
        <span className="font-medium text-slate-500 dark:text-slate-400">
          {rank}
        </span>
      )}
    </span>
  )
}

// A bar that grows from 0 to its target width on mount.
function Bar({ pct, className }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <motion.div
        className={`h-full rounded-full ${className}`}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      />
    </div>
  )
}

function topRowClass(rank) {
  if (rank === 1) return 'bg-amber-50/60 dark:bg-amber-500/[0.07]'
  if (rank === 2) return 'bg-slate-50 dark:bg-slate-500/[0.06]'
  if (rank === 3) return 'bg-orange-50/60 dark:bg-orange-500/[0.06]'
  return ''
}

function times(n) {
  return `${n} ${n === 1 ? 'time' : 'times'}`
}

export default function ScanResults({ data }) {
  const maxOverall = Math.max(1, ...data.overall.map((r) => r.total_hits))

  return (
    <div className="flex flex-col gap-6">
      {/* OVERALL SUMMARY */}
      <Card className="overflow-hidden">
        <header className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
          <ClipboardList size={17} className="text-army-500" />
          <h3 className="text-sm font-semibold">Overall Summary</h3>
          <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
            <Trophy size={12} /> ranked by total hits
          </span>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                <th className="w-24 px-5 py-2.5 font-medium">Rank</th>
                <th className="px-5 py-2.5 font-medium">Document</th>
                <th className="w-44 px-5 py-2.5 font-medium">Total Hits</th>
                <th className="px-5 py-2.5 font-medium">Keywords Matched</th>
              </tr>
            </thead>
            <motion.tbody
              className="divide-y divide-slate-100 dark:divide-slate-800"
              variants={rowsContainer}
              initial="hidden"
              animate="show"
            >
              {data.overall.map((row) => (
                <motion.tr
                  key={row.document_id}
                  variants={rowItem}
                  className={topRowClass(row.rank)}
                >
                  <td className="px-5 py-3">
                    <Rank rank={row.rank} />
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-800 dark:text-slate-100">
                    {row.filename}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-20">
                        <Bar
                          pct={(row.total_hits / maxOverall) * 100}
                          className="bg-army-500"
                        />
                      </div>
                      <span className="tabular-nums text-slate-600 dark:text-slate-300">
                        {times(row.total_hits)}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    {row.keywords_matched.length ? (
                      <div className="flex flex-wrap gap-1">
                        {row.keywords_matched.map((k) => (
                          <span
                            key={k}
                            className="rounded-md bg-army-50 px-1.5 py-0.5 text-[11px] font-medium text-army-600 dark:bg-army-500/10 dark:text-army-300"
                          >
                            {k}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-300 dark:text-slate-600">—</span>
                    )}
                  </td>
                </motion.tr>
              ))}
            </motion.tbody>
          </table>
        </div>
      </Card>

      {/* PER-KEYWORD BREAKDOWN */}
      <div>
        <header className="mb-3 flex items-center gap-2">
          <ListFilter size={17} className="text-army-500" />
          <h3 className="text-sm font-semibold">Per-Keyword Breakdown</h3>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          {data.keywords.map((kw) => {
            const rows = data.per_keyword[kw] || []
            const max = Math.max(1, ...rows.map((r) => r.occurrences))
            return (
              <Card key={kw} className="overflow-hidden">
                <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <span className="text-sm font-medium text-army-600 dark:text-army-300">
                    {kw}
                  </span>
                </div>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rows.map((row) => (
                      <tr
                        key={row.document_id}
                        className={topRowClass(row.rank)}
                      >
                        <td className="w-16 px-4 py-2">
                          <Rank rank={row.rank} />
                        </td>
                        <td className="max-w-0 truncate px-4 py-2 text-slate-700 dark:text-slate-200">
                          {row.filename}
                        </td>
                        <td className="w-28 px-4 py-2">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-10">
                              <Bar
                                pct={(row.occurrences / max) * 100}
                                className="bg-army-400"
                              />
                            </div>
                            <span className="tabular-nums text-slate-500 dark:text-slate-400">
                              {times(row.occurrences)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
