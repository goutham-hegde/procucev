import { useState } from 'react'
import type { Transcription } from './api'
import Detail from './Detail'
import { Icon } from './icons'
import Library from './Library'
import Recorder from './Recorder'
import { ToastProvider } from './toast'

type Tab = 'record' | 'library'

export default function App() {
  // bumped after every change, so the library reloads
  const [version, setVersion] = useState(0)
  const refresh = () => setVersion((current) => current + 1)

  const [selected, setSelected] = useState<Transcription | null>(null)
  const [highlightId, setHighlightId] = useState<number | null>(null)
  const [total, setTotal] = useState<number | null>(null)
  // on narrow screens only one pane shows at a time
  const [tab, setTab] = useState<Tab>('record')
  const [noticeHidden, setNoticeHidden] = useState(() => localStorage.getItem('notice-hidden') === '1')

  function open(item: Transcription) {
    setSelected(item)
    setTab('record')
  }

  return (
    <ToastProvider>
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden="true">
            <Icon name="mic" size={20} />
          </span>
          <h1>Speech to Text</h1>
        </div>
        <nav className="tabs" aria-label="Sections">
          <button className={tab === 'record' ? 'on' : ''} aria-pressed={tab === 'record'} onClick={() => setTab('record')}>
            <Icon name="mic" size={18} />
            Record
          </button>
          <button className={tab === 'library' ? 'on' : ''} aria-pressed={tab === 'library'} onClick={() => setTab('library')}>
            <Icon name="list" size={18} />
            Recordings{total !== null && <span className="count">{total}</span>}
          </button>
        </nav>
      </header>

      <main className="workspace" data-tab={tab}>
        <div className="main-pane">
          {!noticeHidden && (
            <div className="privacy">
              <Icon name="info" size={18} />
              <p>
                Demo app: audio is processed by Google Gemini and saved recordings are visible to every visitor. Do not record
                anything sensitive.
              </p>
              <button
                className="icon-button"
                aria-label="Hide this notice"
                onClick={() => {
                  localStorage.setItem('notice-hidden', '1')
                  setNoticeHidden(true)
                }}
              >
                <Icon name="x" size={16} />
              </button>
            </div>
          )}
          {selected ? (
            <Detail
              item={selected}
              onBack={() => setSelected(null)}
              justSaved={selected.id === highlightId}
              onUpdated={(item) => {
                setSelected(item)
                refresh()
              }}
              onDeleted={() => {
                setSelected(null)
                refresh()
              }}
            />
          ) : (
            <Recorder
              onSaved={(saved) => {
                setHighlightId(saved.id)
                refresh()
                open(saved)
              }}
            />
          )}
        </div>
        <Library
          version={version}
          selectedId={selected?.id ?? null}
          highlightId={highlightId}
          onSelect={open}
          onTotal={setTotal}
        />
      </main>
    </ToastProvider>
  )
}
