// Thin fetch wrapper around the FastAPI backend.
const BASE = '/api'

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options)
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = await res.json()
      detail = body.detail || detail
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  if (res.status === 204) return null
  return res.json()
}

const json = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const api = {
  // Groups
  listGroups: () => req('/groups'),
  createGroup: (name) => req('/groups', json({ name })),
  deleteGroup: (id) => req(`/groups/${id}`, { method: 'DELETE' }),

  // PCs
  createPC: (groupId, data) => req(`/groups/${groupId}/pcs`, json(data)),
  getPC: (id) => req(`/pcs/${id}`),
  deletePC: (id) => req(`/pcs/${id}`, { method: 'DELETE' }),

  // Documents
  listDocuments: (pcId) => req(`/pcs/${pcId}/documents`),
  deleteDocument: (id) => req(`/documents/${id}`, { method: 'DELETE' }),
  deleteAllDocuments: (pcId) =>
    req(`/pcs/${pcId}/documents`, { method: 'DELETE' }),
  deleteDocumentsBulk: (pcId, documentIds) =>
    req(`/pcs/${pcId}/documents/delete`, json({ document_ids: documentIds })),
  uploadFiles: (pcId, files) => {
    const form = new FormData()
    // Use webkitRelativePath when present (folder uploads) so the backend
    // gets the full path, not just the basename — preserves folder
    // structure for the library tree view.
    for (const f of files) {
      const name = f.webkitRelativePath || f._relpath || f.name
      form.append('files', f, name)
    }
    return req(`/pcs/${pcId}/upload`, { method: 'POST', body: form })
  },

  // Scan
  startScan: (pcId, keywords, documentIds) =>
    req(`/pcs/${pcId}/scan`, json({ keywords, document_ids: documentIds })),
  getSession: (id) => req(`/sessions/${id}`),
  getResults: (id) => req(`/sessions/${id}/results`),

  // History
  listSessions: (pcId) => req(`/pcs/${pcId}/sessions`),
  globalHistory: (params = {}) => {
    const qs = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v)
    }
    const s = qs.toString()
    return req(`/history${s ? `?${s}` : ''}`)
  },
  deleteSession: (id) => req(`/sessions/${id}`, { method: 'DELETE' }),

  // Insights — cross-PC leaderboard ("which PC is most important")
  pcLeaderboard: (groupId) =>
    req(`/insights/pcs${groupId ? `?group_id=${groupId}` : ''}`),
}
