import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Plus,
  FolderPlus,
  FolderBrand,
  TableArt,
  MonitorArt,
  ArticleArt,
} from '../components/icons.jsx'
import GroupCard from '../components/GroupCard.jsx'
import FocusedGroupCard from '../components/FocusedGroupCard.jsx'
import Modal from '../components/Modal.jsx'
import AnimatedNumber from '../components/AnimatedNumber.jsx'
import { Button, Card, Input, Field, Spinner } from '../components/ui.jsx'
import { api } from '../api.js'

const gridContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
}
const gridItem = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 280, damping: 24 },
  },
}

function StatCard({ icon: Icon, label, value, tone }) {
  return (
    <Card className="flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
      <span className={`grid h-11 w-11 place-items-center rounded-xl ${tone}`}>
        <Icon size={26} />
      </span>
      <div>
        <p className="text-2xl font-semibold leading-none tracking-tight">
          <AnimatedNumber value={value} />
        </p>
        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </p>
      </div>
    </Card>
  )
}

export default function Dashboard() {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [focusedGroupId, setFocusedGroupId] = useState(null)
  // Track the latest group object so the focused overlay sees fresh data
  // after add/remove PC operations.
  const focusedGroup = groups.find((g) => g.id === focusedGroupId) || null

  const load = async () => {
    try {
      setGroups(await api.listGroups())
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const createGroup = async () => {
    if (!name.trim()) return
    setBusy(true)
    try {
      await api.createGroup(name.trim())
      setName('')
      setCreating(false)
      load()
    } finally {
      setBusy(false)
    }
  }

  const totalPCs = groups.reduce((n, g) => n + g.pcs.length, 0)
  const totalDocs = groups.reduce(
    (n, g) => n + g.pcs.reduce((m, p) => m + (p.document_count || 0), 0),
    0,
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Dashboard</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organize machines into groups and scan their documents for keywords.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus size={16} /> Create Group
        </Button>
      </div>

      {/* Stats */}
      <motion.div
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        variants={gridContainer}
        initial="hidden"
        animate="show"
      >
        {[
          { icon: TableArt, label: 'Groups', value: groups.length },
          { icon: MonitorArt, label: 'PCs / Machines', value: totalPCs },
          { icon: ArticleArt, label: 'Documents', value: totalDocs },
        ].map((s) => (
          <motion.div
            key={s.label}
            variants={gridItem}
            whileHover={{ y: -4 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
          >
            <StatCard
              icon={s.icon}
              label={s.label}
              value={s.value}
              tone="bg-slate-100 dark:bg-slate-800"
            />
          </motion.div>
        ))}
      </motion.div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error} — is the backend running on port 8000?
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
          <Spinner /> Loading…
        </div>
      ) : groups.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
            <FolderBrand size={28} />
          </span>
          <div>
            <p className="font-medium">No groups yet</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Create your first group to start organizing PCs.
            </p>
          </div>
          <Button onClick={() => setCreating(true)} className="mt-1">
            <Plus size={16} /> Create Group
          </Button>
        </Card>
      ) : (
        // Masonry layout via CSS columns — short cards fill the gaps
        // next to taller ones, so the dashboard packs tightly.
        <motion.div
          className="gap-4 columns-1 sm:columns-2 lg:columns-3"
          variants={gridContainer}
          initial="hidden"
          animate="show"
        >
          {groups.map((g) => {
            // Hide the grid card while it's focused so Framer Motion morphs
            // the shared layoutId between the two without showing a ghost.
            const isFocused = focusedGroupId === g.id
            return (
              <motion.div
                key={g.id}
                variants={gridItem}
                whileHover={isFocused ? undefined : { y: -4 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className="mb-4 break-inside-avoid"
                style={{ visibility: isFocused ? 'hidden' : 'visible' }}
              >
                <GroupCard
                  group={g}
                  onChange={load}
                  onFocus={(grp) => setFocusedGroupId(grp.id)}
                />
              </motion.div>
            )
          })}
        </motion.div>
      )}

      {/* Focused / expanded view of a group — morphs from its grid position */}
      <AnimatePresence>
        {focusedGroup && (
          <FocusedGroupCard
            key={focusedGroup.id}
            group={focusedGroup}
            onChange={load}
            onClose={() => setFocusedGroupId(null)}
          />
        )}
      </AnimatePresence>

      {creating && (
        <Modal
          title="Create Group"
          subtitle="Groups hold one or more PCs."
          onClose={() => setCreating(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setCreating(false)}>
                Cancel
              </Button>
              <Button
                onClick={createGroup}
                loading={busy}
                disabled={!name.trim()}
              >
                Create
              </Button>
            </>
          }
        >
          <Field label="Group name">
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createGroup()}
              placeholder="e.g. Finance Department"
            />
          </Field>
        </Modal>
      )}
    </div>
  )
}
