import { useEffect, useState } from 'react'
import { deleteTranscription, updateTranscription, type Transcription } from './api'
import { downloadText, fullDate, spoken, wordCount } from './format'
import { Icon } from './icons'
import { CopyButton, ScriptChip } from './parts'
import { useToast } from './toast'

interface Props {
  item: Transcription
  onBack: () => void
  /** true right after this recording was saved, to point at what to do next */
  justSaved?: boolean
  onUpdated: (item: Transcription) => void
  onDeleted: () => void
}

/** One saved recording: read it, copy it, download it, fix it or delete it. */
export default function Detail({ item, onBack, justSaved, onUpdated, onDeleted }: Props) {
  const [draft, setDraft] = useState<{ title: string; content: string } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toast = useToast()

  // opening another recording starts clean
  useEffect(() => {
    setDraft(null)
    setConfirming(false)
    setError('')
  }, [item.id])

  useEffect(() => {
    if (!confirming) return
    const timer = setTimeout(() => setConfirming(false), 5000)
    return () => clearTimeout(timer)
  }, [confirming])

  async function saveEdit() {
    if (!draft) return
    setBusy(true)
    setError('')
    try {
      const updated = await updateTranscription(item.id, draft)
      setDraft(null)
      onUpdated(updated)
      toast('Changes saved')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your changes. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await deleteTranscription(item.id)
      toast('Recording deleted')
      onDeleted()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete. Try again.')
      setConfirming(false)
      setBusy(false)
    }
  }

  return (
    <article className="detail" aria-label={item.title}>
      <button className={`btn primary new${justSaved ? ' nudge' : ''}`} onClick={onBack}>
        <Icon name="plus" size={18} />
        New recording
      </button>

      {draft ? (
        <div className="review">
          <h2>Edit recording</h2>
          <label className="field">
            <span>Title</span>
            <input value={draft.title} maxLength={200} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label className="field">
            <span>Transcript</span>
            <textarea
              rows={12}
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') void saveEdit()
              }}
            />
          </label>
          {error && (
            <p className="notice error" role="alert">
              <Icon name="alert" size={18} />
              {error}
            </p>
          )}
          <div className="actions">
            <button
              className="btn primary"
              onClick={() => void saveEdit()}
              disabled={busy || !draft.title.trim() || !draft.content.trim()}
            >
              <Icon name={busy ? 'spinner' : 'check'} size={18} />
              Save changes
            </button>
            <button className="btn quiet" onClick={() => setDraft(null)} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <header className="detail-head">
            <h2>{item.title}</h2>
            <div className="meta">
              <span>{fullDate(item.createdAt)}</span>
              <span className="meta-item">
                <Icon name="clock" size={16} />
                {spoken(item.durationSeconds)}
              </span>
              <span>{wordCount(item.content)} words</span>
              <ScriptChip text={item.content} />
            </div>
          </header>

          <div className="sheet reading">
            <p className="transcript">{item.content}</p>
          </div>

          {error && (
            <p className="notice error" role="alert">
              <Icon name="alert" size={18} />
              {error}
            </p>
          )}

          {confirming ? (
            <div className="actions confirm" role="alertdialog" aria-label="Confirm delete">
              <span>Delete this recording for good?</span>
              <button className="btn danger" onClick={() => void remove()} disabled={busy}>
                <Icon name={busy ? 'spinner' : 'trash'} size={18} />
                Yes, delete
              </button>
              <button className="btn quiet" onClick={() => setConfirming(false)} disabled={busy}>
                Keep it
              </button>
            </div>
          ) : (
            <div className="actions">
              <CopyButton text={item.content} label="Copy text" />
              <button className="btn quiet" onClick={() => downloadText(item.title, item.content)}>
                <Icon name="download" size={18} />
                Download .txt
              </button>
              <button className="btn quiet" onClick={() => setDraft({ title: item.title, content: item.content })}>
                <Icon name="pencil" size={18} />
                Edit
              </button>
              <button className="btn quiet danger-text" onClick={() => setConfirming(true)}>
                <Icon name="trash" size={18} />
                Delete
              </button>
            </div>
          )}
        </>
      )}
    </article>
  )
}
