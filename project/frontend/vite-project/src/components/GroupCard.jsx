import { useState } from 'react'
import { motion } from 'framer-motion'
import { Plus, Trash2, FolderBrand, Monitor, FileText } from './icons.jsx'
import PCCard from './PCCard.jsx'
import Modal from './Modal.jsx'
import ConfirmDeleteModal from './ConfirmDeleteModal.jsx'
import { Button, Card, Input, Field } from './ui.jsx'
import { api } from '../api.js'

export default function GroupCard({ group, onChange, onFocus }) {
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name: '', ip_address: '', description: '' })
  const [busy, setBusy] = useState(false)
  const fileCount = group.pcs.reduce((sum, pc) => sum + (pc.document_count || 0), 0)
  // pending = null | { kind, name, warning, onConfirm }
  const [pending, setPending] = useState(null)

  const addPC = async () => {
    if (!form.name.trim()) return
    setBusy(true)
    try {
      await api.createPC(group.id, form)
      setForm({ name: '', ip_address: '', description: '' })
      setAdding(false)
      onChange()
    } finally {
      setBusy(false)
    }
  }

  const deleteGroup = () =>
    setPending({
      kind: 'group',
      name: group.name,
      warning:
        group.pcs.length > 0
          ? `This also deletes its ${group.pcs.length} PC${
              group.pcs.length === 1 ? '' : 's'
            } and all their documents and scans.`
          : '',
      onConfirm: async () => {
        await api.deleteGroup(group.id)
        onChange()
      },
    })

  const deletePC = (pc) =>
    setPending({
      kind: 'PC',
      name: pc.name,
      warning: 'All of its documents and scan history will be removed.',
      onConfirm: async () => {
        await api.deletePC(pc.id)
        onChange()
      },
    })

  // Bubble-click on the card opens the "focus mode" (centered, enlarged).
  // Interactive children (delete buttons, PC links, Add PC) stop propagation
  // so they keep working without triggering the focus.
  const handleCardClick = () => onFocus && onFocus(group)
  const stop = (e) => e.stopPropagation()

  return (
    <motion.div
      layoutId={`group-card-${group.id}`}
      // Snappier spring with a touch of overshoot = the "pop" effect on
      // morph between grid card and focused card.
      transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.6 }}
      whileHover={{ scale: 1.015 }}
      whileTap={{ scale: 0.985 }}
      onClick={handleCardClick}
      className="cursor-pointer"
    >
      <Card className="flex flex-col">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <FolderBrand size={18} />
          </span>
          <div>
            <h3 className="text-sm font-semibold leading-tight">{group.name}</h3>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 rounded-full bg-army-50 px-2 py-1 text-army-700 dark:bg-army-500/15 dark:text-army-300">
                <Monitor size={10} /> {group.pcs.length} PC{group.pcs.length === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <FileText size={10} /> {fileCount} file{fileCount === 1 ? '' : 's'}
              </span>
            </div>
          </div>
        </div>
        <button
          onClick={(e) => { stop(e); deleteGroup() }}
          className="rounded-md p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500 dark:text-slate-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
          title="Delete group"
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        {group.pcs.length === 0 ? (
          <p className="py-3 text-center text-sm text-slate-400 dark:text-slate-500">
            No PCs yet
          </p>
        ) : (
          // Scroll the PC list inside the card so groups with many PCs
          // don't dominate the dashboard layout.
          <div onClick={stop} className="scroll-stable flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
            {group.pcs.map((pc) => (
              <PCCard key={pc.id} pc={pc} onDelete={deletePC} />
            ))}
          </div>
        )}

        <Button
          variant="outline"
          onClick={(e) => { stop(e); setAdding(true) }}
          className="mt-1 w-full border-dashed"
          size="sm"
        >
          <Plus size={15} /> Add PC
        </Button>
      </div>

      {adding && (
        <Modal
          title="Add PC"
          subtitle={`New machine in "${group.name}"`}
          onClose={() => setAdding(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
              <Button
                onClick={addPC}
                loading={busy}
                disabled={!form.name.trim()}
              >
                Add PC
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <Field label="Name *">
              <Input
                autoFocus
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="PC-1"
              />
            </Field>
            <Field label="IP address">
              <Input
                value={form.ip_address}
                onChange={(e) =>
                  setForm({ ...form, ip_address: e.target.value })
                }
                placeholder="192.168.1.2"
              />
            </Field>
            <Field label="Description">
              <Input
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Main office computer"
              />
            </Field>
          </div>
        </Modal>
      )}

      {pending && (
        <ConfirmDeleteModal
          kind={pending.kind}
          name={pending.name}
          warning={pending.warning}
          onClose={() => setPending(null)}
          onConfirm={pending.onConfirm}
        />
      )}
    </Card>
    </motion.div>
  )
}
