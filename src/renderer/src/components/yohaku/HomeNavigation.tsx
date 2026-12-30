import { navigateFromRail } from '../app-rail/app-rail-navigation'
import { appStoreActions } from '@/store/actions'
import { openBotItem } from '../bots/items/bot-item-open'
import { setBotSettingsPlace } from '../bots/settings-view/bot-settings-place'
import { openBotHome } from '@/lib/bot-catalog'
import { HomeBotRow } from './HomeBotRow'
import { activateRailDestination } from '../app-rail/app-rail-destinations'
import { lazy, Suspense, useState } from 'react'
import type { ThreadReadFilter } from '../../../../shared/agent-status/presentation/agents-view-thread-filters'
import { Bell, Zap, Plus, Settings, X, Layers } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Bot } from '../../../../shared/bot-types'
import { botKey } from './home-session'
import { useHomeMessages } from './home-messages'
import type { useBotChatTree } from '../bots/use-bot-chat-tree'
const Inbox = lazy(() => import('../activity/inbox/ActivityInbox'))
export function HomeNav({
  owner,
  unassigned,
  bots,
  busy,
  activity,
  item,
  navigate,
  create,
  choose,
  navigation,
  settings,
  close
}: {
  owner: string
  unassigned: boolean
  bots: readonly Bot[]
  busy: boolean
  activity: () => void
  item: (bot: Bot, uid: string) => void
  navigate: () => void
  create: () => void
  choose: (id: string) => void
  navigation: React.ReactNode
  settings: () => void
  close: () => void
}) {
  const msg = useHomeMessages()
  return (
    <nav>
      <Button variant="ghost" onClick={activity}>
        <Bell />
        {msg.activity}
      </Button>
      <Button
        variant="ghost"
        onClick={() => {
          navigate()
          activateRailDestination('automations')
        }}
      >
        <Zap />
        {msg.automation}
      </Button>
      <div>
        <h3>{msg.mine}</h3>
        <Button variant="ghost" aria-label={msg.addBot} onClick={create}>
          <Plus />
        </Button>
      </div>
      {unassigned && (
        <Button variant="ghost" onClick={() => choose('')}>
          {msg.unassigned}
        </Button>
      )}
      {bots.map((b) => (
        <HomeBotRow
          key={botKey(b)}
          bot={b}
          busy={busy}
          selected={botKey(b) === owner}
          choose={() => choose(botKey(b))}
          openItem={(uid) => item(b, uid)}
        />
      ))}
      <footer>
        {navigation}
        <Button variant="ghost" onClick={settings} aria-label={msg.settings}>
          <Settings />
          <span>{msg.settings}</span>
        </Button>
        <Button variant="ghost" aria-label={msg.back} title={msg.back} onClick={close}>
          <Layers />
        </Button>
      </footer>
    </nav>
  )
}
export function HomePanel({
  panelMode,
  dismiss,
  tree,
  chats,
  openChat,
  busy
}: {
  panelMode: 'history' | 'activity'
  dismiss: () => void
  tree: ReturnType<typeof useBotChatTree>
  chats: readonly { chatId: string; title: string }[]
  openChat: (id: string) => void
  busy: boolean
}) {
  const msg = useHomeMessages()
  const [filter, setFilter] = useState<ThreadReadFilter>('all')
  return (
    <aside data-yh-panel="">
      <div className="flex items-center justify-between px-3 py-2">
        <h2>{panelMode === 'activity' ? msg.activity : msg.recent}</h2>
        <Button variant="ghost" aria-label={msg.dismiss} onClick={() => dismiss()}>
          <X />
        </Button>
      </div>
      {panelMode === 'activity' ? (
        <Suspense fallback={msg.loading}>
          <Inbox readFilter={filter} setReadFilter={setFilter} />
        </Suspense>
      ) : (
        <>
          {chats.map((c) => (
            <Button
              variant="ghost"
              className="shrink-0 justify-start"
              key={c.chatId}
              disabled={busy}
              onClick={() => openChat(c.chatId)}
            >
              <span className="truncate">{c.title}</span>
            </Button>
          ))}
          {tree.state === 'failed' ? (
            <Button variant="outline" onClick={tree.retry}>
              {msg.retry}
            </Button>
          ) : (
            !chats.length && <p>{tree.state === 'loading' ? msg.loading : msg.noHistory}</p>
          )}
        </>
      )}
    </aside>
  )
}

export function showBot(
  navigate: () => void,
  target: Bot | null,
  settings: boolean,
  uid?: string,
  onItems?: (bot: Bot) => void
) {
  if (!target) {
    return
  }
  navigate()
  navigateFromRail(() => {
    if (!openBotHome(target)) {
      return
    }
    setBotSettingsPlace('panel', settings ? { botId: target.id, page: null } : null)
    if (uid) {
      openBotItem(target, uid)
    } else {
      appStoreActions.setRightSidebarTab('bot-activity')
      appStoreActions.setRightSidebarOpen(true)
      onItems?.(target)
    }
  })
}
