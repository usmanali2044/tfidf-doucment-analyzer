import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Plus, Tag, ShieldAlert } from './icons.jsx'
import Modal from './Modal.jsx'
import { Button, Input } from './ui.jsx'

const PRESETS = [
  'confidential',
  'top secret',
  'artificial intelligence',
  'internal use only',
  'restricted',
]

export default function KeywordModal({ onClose, onStart, selectedDocumentCount }) {
  const [keywords, setKeywords] = useState(['confidential'])
  const [draft, setDraft] = useState('')

  const add = (value) => {
    const v = value.trim()
    if (!v) return
    if (keywords.some((k) => k.toLowerCase() === v.toLowerCase())) return
    setKeywords([...keywords, v])
    setDraft('')
  }

  const remove = (kw) => setKeywords(keywords.filter((k) => k !== kw))

  return (
    <Modal
      title="Keywords & Tags to Scan"
      subtitle="Pick preset tags or add your own. The scan counts every match."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="success"
            onClick={() => onStart(keywords)}
            disabled={keywords.length === 0}
          >
            <ShieldAlert size={16} /> Start Scan
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Quick tags
          </p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => {
              const active = keywords.some((k) => k.toLowerCase() === p)
              return (
                <button
                  key={p}
                  onClick={() => add(p)}
                  disabled={active}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-army-400 hover:text-army-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:border-army-500 dark:hover:text-army-300"
                >
                  <Tag size={11} /> {p}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add(draft)}
            placeholder="Add a custom keyword…"
          />
          <Button variant="secondary" size="icon" onClick={() => add(draft)}>
            <Plus size={16} />
          </Button>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Selected ({keywords.length})
            {selectedDocumentCount !== undefined && (
              <span className="ml-2 text-slate-400 dark:text-slate-500">
                Scanning {selectedDocumentCount} document{selectedDocumentCount === 1 ? '' : 's'}
              </span>
            )}
          </p>
          <div className="flex min-h-[36px] flex-wrap gap-2">
            {keywords.length === 0 && (
              <p className="text-sm italic text-slate-400 dark:text-slate-500">
                No keywords added yet
              </p>
            )}
            <AnimatePresence mode="popLayout">
              {keywords.map((kw) => (
                <motion.span
                  key={kw}
                  layout
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-army-100 px-2.5 py-1 text-sm font-medium text-army-700 dark:bg-army-500/15 dark:text-army-200"
                >
                  {kw}
                  <button
                    onClick={() => remove(kw)}
                    className="rounded-full transition hover:text-army-900 dark:hover:text-white"
                  >
                    <X size={13} />
                  </button>
                </motion.span>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </Modal>
  )
}
