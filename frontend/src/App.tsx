import { useState } from 'react'
import History from './History'
import Recorder from './Recorder'

export default function App() {
  // bumped after every change, so the history reloads
  const [version, setVersion] = useState(0)
  const refresh = () => setVersion((current) => current + 1)

  return (
    <main>
      <h1>Speech to Text</h1>
      <p className="muted">
        Demo app: audio is processed by Google Gemini and saved transcripts are visible to every visitor. Do not record
        anything sensitive.
      </p>
      <Recorder onSaved={refresh} />
      <History version={version} onChanged={refresh} />
    </main>
  )
}
