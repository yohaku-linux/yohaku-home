import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { routeAppViewToMainWindow } from '@/lib/workspace/ownership/route-app-view-to-main-window'
import { focusWindowByKey } from '@/lib/workspace/ownership/window-ownership-client'
import { isHomeShortcut } from '../../../../shared/window-ownership/home-shortcut'

export function useHomeShortcut(primary: boolean, enabled: boolean) {
  const [open, setOpen] = useState(enabled && primary)
  const source = useRef<string | null>(null)
  const hide = useCallback(() => {
    setOpen(false)
    const key = source.current
    source.current = null
    if (key) {
      void focusWindowByKey(key).catch(() => false)
    }
  }, [])
  const navigate = useCallback(() => {
    source.current = null
    setOpen(false)
  }, [])
  useLayoutEffect(() => {
    if (!enabled) {
      return
    }
    function reveal(event: Event) {
      source.current =
        event instanceof CustomEvent && typeof event.detail === 'string' ? event.detail : null
      setOpen(true)
    }
    if (primary) {
      window.addEventListener('yohaku-home', reveal)
    }
    function toggle(event: KeyboardEvent) {
      if (
        'yohakuDesktop' in window ||
        !isHomeShortcut({
          code: event.code,
          control: event.ctrlKey,
          meta: event.metaKey,
          alt: event.altKey,
          shift: event.shiftKey
        }) ||
        event.isComposing ||
        event.keyCode === 229
      ) {
        return
      }
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.repeat) {
        return
      }
      if (!primary) {
        routeAppViewToMainWindow({ view: 'yohaku-home' })
      } else if (open) {
        hide()
      } else {
        setOpen(true)
      }
    }
    window.addEventListener('keydown', toggle, true)
    return () => {
      window.removeEventListener('yohaku-home', reveal)
      window.removeEventListener('keydown', toggle, true)
    }
  }, [primary, enabled, open, hide])
  return { open, hide, navigate }
}
