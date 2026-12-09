import { useEffect, useRef, useState } from 'react'
import { scriptOf } from './format'
import { Icon } from './icons'
import { useToast } from './toast'

export function ScriptChip({ text }: { text: string }) {
  const script = scriptOf(text)
  if (!script) return null
  return <span className={`chip ${script === 'English' ? 'en' : 'hi'}`}>{script}</span>
}

/** Copies text and says so on the button itself, then goes back to normal. */
export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const toast = useToast()
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast('Could not copy. Select the text and copy it instead.', { tone: 'error' })
    }
  }

  return (
    <button className="btn quiet" onClick={() => void copy()} disabled={!text.trim()}>
      <Icon name={copied ? 'check' : 'copy'} size={18} />
      {copied ? 'Copied' : label}
    </button>
  )
}
