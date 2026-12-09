import Recorder from './Recorder'

export default function App() {
  return (
    <main>
      <h1>Speech to Text</h1>
      <p className="muted">
        Demo app: audio is processed by Google Gemini and saved transcripts are visible to every visitor. Do not record
        anything sensitive.
      </p>
      <Recorder onSaved={() => {}} />
    </main>
  )
}
