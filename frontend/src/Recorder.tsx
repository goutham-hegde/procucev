import { useState } from 'react'
import { createTranscription } from './api'
import { useRecorder } from './useRecorder'

export default function Recorder({ onSaved }: { onSaved: () => void }) {
  const { state, text, setText, interim, error, seconds, start, stop, reset } = useRecorder()
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const idle = state === 'idle'
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  async function save() {
    setSaving(true)
    setNotice('')
    try {
      await createTranscription({ title, content: text, durationSeconds: seconds })
      setTitle('')
      reset()
      setNotice('Saved')
      onSaved()
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="card">
      <div className="row">
        {state === 'recording' ? (
          <button className="danger" onClick={stop}>
            Stop
          </button>
        ) : (
          <button
            onClick={() => {
              setNotice('')
              void start()
            }}
            disabled={!idle}
          >
            Start recording
          </button>
        )}
        <span className="muted" role="status">
          {state === 'connecting' && 'Connecting…'}
          {state === 'recording' && `Listening ${clock}`}
          {state === 'stopping' && 'Finishing…'}
          {idle && notice}
        </span>
      </div>

      {error && <p className="error">{error}</p>}

      {idle && text ? (
        <>
          <input placeholder="Title (optional)" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
          <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="row">
            <button onClick={save} disabled={saving || !text.trim()}>
              Save
            </button>
            <button className="secondary" onClick={reset} disabled={saving}>
              Discard
            </button>
          </div>
        </>
      ) : (
        <p className="transcript" aria-live="polite">
          {text} <span className="muted">{interim}</span>
          {!text && !interim && <span className="muted">Speak in Hindi, English or a mix of both.</span>}
        </p>
      )}
    </section>
  )
}
