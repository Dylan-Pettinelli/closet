import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

interface ToastOptions {
  message: string
  action?: { label: string; onClick: () => void | Promise<void> }
  duration?: number
}

const Ctx = createContext<(t: ToastOptions) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastOptions & { key: number }) | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const show = useCallback((t: ToastOptions) => {
    window.clearTimeout(timer.current)
    setToast({ ...t, key: Date.now() })
    timer.current = window.setTimeout(() => setToast(null), t.duration ?? (t.action ? 6000 : 2600))
  }, [])

  return (
    <Ctx.Provider value={show}>
      {children}
      {toast && (
        <div className="toast" key={toast.key} role="status">
          <span className="grow">{toast.message}</span>
          {toast.action && (
            <button
              onClick={async () => {
                setToast(null)
                await toast.action!.onClick()
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
