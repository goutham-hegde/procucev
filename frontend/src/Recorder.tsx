import { useCallback, useEffect, useRef, useState } from 'react'
import { createTranscription, type Transcription } from './api'
import { clock, wordCount } from './format'
import { Icon } from './icons'
import { CopyButton, ScriptChip } from './parts'
import { useToast } from './toast'
import { useRecorder } from './useRecorder'
import Waveform from './Waveform'

export default function Recorder({ onSaved }: { onSaved: (saved: Transcription) => void }) {
  const { state, text, setText, interim, error, seconds, analyser, start, stop, reset } = useRecorder()
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const toast = useToast()
  const stage = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)

  const idle = state === 'idle'
  const reviewing = idle && text.length > 0
  const busy = state === 'connecting' || state === 'stopping'

  const setLevel = useCallback((level: number) => stage.current?.style.setProperty('--level', level.toFixed(3)), [])

  // follow the newest words while recording
  useEffect(() => {
    if (state === 'recording' && sheet.current) sheet.current.scrollTop = sheet.current.scrollHeight
  }, [text, interim, state])

  // the discard confirmation is only live for a few seconds
  useEffect(() => {
    if (!confirmDiscard) return
    const timer = setTimeout(() => setConfirmDiscard(false), 3500)
    return () => clearTimeout(timer)
  }, [confirmDiscard])

  async function save() {
    if (saving || !text.trim()) return
    setSaving(true)
    setSaveError('')
    try {
      const saved = await createTranscription({ title, content: text, durationSeconds: seconds })
      setTitle('')
      reset()
      toast('Saved to your recordings')
      onSaved(saved)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not save. Try again.')
    } finally {
      setSaving(false)
    }
  }

  function discard() {
    if (!confirmDiscard) return setConfirmDiscard(true)
    setConfirmDiscard(false)
    setTitle('')
    setSaveError('')
    reset()
  }

  const status =
    state === 'connecting' ? 'Connecting…' : state === 'stopping' ? 'Finishing up…' : state === 'recording' ? 'Listening' : ''

  return (
    <section className="recorder" aria-label="Recorder">
      {!reviewing && (
        <div className={`stage ${state}`} ref={stage}>
          <Waveform analyser={analyser} onLevel={setLevel} />
          <div className="mic-wrap">
            {state === 'recording' ? (
              <button className="mic stop" onClick={stop} aria-label="Stop recording">
                <Icon name="stop" size={34} />
              </button>
            ) : (
              <button className="mic" onClick={() => void start()} disabled={busy} aria-label="Start recording">
                <Icon name={busy ? 'spinner' : 'mic'} size={34} />
              </button>
            )}
          </div>
          <p className="stage-line" role="status">
            {state === 'recording' && <span className="rec-dot" aria-hidden="true" />}
            {status ? <span>{status}</span> : <strong>Tap to start recording</strong>}
            {(state === 'recording' || state === 'stopping') && <span className="timer">{clock(seconds)}</span>}
          </p>
          {idle && <p className="hint">Speak in Hindi, English, or switch between them as you go.</p>}
        </div>
      )}

      {error && (
        <p className="notice error" role="alert">
          <Icon name="alert" size={18} />
          {error}
        </p>
      )}

      {reviewing ? (
        <div className="review">
          <div className="review-head">
            <h2>Review and save</h2>
            <div className="meta">
              <ScriptChip text={text} />
              <span>{wordCount(text)} words</span>
              <span>{clock(seconds)}</span>
            </div>
          </div>
          <label className="field">
            <span>Title</span>
            <input
              value={title}
              maxLength={200}
              placeholder="Optional. We'll use the first words if you leave it empty."
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Transcript</span>
            <textarea
              value={text}
              rows={9}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') void save()
              }}
            />
          </label>
          {saveError && (
            <p className="notice error" role="alert">
              <Icon name="alert" size={18} />
              {saveError}
            </p>
          )}
          <div className="actions">
            <button className="btn primary" onClick={() => void save()} disabled={saving || !text.trim()}>
              <Icon name={saving ? 'spinner' : 'check'} size={18} />
              {saving ? 'Saving…' : 'Save recording'}
            </button>
            <CopyButton text={text} />
            <button className={`btn ${confirmDiscard ? 'danger' : 'quiet'}`} onClick={discard} disabled={saving}>
              <Icon name="trash" size={18} />
              {confirmDiscard ? 'Click again to discard' : 'Discard'}
            </button>
          </div>
        </div>
      ) : (
        <div className="sheet-wrap">
          <div className="sheet-head">
            <h2>Transcript</h2>
            {(text || interim) && (
              <div className="meta">
                <ScriptChip text={`${text} ${interim}`} />
                <span>{wordCount(`${text} ${interim}`)} words</span>
              </div>
            )}
          </div>
          <div className="sheet" ref={sheet} aria-live="polite">
            {text || interim ? (
              <p className="transcript">
                {text} <span className="interim">{interim}</span>
              </p>
            ) : (
              <p className="placeholder">
                {state === 'recording'
                  ? 'Listening… your words will show up here as you speak.'
                  : 'Your transcript will appear here, word by word, while you talk. When you stop you can fix any mistakes before saving.'}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
