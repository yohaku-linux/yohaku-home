import { navigateFromRail } from '../app-rail/app-rail-navigation'
import { activateRailDestination } from '../app-rail/app-rail-destinations'
import { appStoreActions } from '@/store/actions'
import { useHomeMessages } from './home-messages'
import {
  Folder,
  Layers,
  PanelsTopLeft,
  ArrowUpRight,
  ArrowLeft,
  LayoutGrid,
  Orbit,
  Settings,
  Plus,
  MessageSquare
} from 'lucide-react'
import { useBotActivity } from '../bots/use-bot-activity'
import { botActivityRowTitle } from '../bots/bot-activity-row-title'
import { Button } from '@/components/ui/button'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import type { useBotChatTree } from '../bots/use-bot-chat-tree'
import { BotAvatar } from '../bots/BotAvatar'
import { activateAndRevealWorkspace } from '@/lib/workspace/activation/worktree-activation'
import type { Bot } from '../../../../shared/bot-types'
import { getFolderWorkspaceWorktree } from '../../../../shared/folder-workspaces/folder-workspace-worktree'
import { getWorktreeHostIdentity } from '../../../../shared/worktree/host-qualified-identity'

export function HomeStatus({
  bot,
  bots,
  busy,
  back,
  create,
  dismiss,
  navigate,
  tree,
  openChat
}: {
  bot: Bot | null
  bots: readonly Bot[]
  busy: boolean
  back: React.RefObject<HTMLButtonElement | null>
  create: () => void
  dismiss: () => void
  navigate: () => void
  tree: ReturnType<typeof useBotChatTree>
  openChat: (id: string) => void
}) {
  const msg = useHomeMessages()
  const repos = useAppStoreKey('repos')
  const work = useBotActivity(bot)
  const worktrees = useAppStoreKey('worktreesByRepo')
  const folders = useAppStoreKey('folderWorkspaces')
  const spaces = [
    ...Object.values(worktrees).flat(),
    ...folders
      .filter((f) => !bots.some((b) => b.folderWorkspaceId === f.id))
      .map((f) => getFolderWorkspaceWorktree(f))
  ]
  function leaveHome(action: () => void) {
    // Let the underlying Settings page present its own discard confirmation.
    navigate()
    navigateFromRail(action)
  }
  const workspaceRows = spaces.map((w) => (
    <Button
      variant="ghost"
      key={getWorktreeHostIdentity(w)}
      onClick={() => {
        leaveHome(() => activateAndRevealWorkspace(w.id, { executionHostId: w.hostId }))
      }}
    >
      <Folder />
      <span>{w.displayName}</span>
      <ArrowUpRight />
    </Button>
  ))
  const activity = tree.chats
    .filter((c) => !c.run && !c.person && !c.homeOf)
    .filter((c) => c.live !== 'idle')
  return (
    <section data-yh-settings="" aria-label={msg.settings}>
      <div>
        <Button ref={back} variant="ghost" onClick={dismiss}>
          <ArrowLeft />
          {msg.returnChat}
        </Button>
        <h1>{msg.settings}</h1>
        <div data-yh-grid="">
          <div>
            <Button variant="ghost" onClick={create}>
              <Plus />
              {msg.addBot}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                leaveHome(() => {
                  appStoreActions.openSettingsTarget({ pane: 'bots', repoId: null })
                  appStoreActions.openSettingsPage()
                })
              }}
            >
              <Orbit />
              {msg.manage}
              <ArrowUpRight />
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                navigate()
                activateRailDestination('plugins')
              }}
            >
              <LayoutGrid />
              {msg.plugins}
              <ArrowUpRight />
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                navigate()
                appStoreActions.openSettingsPage()
              }}
            >
              <Settings />
              {msg.appSettings}
              <ArrowUpRight />
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                navigate()
                activateRailDestination('tasks')
              }}
            >
              <PanelsTopLeft />
              {msg.tasks}
              <ArrowUpRight />
            </Button>
            <hr />
            <h2>{msg.projects}</h2>
            {repos.map((r) => (
              <Button
                variant="ghost"
                key={r.id}
                onClick={() => {
                  leaveHome(() => {
                    appStoreActions.openSettingsTarget({ pane: 'repo', repoId: r.id })
                    appStoreActions.openSettingsPage()
                  })
                }}
              >
                <Folder />
                <span>{r.displayName}</span>
                <ArrowUpRight />
              </Button>
            ))}
            {!repos.length && <p>{msg.noProjects}</p>}
          </div>
          <div>
            <h2>{msg.status}</h2>
            {bot && (
              <strong>
                <BotAvatar bot={bot} className="size-16 overflow-hidden rounded-full" />
                {bot.name}
              </strong>
            )}
            {work.inProgress.map((row) => (
              <p key={row.key}>
                {botActivityRowTitle(row)} · {row.dot === 'blocked' ? msg.waiting : msg.working}
              </p>
            ))}
            {activity.map((c) => (
              <Button
                key={c.chatId}
                variant="ghost"
                disabled={busy}
                onClick={() => openChat(c.chatId)}
              >
                <MessageSquare />
                <span>{c.title}</span>
                {c.live === 'needs-you' ? msg.waiting : msg.replying}
              </Button>
            ))}
            {!activity.length && !work.inProgress.length && (
              <p>{!bot ? msg.selectBot : tree.state === 'ready' ? msg.noActive : msg.noStatus}</p>
            )}
            {work.completed.slice(0, 2).map((row) => (
              <p key={row.key}>
                {botActivityRowTitle(row)} ·{' '}
                {row.dot === 'done' ? msg.done : row.dot === 'failed' ? msg.failed : msg.ended}
              </p>
            ))}
            <hr />
            <h2>
              <Layers />
              {msg.workspaces}
            </h2>
            {workspaceRows.length ? workspaceRows : <p>{msg.noWorkspaces}</p>}
          </div>
        </div>
      </div>
    </section>
  )
}
