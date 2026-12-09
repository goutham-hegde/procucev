import { useEffect, useState } from 'react'
import { listTranscriptions, type Page, type Transcription } from './api'
import { clock, relativeTime, snippet } from './format'
import { Icon } from './icons'
import { ScriptChip } from './parts'

interface Props {
  version: number
  selectedId: number | null
  highlightId: number | null
  onSelect: (item: Transcription) => void
  onTotal: (total: number) => void
}

/** Past recordings: search, open, page through. Reloads whenever {@code version} changes. */
export default function Library({ version, selectedId, highlightId, onSelect, onTotal }: Props) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page<Transcription> | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    // wait for a pause in typing before searching
    const timer = setTimeout(
      async () => {
        try {
          const result = await listTranscriptions(query, page, controller.signal)
          // deleting the last item on a page leaves it empty, so step back
          if (result.items.length === 0 && page > 0) return setPage(page - 1)
          setData(result)
          if (!query) onTotal(result.totalItems)
          setError('')
          setLoading(false)
        } catch (cause) {
          if (controller.signal.aborted) return
          setError(cause instanceof Error ? cause.message : 'Could not load your recordings')
          setLoading(false)
        }
      },
      data ? 250 : 0,
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, page, version])

  const total = data?.totalItems ?? 0
  const from = data && total ? data.page * data.size + 1 : 0
  const to = data ? data.page * data.size + data.items.length : 0

  return (
    <aside className="library" aria-label="Recordings">
      <div className="library-head">
        <h2>
          Recordings {data && !query && <span className="count">{total}</span>}
        </h2>
        <div className="search">
          <Icon name="search" size={18} />
          <input
            type="search"
            aria-label="Search recordings"
            placeholder="Search by title or words"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(0)
            }}
          />
          {query && (
            <button
              className="icon-button"
              aria-label="Clear search"
              onClick={() => {
                setQuery('')
                setPage(0)
              }}
            >
              <Icon name="x" size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="library-body" aria-busy={loading}>
        {error && (
          <p className="notice error" role="alert">
            <Icon name="alert" size={18} />
            {error}
          </p>
        )}

        {!data && !error && (
          <ul className="rows" aria-label="Loading recordings">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="skeleton" aria-hidden="true">
                <span />
                <span />
                <span />
              </li>
            ))}
          </ul>
        )}

        {data && data.items.length === 0 && !loading && (
          <div className="empty">
            <Icon name={query ? 'search' : 'mic'} size={28} />
            {query ? (
              <>
                <strong>No recordings match “{query}”</strong>
                <span>Try a different word, or clear the search.</span>
              </>
            ) : (
              <>
                <strong>No recordings yet</strong>
                <span>Record something and save it. It will show up here, ready to search, copy or download.</span>
              </>
            )}
          </div>
        )}

        {data && data.items.length > 0 && (
          <ul className={`rows${loading ? ' stale' : ''}`}>
            {data.items.map((item) => (
              <li key={item.id}>
                <button
                  className={`row${item.id === selectedId ? ' selected' : ''}${item.id === highlightId ? ' fresh' : ''}`}
                  aria-current={item.id === selectedId ? 'true' : undefined}
                  onClick={() => onSelect(item)}
                >
                  <span className="row-title">{item.title}</span>
                  {snippet(item.title, item.content) && <span className="row-snippet">{snippet(item.title, item.content)}</span>}
                  <span className="row-meta">
                    <span title={new Date(item.createdAt).toLocaleString()}>{relativeTime(item.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{clock(item.durationSeconds)}</span>
                    <ScriptChip text={item.content} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {data && data.totalPages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button className="icon-button boxed" aria-label="Previous page" onClick={() => setPage(page - 1)} disabled={page === 0}>
            <Icon name="left" size={18} />
          </button>
          <span>
            {from}–{to} of {total}
          </span>
          <button
            className="icon-button boxed"
            aria-label="Next page"
            onClick={() => setPage(page + 1)}
            disabled={page + 1 >= data.totalPages}
          >
            <Icon name="right" size={18} />
          </button>
        </nav>
      )}
    </aside>
  )
}
