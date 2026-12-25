import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
export function useHomeLayer({
  open,
  dialog,
  close,
  input,
  panel,
  setLeft,
  setRight
}: {
  open: boolean
  dialog: HTMLDialogElement
  close: () => void
  input: RefObject<HTMLTextAreaElement | null>
  panel: RefObject<HTMLDivElement | null>
  setLeft: (value: boolean) => void
  setRight: (value: boolean) => void
}) {
  const composing = useRef(false)
  useLayoutEffect(() => {
    if (!open) {
      return
    }
    dialog.setAttribute('class', 'yh-layer')
    dialog.setAttribute('aria-label', 'Yohaku Home')
    document.body.append(dialog)
    const cancel = (e: Event) => {
      e.preventDefault()
      if (!dialog.querySelector('[data-slot="dialog-content"]') && !composing.current) {
        close()
      }
    }
    dialog.addEventListener('cancel', cancel)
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
      dialog.removeEventListener('cancel', cancel)
      dialog.close()
      dialog.remove()
      composing.current = false
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [open, dialog, close, input, panel, setLeft, setRight])
  return {
    isComposing: () => composing.current,
    setComposing: (value: boolean) => {
      composing.current = value
    }
  }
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
