import { useState } from 'react'
import { deleteTranscription, updateTranscription, type Transcription } from './api'

interface Props {
  item: Transcription
  onChanged: () => void
}

export default function HistoryItem({ item, onChanged }: Props) {
  const [draft, setDraft] = useState<{ title: string; content: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
      setDraft(null)
      onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  function remove() {
    if (window.confirm(`Delete "${item.title}"?`)) void run(() => deleteTranscription(item.id))
  }

  return (
    <li className="card">
      {draft ? (
        <>
          <input aria-label="Title" value={draft.title} maxLength={200} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <textarea aria-label="Transcript" rows={5} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} />
          <div className="row">
            <button onClick={() => void run(() => updateTranscription(item.id, draft))} disabled={busy || !draft.title.trim() || !draft.content.trim()}>
              Save changes
            </button>
            <button className="secondary" onClick={() => setDraft(null)} disabled={busy}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <h3>{item.title}</h3>
          <p className="muted small">
            {new Date(item.createdAt).toLocaleString()} · {item.durationSeconds}s
          </p>
          <p className="content">{item.content}</p>
          <div className="row">
            <button className="secondary" onClick={() => setDraft({ title: item.title, content: item.content })}>
              Edit
            </button>
            <button className="secondary" onClick={remove} disabled={busy}>
              Delete
            </button>
          </div>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </li>
  )
}
