import { useRef, useState } from 'react'
import { UploadCloud, FileArchive, Folder, FileText } from './icons.jsx'
import { Spinner } from './ui.jsx'
import { api } from '../api.js'

// Recursively read a dropped directory entry into a flat File[] list.
// We stamp each File with a non-standard `_relpath` so the API client can
// forward the original folder path to the backend (regular drag-drop
// File objects don't carry webkitRelativePath).
function readEntry(entry, out) {
  return new Promise((resolve) => {
    if (entry.isFile) {
      entry.file(
        (f) => {
          // entry.fullPath looks like "/folder/sub/file.pdf"
          f._relpath = (entry.fullPath || `/${f.name}`).replace(/^\/+/, '')
          out.push(f)
          resolve()
        },
        () => resolve(),
      )
    } else if (entry.isDirectory) {
      const reader = entry.createReader()
      const readBatch = () => {
        reader.readEntries(async (batch) => {
          if (!batch.length) return resolve()
          for (const e of batch) await readEntry(e, out)
          readBatch()
        }, () => resolve())
      }
      readBatch()
    } else {
      resolve()
    }
  })
}

const SUPPORTED = new Set([
  'pdf', 'docx', 'doc', 'pptx', 'txt', 'md', 'log',
  'csv', 'tsv', 'xlsx', 'xls', 'html', 'htm', 'json', 'rtf', 'zip',
])
const extOf = (name) => name.slice(name.lastIndexOf('.') + 1).toLowerCase()

export default function FileUpload({ pcId, onUploaded }) {
  const fileRef = useRef(null)
  const folderRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  const upload = async (fileList) => {
    const all = Array.from(fileList)
    if (all.length === 0) return
    // Drop unsupported files (common when picking a whole folder).
    const files = all.filter((f) => SUPPORTED.has(extOf(f.name)))
    const unsupported = all.length - files.length
    if (files.length === 0) {
      setError('No supported files found in that selection.')
      setNotice(null)
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const res = await api.uploadFiles(pcId, files)
      const parts = []
      const added = res?.uploaded ?? files.length
      const dupes = res?.skipped ?? 0
      parts.push(`Added ${added} new file${added === 1 ? '' : 's'}`)
      if (dupes > 0) {
        parts.push(
          `skipped ${dupes} duplicate${dupes === 1 ? '' : 's'} already in this PC`,
        )
      }
      if (unsupported > 0) {
        parts.push(
          `skipped ${unsupported} unsupported file${unsupported === 1 ? '' : 's'}`,
        )
      }
      setNotice({
        kind: dupes > 0 || unsupported > 0 ? 'mixed' : 'success',
        message: parts.join(' · '),
        duplicates: res?.duplicates || [],
      })
      onUploaded()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const onDrop = async (e) => {
    e.preventDefault()
    setDragging(false)
    // Capture directory entries synchronously (dataTransfer empties after await).
    const items = e.dataTransfer.items
    const entries =
      items && items.length && items[0].webkitGetAsEntry
        ? Array.from(items).map((it) => it.webkitGetAsEntry())
        : null
    if (entries && entries.some(Boolean)) {
      const collected = []
      for (const entry of entries) if (entry) await readEntry(entry, collected)
      upload(collected)
    } else {
      upload(e.dataTransfer.files)
    }
  }

  const stop = (e) => e.stopPropagation()

  return (
    <div>
      <div
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
          dragging
            ? 'border-army-500 bg-army-50 dark:bg-army-500/10'
            : 'border-slate-300 bg-white hover:border-army-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-army-500/60 dark:hover:bg-slate-800/50'
        }`}
      >
        {busy ? (
          <div className="flex flex-col items-center gap-2 text-slate-600 dark:text-slate-300">
            <Spinner size={28} className="text-army-500" />
            <p className="font-medium">Uploading &amp; extracting text…</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-army-100 text-army-600 dark:bg-army-500/15 dark:text-army-300">
              <UploadCloud size={24} />
            </span>
            <p className="font-medium text-slate-700 dark:text-slate-200">
              Drag &amp; drop files, a folder, or a ZIP here
            </p>

            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  stop(e)
                  fileRef.current?.click()
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-army-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-army-500"
              >
                <FileText size={14} /> Choose files
              </button>
              <button
                type="button"
                onClick={(e) => {
                  stop(e)
                  folderRef.current?.click()
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-army-400 hover:text-army-600 dark:border-slate-700 dark:text-slate-200 dark:hover:border-army-500 dark:hover:text-army-300"
              >
                <Folder size={14} /> Choose folder
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
              {['PDF', 'DOCX', 'PPTX', 'TXT', 'CSV', 'XLSX', 'HTML', 'JSON'].map(
                (t) => (
                  <span
                    key={t}
                    className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                  >
                    {t}
                  </span>
                ),
              )}
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                <FileArchive size={10} /> ZIP
              </span>
            </div>
          </div>
        )}

        {/* Individual files */}
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          onClick={stop}
          onChange={(e) => upload(e.target.files)}
        />
        {/* Whole folder (recurses into subfolders) */}
        <input
          ref={folderRef}
          type="file"
          multiple
          hidden
          webkitdirectory=""
          directory=""
          onClick={stop}
          onChange={(e) => upload(e.target.files)}
        />
      </div>
      {error && <p className="mt-2 text-sm text-rose-500">{error}</p>}
      {notice && (
        <div
          className={`mt-2 rounded-lg border px-3 py-2 text-sm ${
            notice.kind === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <span>{notice.message}</span>
            <button
              onClick={() => setNotice(null)}
              className="shrink-0 rounded-md p-0.5 opacity-70 transition hover:opacity-100"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
          {notice.duplicates?.length > 0 && (
            <details className="mt-1.5 text-xs opacity-90">
              <summary className="cursor-pointer select-none">
                Show skipped files
              </summary>
              <ul className="mt-1 list-disc pl-5">
                {notice.duplicates.slice(0, 10).map((n) => (
                  <li key={n} className="truncate">{n}</li>
                ))}
                {notice.duplicates.length > 10 && (
                  <li className="italic opacity-70">
                    …and {notice.duplicates.length - 10} more
                  </li>
                )}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
