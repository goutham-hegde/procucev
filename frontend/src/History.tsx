import { useEffect, useState } from 'react'
import { listTranscriptions, type Page, type Transcription } from './api'
import HistoryItem from './HistoryItem'

/** Saved transcripts with search and paging. Reloads whenever {@code version} changes. */
export default function History({ version, onChanged }: { version: number; onChanged: () => void }) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page<Transcription> | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    // wait for a pause in typing before searching
    const timer = setTimeout(async () => {
      try {
        const result = await listTranscriptions(query, page, controller.signal)
        // deleting the last item on a page leaves it empty, so step back
        if (result.items.length === 0 && page > 0) setPage(page - 1)
        else setData(result)
        setError('')
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load history')
      }
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, page, version])

  return (
    <section>
      <h2>History {data && <span className="muted">({data.totalItems})</span>}</h2>
      <input
        type="search"
        aria-label="Search transcripts"
        placeholder="Search transcripts"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setPage(0)
        }}
      />

      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">Loading…</p>}
      {data?.items.length === 0 && <p className="muted">{query ? 'No matches.' : 'Nothing saved yet.'}</p>}

      <ul>
        {data?.items.map((item) => (
          <HistoryItem key={item.id} item={item} onChanged={onChanged} />
        ))}
      </ul>

      {data && data.totalPages > 1 && (
        <div className="row">
          <button className="secondary" onClick={() => setPage(page - 1)} disabled={page === 0}>
            Previous
          </button>
          <span className="muted">
            Page {page + 1} of {data.totalPages}
          </span>
          <button className="secondary" onClick={() => setPage(page + 1)} disabled={page + 1 >= data.totalPages}>
            Next
          </button>
        </div>
      )}
    </section>
  )
}
