import { useMemo, useState } from 'react'
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  FileText,
  Trash2,
  AlertTriangle,
} from './icons.jsx'
import { Badge } from './ui.jsx'

const KB = 1024
function fmtSize(bytes) {
  if (!bytes) return '0 KB'
  if (bytes < KB * KB) return `${(bytes / KB).toFixed(0)} KB`
  return `${(bytes / KB / KB).toFixed(1)} MB`
}

// Build a hierarchical tree from a flat documents list, keyed off `relpath`.
// Falls back to the basename when relpath is missing (legacy rows).
function buildTree(docs) {
  const root = { type: 'folder', name: '', path: '', children: new Map() }
  for (const d of docs) {
    const raw = (d.relpath || d.filename || '').replace(/\\/g, '/').replace(/^\/+/, '')
    const parts = raw.split('/').filter(Boolean)
    let node = root
    let currPath = ''
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i]
      currPath = currPath ? `${currPath}/${seg}` : seg
      if (!node.children.has(seg)) {
        node.children.set(seg, {
          type: 'folder',
          name: seg,
          path: currPath,
          children: new Map(),
        })
      }
      node = node.children.get(seg)
    }
    const leafName = parts[parts.length - 1] || d.filename
    node.children.set(`__file_${d.id}`, {
      type: 'file',
      name: leafName,
      doc: d,
    })
  }
  // Sort children: folders first (alpha), then files (alpha).
  function sortNode(n) {
    if (n.type !== 'folder') return
    const arr = Array.from(n.children.values())
    arr.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
      return a.name.localeCompare(b.name)
    })
    n.sortedChildren = arr
    arr.forEach(sortNode)
  }
  sortNode(root)
  return root
}

// Collect every file id under a node.
function fileIdsUnder(node) {
  const ids = []
  function walk(n) {
    if (n.type === 'file') ids.push(n.doc.id)
    else if (n.sortedChildren) n.sortedChildren.forEach(walk)
  }
  walk(node)
  return ids
}

function FolderRow({
  node,
  depth,
  expanded,
  setExpanded,
  selected,
  setSelected,
}) {
  const isOpen = expanded.has(node.path)
  const fileIds = useMemo(() => fileIdsUnder(node), [node])
  const selectedCount = fileIds.filter((id) => selected.has(id)).length
  const allSelected = fileIds.length > 0 && selectedCount === fileIds.length
  const someSelected = selectedCount > 0 && !allSelected
  const fileCount = fileIds.length

  const toggleOpen = () =>
    setExpanded((prev) => {
      const n = new Set(prev)
      if (n.has(node.path)) n.delete(node.path)
      else n.add(node.path)
      return n
    })

  const toggleSelect = (e) => {
    e.stopPropagation()
    setSelected((prev) => {
      const next = new Set(prev)
      if (allSelected) fileIds.forEach((id) => next.delete(id))
      else fileIds.forEach((id) => next.add(id))
      return next
    })
  }

  return (
    <div
      onClick={toggleOpen}
      className="group flex cursor-pointer items-center gap-2 px-3 py-1.5 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
      style={{ paddingLeft: 12 + depth * 18 }}
    >
      <span className="flex h-5 w-5 items-center justify-center text-slate-400">
        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </span>
      <Checkbox
        checked={allSelected}
        indeterminate={someSelected}
        onClick={toggleSelect}
      />
      <span className="text-army-600 dark:text-army-300">
        {isOpen ? <FolderOpen size={15} /> : <Folder size={15} />}
      </span>
      <span className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
        {node.name || '/'}
      </span>
      <Badge tone="slate" className="ml-1">
        {fileCount}
      </Badge>
      {selectedCount > 0 && (
        <Badge tone="army" className="ml-1">
          {selectedCount}
        </Badge>
      )}
    </div>
  )
}

function FileRow({ node, depth, selected, setSelected, onDelete }) {
  const d = node.doc
  const isSelected = selected.has(d.id)
  const toggle = () =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(d.id)) next.delete(d.id)
      else next.add(d.id)
      return next
    })
  return (
    <div
      onClick={toggle}
      className={`group flex cursor-pointer items-center gap-2 px-3 py-1.5 transition ${
        isSelected
          ? 'bg-army-50/60 dark:bg-army-500/10'
          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
      }`}
      style={{ paddingLeft: 12 + depth * 18 + 22 }}
    >
      <Checkbox checked={isSelected} onClick={(e) => { e.stopPropagation(); toggle() }} />
      <span className="text-slate-400">
        <FileText size={14} />
      </span>
      <Badge tone="army" className="uppercase">
        {d.filetype || '?'}
      </Badge>
      <span className="min-w-0 flex-1 truncate text-sm text-slate-700 dark:text-slate-200">
        {d.filename}
      </span>
      {d.extract_error && (
        <span
          title={d.extract_error}
          className="inline-flex shrink-0 items-center gap-1 text-xs text-amber-600 dark:text-amber-400"
        >
          <AlertTriangle size={11} />
        </span>
      )}
      <span className="shrink-0 text-xs tabular-nums text-slate-400 dark:text-slate-500">
        {fmtSize(d.filesize)}
      </span>
      <button
        onClick={(e) => {
          e.stopPropagation()
          onDelete(d)
        }}
        className="text-slate-300 opacity-0 transition hover:text-rose-500 group-hover:opacity-100 dark:text-slate-600 dark:hover:text-rose-400"
        aria-label={`Delete ${d.filename}`}
      >
        <Trash2 size={14} />
      </button>
    </div>
  )
}

function Checkbox({ checked, indeterminate, onClick }) {
  return (
    <input
      type="checkbox"
      checked={!!checked}
      ref={(el) => {
        if (el) el.indeterminate = !!indeterminate && !checked
      }}
      onChange={() => {}}
      onClick={onClick}
      className="h-4 w-4 cursor-pointer accent-army-600"
    />
  )
}

function renderChildren(children, depth, props) {
  return children.map((c) =>
    c.type === 'folder' ? (
      <FolderTreeNode key={c.path} node={c} depth={depth} {...props} />
    ) : (
      <FileRow key={c.doc.id} node={c} depth={depth} {...props} />
    ),
  )
}

function FolderTreeNode({ node, depth, expanded, ...props }) {
  const isOpen = expanded.has(node.path)
  return (
    <>
      <FolderRow node={node} depth={depth} expanded={expanded} {...props} />
      {isOpen && node.sortedChildren && (
        <div>{renderChildren(node.sortedChildren, depth + 1, { expanded, ...props })}</div>
      )}
    </>
  )
}

export default function FileTree({ docs, selected, setSelected, onDelete }) {
  const tree = useMemo(() => buildTree(docs), [docs])
  // Expand all top-level folders by default for discoverability.
  const [expanded, setExpanded] = useState(() => {
    const s = new Set()
    if (tree.sortedChildren) {
      tree.sortedChildren.forEach((c) => {
        if (c.type === 'folder') s.add(c.path)
      })
    }
    return s
  })

  if (docs.length === 0) return null

  const children = tree.sortedChildren || []
  const props = { setExpanded, selected, setSelected, onDelete }

  return (
    <div className="py-1">
      {renderChildren(children, 0, { expanded, ...props })}
    </div>
  )
}
