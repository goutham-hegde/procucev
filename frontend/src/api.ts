export interface Transcription {
  id: number
  title: string
  content: string
  durationSeconds: number
  createdAt: string
  updatedAt: string
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
  })
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new Error(problem?.detail ?? `Request failed (${response.status})`)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export function createTranscription(body: { title: string; content: string; durationSeconds: number }) {
  return request<Transcription>('/api/transcriptions', { method: 'POST', body: JSON.stringify(body) })
}

export interface Page<T> {
  items: T[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

export function listTranscriptions(query: string, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ q: query, page: String(page), size: '10' })
  return request<Page<Transcription>>(`/api/transcriptions?${params}`, { signal })
}

export function updateTranscription(id: number, body: { title: string; content: string }) {
  return request<Transcription>(`/api/transcriptions/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
}

export function deleteTranscription(id: number) {
  return request<void>(`/api/transcriptions/${id}`, { method: 'DELETE' })
}
