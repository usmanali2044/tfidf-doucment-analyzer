import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
  ResponsiveContainer,
} from 'recharts'
import { BarChart3, Tag } from './icons.jsx'
import { Card } from './ui.jsx'

// A palette that reads well on both light and dark surfaces.
const PALETTE = [
  '#4c6527', // army green
  '#83a350', // light olive
  '#a98b2d', // brass/gold
  '#6f715d', // field gray
  '#3b4f20', // deep olive
  '#b08d57', // khaki
  '#557a3a', // moss
  '#8a6d3b', // bronze
  '#2f3e1c', // dark olive
  '#c2b280', // sand
]

// Distinct color per series; beyond the palette we spread earthy hues so even
// 20+ keywords stay visually distinguishable.
function colorAt(i) {
  if (i < PALETTE.length) return PALETTE[i]
  const hue = (60 + (i - PALETTE.length) * 43) % 360
  const light = 38 + ((i * 7) % 22)
  return `hsl(${hue} 42% ${light}%)`
}

const truncate = (v) => (v.length > 16 ? v.slice(0, 15) + '…' : v)

// Shared axis / grid styling driven by CSS variables so it adapts to theme.
const axisTick = { fill: 'var(--muted)', fontSize: 11 }

// Custom tooltip: Tailwind dark: classes guarantee readable text in both
// themes, and we drop zero entries so the popup stays small (no overlap).
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null
  const rows = payload.filter((p) => p.value > 0)
  if (rows.length === 0) return null
  return (
    <div className="pointer-events-none max-w-[220px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-800">
      <p className="mb-1.5 truncate font-medium text-slate-800 dark:text-slate-100">
        {label}
      </p>
      <div className="flex flex-col gap-1">
        {rows.map((p) => (
          <div
            key={p.dataKey}
            className="flex items-center gap-2 text-slate-600 dark:text-slate-300"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ background: p.color || p.fill }}
            />
            <span className="flex-1 truncate">
              {p.dataKey === 'total' ? 'Total hits' : p.name}
            </span>
            <span className="font-medium tabular-nums text-slate-900 dark:text-slate-50">
              {p.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

const tooltipCursor = { fill: 'var(--muted)', opacity: 0.08 }

function ChartCard({ icon: Icon, title, hint, children }) {
  return (
    <Card className="overflow-hidden">
      <header className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
        <Icon size={17} className="text-army-500" />
        <h3 className="text-sm font-semibold">{title}</h3>
        {hint && (
          <span className="ml-auto text-xs text-slate-400 dark:text-slate-500">
            {hint}
          </span>
        )}
      </header>
      {/* horizontal scroll when there are many bars */}
      <div className="overflow-x-auto px-3 py-4">{children}</div>
    </Card>
  )
}

export default function ScanCharts({ data }) {
  // Per-document totals + per-keyword breakdown (already sorted by total).
  const byDoc = data.overall.map((o) => {
    const row = { name: o.filename, total: o.total_hits }
    for (const kw of data.keywords) {
      const entry = (data.per_keyword[kw] || []).find(
        (e) => e.document_id === o.document_id,
      )
      row[kw] = entry ? entry.occurrences : 0
    }
    return row
  })

  // Total occurrences per keyword across all documents.
  const kwTotals = data.keywords
    .map((kw) => ({
      keyword: kw,
      total: (data.per_keyword[kw] || []).reduce(
        (s, e) => s + e.occurrences,
        0,
      ),
    }))
    .sort((a, b) => b.total - a.total)

  // Width grows with the number of bars so each stays readable; the card
  // body scrolls horizontally when this exceeds the available width.
  const docMinWidth = Math.max(byDoc.length * 64, 480)
  const kwMinWidth = Math.max(kwTotals.length * 56, 480)
  const showLegend = data.keywords.length <= 8

  return (
    <div className="flex flex-col gap-4">
      <ChartCard
        icon={BarChart3}
        title="Hits by document"
        hint="stacked by keyword"
      >
        <div style={{ minWidth: docMinWidth }}>
          <ResponsiveContainer width="100%" height={showLegend ? 360 : 400}>
            <BarChart
              data={byDoc}
              margin={{ top: 8, right: 8, left: -12, bottom: 64 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="name"
                tickFormatter={truncate}
                interval={0}
                angle={-32}
                textAnchor="end"
                height={72}
                tick={axisTick}
                tickLine={false}
                axisLine={{ stroke: 'var(--border)' }}
              />
              <YAxis
                allowDecimals={false}
                tick={axisTick}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={tooltipCursor}
                wrapperStyle={{ zIndex: 50, outline: 'none' }}
              />
              {showLegend && (
                <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
              )}
              {data.keywords.map((kw, i) => (
                <Bar
                  key={kw}
                  dataKey={kw}
                  stackId="hits"
                  fill={colorAt(i)}
                  maxBarSize={54}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <ChartCard
        icon={Tag}
        title="Most frequent keywords"
        hint="total across all files"
      >
        <div style={{ minWidth: kwMinWidth }}>
          <ResponsiveContainer width="100%" height={360}>
            <BarChart
              data={kwTotals}
              margin={{ top: 8, right: 8, left: -12, bottom: 64 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="keyword"
                tickFormatter={truncate}
                interval={0}
                angle={-32}
                textAnchor="end"
                height={72}
                tick={axisTick}
                tickLine={false}
                axisLine={{ stroke: 'var(--border)' }}
              />
              <YAxis
                allowDecimals={false}
                tick={axisTick}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={tooltipCursor}
                wrapperStyle={{ zIndex: 50, outline: 'none' }}
              />
              <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={56}>
                {kwTotals.map((e, i) => (
                  <Cell key={e.keyword} fill={colorAt(i)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  )
}
