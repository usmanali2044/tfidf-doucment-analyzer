import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import {
  Plus,
  Trash2,
  FolderBrand,
  Monitor,
  X,
  FileText,
} from './icons.jsx'
import PCCard from './PCCard.jsx'
import Modal from './Modal.jsx'
import ConfirmDeleteModal from './ConfirmDeleteModal.jsx'
import { Button, Card, Input, Field, Badge } from './ui.jsx'
import { api } from '../api.js'

// The centered, enlarged version of a GroupCard.
// Shares `layoutId` with the grid card so Framer Motion animates the morph
// between the two positions seamlessly.
export default function FocusedGroupCard({ group, onClose, onChange }) {
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ name: '', ip_address: '', description: '' })
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState(null)

  // Close on Escape.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const totalDocs = group.pcs.reduce(
    (n, p) => n + (p.document_count || 0),
    0,
  )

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
        onClose()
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

  return createPortal(
    <motion.div
      // Backdrop — fades while the card morphs.
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      className="fixed inset-0 z-40 grid place-items-center bg-slate-900/45 p-4 dark:bg-black/65"
    >
      {/* The morphing card. layoutId must match the grid card.
          Spring tuned to match GroupCard so the morph is one fluid motion
          with a small overshoot at the end — the "pop". */}
      <motion.div
        layoutId={`group-card-${group.id}`}
        onClick={(e) => e.stopPropagation()}
        transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.6 }}
        className="relative w-full max-w-2xl"
      >
        <Card className="overflow-hidden">
          {/* Header */}
          <div className="flex items-start gap-4 border-b border-slate-100 px-6 py-5 dark:border-slate-800">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <FolderBrand size={28} />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-xl font-semibold tracking-tight">
                {group.name}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Monitor size={12} /> {group.pcs.length} PC
                  {group.pcs.length === 1 ? '' : 's'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <FileText size={12} /> {totalDocs} document
                  {totalDocs === 1 ? '' : 's'}
                </span>
              </div>
            </div>
            <button
              onClick={deleteGroup}
              title="Delete group"
              className="rounded-md p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
            >
              <Trash2 size={16} />
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="rounded-md p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X size={18} />
            </button>
          </div>

          {/* PCs cascade in after the morph finishes for a polished reveal */}
          <div className="px-6 py-5">
            {group.pcs.length === 0 ? (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.18, duration: 0.2 }}
                className="py-4 text-center text-sm text-slate-400 dark:text-slate-500"
              >
                No PCs in this group yet.
              </motion.p>
            ) : (
              <div className="scroll-stable max-h-[60vh] overflow-y-auto pr-1">
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={{
                    hidden: {},
                    show: {
                      transition: {
                        staggerChildren: 0.045,
                        delayChildren: 0.15,
                      },
                    },
                  }}
                  className="grid gap-2 sm:grid-cols-2"
                >
                  {group.pcs.map((pc) => (
                    <motion.div
                      key={pc.id}
                      variants={{
                        hidden: { opacity: 0, y: 10, scale: 0.96 },
                        show: {
                          opacity: 1,
                          y: 0,
                          scale: 1,
                          transition: {
                            type: 'spring',
                            stiffness: 500,
                            damping: 32,
                            mass: 0.6,
                          },
                        },
                      }}
                    >
                      <PCCard pc={pc} onDelete={deletePC} />
                    </motion.div>
                  ))}
                </motion.div>
              </div>
            )}

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.18 + group.pcs.length * 0.045,
                duration: 0.22,
              }}
            >
              <Button
                variant="outline"
                onClick={() => setAdding(true)}
                className="mt-4 w-full border-dashed"
              >
                <Plus size={15} /> Add PC
              </Button>
            </motion.div>
          </div>
        </Card>
      </motion.div>

      {/* Modals rendered above */}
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
              <Button onClick={addPC} loading={busy} disabled={!form.name.trim()}>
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
    </motion.div>,
    document.body,
  )
}
