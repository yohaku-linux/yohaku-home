import { useLayoutEffect, useState } from 'react'
import type { Bot } from '../../../../shared/bot-types'
import { folderWorkspaceKey } from '../../../../shared/workspace/identity/workspace-scope'
import { appStoreActions } from '@/store/actions'
import { useAppStoreFieldsWhen, useAppStoreKey } from '@/store/use-app-store-keys'
import { selectAppRailWidth } from '../app-rail/app-rail-layout'
import {
  RIGHT_SIDEBAR_MIN_NON_SIDEBAR_AREA,
  RIGHT_SIDEBAR_MIN_WIDTH,
  selectRightSidebarActivityBarWidth
} from '../right-sidebar/layout/right-sidebar-width'

/** Only this visit from Home's All Items button borrows the workspace list as a drawer. */
export function useHomeItemsLayout(homeOpen: boolean) {
  const [target, setTarget] = useState<Bot | null>(null)
  const overlay = useAppStoreKey('sidebarOverlayOpen')
  const minimum = useAppStoreFieldsWhen(
    target !== null && !homeOpen,
    [
      'activeView',
      'activeWorktreeId',
      'activeWorkspaceExecutionHostId',
      'rightSidebarOpen',
      'rightSidebarTab',
      'sidebarWidth',
      'settings',
      'appRailPreview',
      'appRailIntroStage',
      'activityBarPosition'
    ],
    (s) =>
      target &&
      s.activeView === 'terminal' &&
      s.activeWorktreeId === folderWorkspaceKey(target.folderWorkspaceId) &&
      (s.activeWorkspaceExecutionHostId ?? 'local') === target.hostId &&
      s.rightSidebarOpen &&
      s.rightSidebarTab === 'bot-activity'
        ? s.sidebarWidth +
          selectAppRailWidth(s) +
          selectRightSidebarActivityBarWidth(s) +
          RIGHT_SIDEBAR_MIN_WIDTH +
          RIGHT_SIDEBAR_MIN_NON_SIDEBAR_AREA
        : null,
    null
  )
  useLayoutEffect(() => {
    if (minimum === null) {
      if (target) {
        setTarget(null)
      }
      return
    }
    const narrow = window.matchMedia(`(width < ${minimum}px)`)
    const sync = () => appStoreActions.setSidebarOverlayOpen(narrow.matches ? false : null)
    sync()
    narrow.addEventListener('change', sync)
    return () => {
      narrow.removeEventListener('change', sync)
      appStoreActions.setSidebarOverlayOpen(null)
    }
  }, [minimum, target])

  useLayoutEffect(() => {
    if (!overlay) {
      return
    }
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest('[data-app-left-column]')) {
        appStoreActions.setSidebarOverlayOpen(false)
      }
    }
    document.addEventListener('pointerdown', dismiss, true)
    return () => document.removeEventListener('pointerdown', dismiss, true)
  }, [overlay])
  return setTarget
}
