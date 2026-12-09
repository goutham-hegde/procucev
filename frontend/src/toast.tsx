import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './icons'

interface Toast {
  id: number
  message: string
  tone: 'ok' | 'error'
  action?: { label: string; run: () => void }
}

type Show = (message: string, options?: { tone?: Toast['tone']; action?: Toast['action'] }) => void

const ToastContext = createContext<Show>(() => {})

export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const next = useRef(0)

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current)
    setToast(null)
  }, [])

  const show = useCallback<Show>((message, options) => {
    window.clearTimeout(timer.current)
    const tone = options?.tone ?? 'ok'
    setToast({ id: ++next.current, message, tone, action: options?.action })
    // errors stay a little longer
    timer.current = window.setTimeout(() => setToast(null), tone === 'error' ? 7000 : 4000)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className={`toast ${toast.tone}`} key={toast.id}>
            <Icon name={toast.tone === 'error' ? 'alert' : 'check'} size={18} />
            <span>{toast.message}</span>
            {toast.action && (
              <button
                className="toast-action"
                onClick={() => {
                  toast.action?.run()
                  dismiss()
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button className="icon-button" aria-label="Dismiss" onClick={dismiss}>
              <Icon name="x" size={16} />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
