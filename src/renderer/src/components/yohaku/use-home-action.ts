import { useEffect, useRef, type RefObject } from 'react'

export type HomeAction = 'permissions' | 'attach'

// Both controls need a real session. Hand off once its lazy native composer is ready.
export function useHomeAction(
  visible: boolean,
  session: string | null,
  panel: RefObject<HTMLElement | null>,
  fail: (message: string) => void,
  message: string
) {
  const pending = useRef<{ id: string; control: HomeAction } | null>(null)
  useEffect(() => {
    const request = pending.current
    const root = panel.current
    if (!visible || !session || !root || request?.id !== session) {
      pending.current = null
      return
    }
    const observer = new MutationObserver(activate)
    const timeout = window.setTimeout(() => {
      stop()
      fail(message)
    }, 10000)
    function stop() {
      observer.disconnect()
      window.clearTimeout(timeout)
      pending.current = null
    }
    function activate() {
      const button = root?.querySelector<HTMLButtonElement>(
        `[data-yh-chat] [data-composer-control="${request?.control}"] button:enabled`
      )
      if (!button) {
        return
      }
      stop()
      button.focus()
      if (request?.control === 'attach') {
        button.click()
      } else {
        button.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
        )
      }
    }
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled']
    })
    activate()
    return stop
  }, [visible, session, panel, fail, message])
  return pending
}
