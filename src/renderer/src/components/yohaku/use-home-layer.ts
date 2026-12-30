import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
export function useHomeLayer({
  open,
  dialog,
  close,
  input,
  panel,
  setLeft
}: {
  open: boolean
  dialog: HTMLDialogElement
  close: () => void
  input: RefObject<HTMLTextAreaElement | null>
  panel: RefObject<HTMLDivElement | null>
  setLeft: (value: boolean) => void
}) {
  const composing = useRef<HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => {
    if (!open) {
      return
    }
    dialog.setAttribute('class', 'yh-layer')
    dialog.setAttribute('aria-label', 'Yohaku Home')
    document.body.append(dialog)
    const cancel = (e: Event) => {
      e.preventDefault()
      if (
        !dialog.querySelector('[data-slot="dialog-content"]') &&
        (!composing.current || composing.current !== input.current)
      ) {
        close()
      }
    }
    dialog.addEventListener('cancel', cancel)
    const previous = document.activeElement
    dialog.showModal()
    ;(input.current ?? panel.current)?.focus()
    const resize = () => {
      setLeft(innerWidth >= 900)
    }
    if (innerWidth < 900) {
      setLeft(false)
    }
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('resize', resize)
      dialog.removeEventListener('cancel', cancel)
      dialog.close()
      dialog.remove()
      composing.current = null
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [open, dialog, close, input, panel, setLeft])
  return {
    isComposing: () => composing.current !== null && composing.current === input.current,
    setComposing: (value: boolean) => {
      composing.current = value ? input.current : null
    }
  }
}

export function useHomeFocus(open: boolean, managing: boolean) {
  const previous = useRef<HTMLElement | null>(null)
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open && managing) {
      back.current?.focus()
    } else if (open && previous.current) {
      const target = previous.current
      previous.current = null
      if (target.isConnected) {
        target.focus()
      } else {
        ;(input.current ?? panel.current)?.focus()
      }
    }
  }, [open, managing])
  const input = useRef<HTMLTextAreaElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  function rememberFocus() {
    previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }
  return { rememberFocus, back, input, panel }
}
