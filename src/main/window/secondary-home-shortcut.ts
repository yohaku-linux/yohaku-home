import type { BrowserWindow, Input } from 'electron'
import { isHomeShortcut } from '../../shared/window-ownership/home-shortcut'
import { windowOfSender } from './app-window-registry'

export function routeSecondaryHomeShortcut(window: BrowserWindow, input: Input): boolean {
  if (input.type !== 'keyDown' || input.isComposing || !isHomeShortcut(input)) {
    return false
  }
  const sourceWindowKey = windowOfSender(window.webContents)?.windowKey
  if (!sourceWindowKey) {
    return false
  }
  if (!input.isAutoRepeat) {
    void import('../startup/main-window/main-window-actions').then(({ openAppViewInMainWindow }) =>
      openAppViewInMainWindow({ view: 'yohaku-home', sourceWindowKey })
    )
  }
  return true
}
