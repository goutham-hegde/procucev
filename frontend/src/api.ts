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
