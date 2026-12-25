import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
export function useHomeLayer({
  open,
  dialog,
  close,
  input,
  panel,
  composing,
  setLeft,
  setRight
}: {
  open: boolean
  dialog: HTMLDialogElement
  close: () => void
  input: RefObject<HTMLTextAreaElement | null>
  panel: RefObject<HTMLDivElement | null>
  composing: RefObject<boolean>
  setLeft: (value: boolean) => void
  setRight: (value: boolean) => void
}) {
  useLayoutEffect(() => {
    if (!open) {
      return
    }
    dialog.className = 'yh-layer'
    dialog.setAttribute('aria-label', 'Yohaku Home')
    document.body.append(dialog)
    dialog.oncancel = (e) => {
      e.preventDefault()
      if (!dialog.querySelector('[data-slot="dialog-content"]') && !composing.current) {
        close()
      }
    }
    const previous = document.activeElement
    dialog.showModal()
    ;(input.current ?? panel.current)?.focus()
    const resize = () => {
      setLeft(innerWidth >= 900)
      setRight(innerWidth >= 1150)
    }
    if (innerWidth < 1150) {
      setRight(false)
    }
    if (innerWidth < 900) {
      setLeft(false)
    }
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('resize', resize)
      dialog.oncancel = null
      dialog.close()
      dialog.remove()
      composing.current = false
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [open, dialog, close, input, panel, composing, setLeft, setRight])
}

export function useWorkspaceHeading() {
  const heading = useRef<HTMLHeadingElement>(null)
  const [request, setRequest] = useState(0)
  useLayoutEffect(() => {
    if (request > 0 && heading.current) {
      heading.current.focus()
      heading.current.scrollIntoView({ block: 'nearest' })
    }
  }, [request])
  return { heading, reveal: () => setRequest((value) => value + 1) }
}
