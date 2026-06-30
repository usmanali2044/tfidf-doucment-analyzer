import { useState } from 'react'
import { AlertTriangle, Trash2 } from './icons.jsx'
import Modal from './Modal.jsx'
import { Button, Input } from './ui.jsx'

// A destructive-action modal that requires the user to type the exact name
// before the delete button enables — prevents accidental deletions.
export default function ConfirmDeleteModal({
  kind, // e.g. "group" or "PC"
  name, // the exact name the user must type
  warning, // extra warning line (e.g. "This also deletes its PCs.")
  onClose,
  onConfirm, // async () => {}
}) {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const matches = value.trim() === name

  const run = async () => {
    if (!matches || busy) return
    setBusy(true)
    try {
      await onConfirm()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={`Delete ${kind}`}
      subtitle="This action cannot be undone."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={run}
            loading={busy}
            disabled={!matches}
          >
            {!busy && <Trash2 size={16} />} Delete {kind}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <p>
            You are about to permanently delete the {kind}{' '}
            <strong className="font-semibold">{name}</strong>.
            {warning ? ` ${warning}` : ''}
          </p>
        </div>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-slate-600 dark:text-slate-400">
            Type{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {name}
            </span>{' '}
            to confirm
          </span>
          <Input
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
            placeholder={name}
          />
        </label>
      </div>
    </Modal>
  )
}
