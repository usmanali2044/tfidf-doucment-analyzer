import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ChevronRight,
  MonitorArt,
  FileText,
  Trash2,
  ScanSearch,
  AlertTriangle,
  Network,
  ScanBrand,
  Folder,
  History as HistoryIcon,
} from '../components/icons.jsx'
import FileUpload from '../components/FileUpload.jsx'
import KeywordModal from '../components/KeywordModal.jsx'
import HistoryList from '../components/HistoryList.jsx'
import BackButton from '../components/BackButton.jsx'
import FileTree from '../components/FileTree.jsx'
import { Button, Card, Badge, Spinner } from '../components/ui.jsx'
import { api } from '../api.js'

const KB = 1024

function fmtSize(bytes) {
  if (!bytes) return '0 KB'
  if (bytes < KB * KB) return `${(bytes / KB).toFixed(0)} KB`
  return `${(bytes / KB / KB).toFixed(1)} MB`
}

export default function PCDetail() {
  const { pcId } = useParams()
  const navigate = useNavigate()
  const [pc, setPc] = useState(null)
  const [docs, setDocs] = useState([])
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showKeywords, setShowKeywords] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('library') // 'library' | 'scans'
  const [selected, setSelected] = useState(() => new Set()) // doc ids picked for the next scan

  const load = async () => {
    setLoading(true)
    try {
      const [pcData, docList, sessionList] = await Promise.all([
        api.getPC(pcId),
        api.listDocuments(pcId),
        api.listSessions(pcId),
      ])
      setPc(pcData)
      setDocs(docList)
      setSessions(sessionList)
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const loadDocuments = async () => {
    try {
      const docList = await api.listDocuments(pcId)
      setDocs(docList)
      setError(null)
    } catch (e) {
      setError(e.message)
    }
  }

  const loadSessions = async () => {
    try {
      const sessionList = await api.listSessions(pcId)
      setSessions(sessionList)
      setError(null)
    } catch (e) {
      setError(e.message)
    }
  }

  const deleteSession = async (s) => {
    if (!confirm('Delete this scan from history?')) return
    await api.deleteSession(s.id)
    await loadSessions()
  }

  useEffect(() => {
    load()
  }, [pcId])

  const deleteDoc = async (doc) => {
    if (!confirm(`Delete ${doc.filename}?`)) return
    await api.deleteDocument(doc.id)
    await loadDocuments()
    await loadSessions()
  }

  const clearAllDocs = async () => {
    if (
      !confirm(
        `Remove all ${docs.length} file${docs.length === 1 ? '' : 's'} from ${
          pc?.name || 'this PC'
        }? This cannot be undone.`,
      )
    )
      return
    await api.deleteAllDocuments(pcId)
    await loadDocuments()
    await loadSessions()
  }

  const startScan = async (keywords) => {
    setStarting(true)
    try {
      // If the user picked specific files, scan only those.
      // Empty selection = scan everything in the library.
      const documentIds = selected.size > 0 ? Array.from(selected) : undefined
      const session = await api.startScan(pcId, keywords, documentIds)
      navigate(`/pc/${pcId}/results/${session.id}`)
    } catch (e) {
      setError(e.message)
      setStarting(false)
      setShowKeywords(false)
    }
  }

  const toggleSelect = (id) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const allSelected = docs.length > 0 && selected.size === docs.length
  const toggleSelectAll = () =>
    setSelected(allSelected ? new Set() : new Set(docs.map((d) => d.id)))
  const clearSelection = () => setSelected(new Set())

  const deleteSelectedDocs = async () => {
    const ids = Array.from(selected)
    if (ids.length === 0) return
    if (
      !confirm(
        `Delete ${ids.length} selected file${ids.length === 1 ? '' : 's'}? This cannot be undone.`,
      )
    )
      return
    await api.deleteDocumentsBulk(pcId, ids)
    clearSelection()
    await loadDocuments()
    await loadSessions()
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
        <Spinner /> Loading…
      </div>
    )
  }

  if (!pc) {
    return <p className="text-rose-500">{error || 'PC not found'}</p>
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Back + breadcrumb */}
      <div className="flex flex-wrap items-center gap-3">
        <BackButton to="/" label="Dashboard" />
        <nav className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
          <Link to="/" className="transition hover:text-slate-900 dark:hover:text-slate-100">
            Dashboard
          </Link>
          <ChevronRight size={14} />
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {pc.name}
          </span>
        </nav>
      </div>

      {/* PC header */}
      <Card className="p-5">
        <div className="flex items-center gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <MonitorArt size={32} />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight">{pc.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Network size={13} /> {pc.ip_address || 'No IP set'}
              </span>
              {pc.description && (
                <>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span>{pc.description}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="inline-flex self-start rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
        {[
          { id: 'library', label: 'Library', icon: Folder, count: docs.length },
          { id: 'scans', label: 'Scans', icon: HistoryIcon, count: sessions.length },
        ].map((t) => {
          const active = tab === t.id
          const Icon = t.icon
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                active
                  ? 'bg-army-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Icon size={15} /> {t.label}
              <span
                className={`rounded px-1.5 text-[11px] tabular-nums ${
                  active
                    ? 'bg-white/20'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {t.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Library tab */}
      {tab === 'library' && (
        <>
          <FileUpload pcId={pcId} onUploaded={loadDocuments} />

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h3 className="flex items-center gap-2 font-semibold">
                <FileText size={18} className="text-army-500" />
                Library
                <Badge tone="slate">{docs.length}</Badge>
                {selected.size > 0 && (
                  <Badge tone="army">{selected.size} selected</Badge>
                )}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {selected.size > 0 && (
                  <Button variant="ghost" size="sm" onClick={clearSelection}>
                    Clear selection
                  </Button>
                )}
                {selected.size > 0 && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={deleteSelectedDocs}
                  >
                    <Trash2 size={15} /> Delete {selected.size} selected
                  </Button>
                )}
                {docs.length > 0 && (
                  <Button variant="outline" size="sm" onClick={clearAllDocs}>
                    <Trash2 size={15} /> Clear all
                  </Button>
                )}
                <Button
                  variant="success"
                  onClick={() => setShowKeywords(true)}
                  disabled={docs.length === 0}
                  loading={starting}
                >
                  {!starting && <ScanSearch size={16} />}{' '}
                  {selected.size > 0
                    ? `Scan ${selected.size} selected`
                    : 'Scan all files'}
                </Button>
              </div>
            </div>

            {docs.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-400 dark:text-slate-500">
                No files in the library yet. Upload documents, a folder, or a
                ZIP above to get started.
              </p>
            ) : (
              <>
                <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 cursor-pointer accent-army-600"
                    aria-label="Select all"
                  />
                  <span>Select all</span>
                </div>
                {/* Folder-tree library — click a folder row to expand, the
                    checkbox to (de)select every file inside it. */}
                <div className="scroll-stable max-h-[640px] overflow-y-auto">
                  <FileTree
                    docs={docs}
                    selected={selected}
                    setSelected={setSelected}
                    onDelete={deleteDoc}
                  />
                </div>
              </>
            )}
          </Card>
        </>
      )}

      {/* Scans tab */}
      {tab === 'scans' && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h3 className="flex items-center gap-2 font-semibold">
              <ScanBrand size={18} className="text-army-500" />
              Scan History
              <Badge tone="slate">{sessions.length}</Badge>
            </h3>
          </div>
          <HistoryList items={sessions} onDelete={deleteSession} />
        </Card>
      )}

      {showKeywords && (
        <KeywordModal
          onClose={() => setShowKeywords(false)}
          onStart={startScan}
        />
      )}
    </div>
  )
}
