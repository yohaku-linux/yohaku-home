import { Folder, Layers, ArrowUpRight, X, MessageSquare } from 'lucide-react'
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
  toggleRight,
  navigate,
  matches,
  tree,
  workspaceHeading,
  openChat
}: {
  bot: Bot | null
  bots: readonly Bot[]
  busy: boolean
  toggleRight: () => void
  navigate: () => void
  matches: (name: string) => boolean
  tree: ReturnType<typeof useBotChatTree>
  workspaceHeading: React.RefObject<HTMLHeadingElement | null>
  openChat: (id: string) => void
}) {
  const work = useBotActivity(bot)
  const worktrees = useAppStoreKey('worktreesByRepo')
  const folders = useAppStoreKey('folderWorkspaces')
  const spaces = [
    ...Object.values(worktrees).flat(),
    ...folders
      .filter((f) => !bots.some((b) => b.folderWorkspaceId === f.id))
      .map((f) => getFolderWorkspaceWorktree(f))
  ]
  const workspaceRows = spaces
    .filter((w) => matches(w.displayName))
    .map((w) => (
      <Button
        variant="ghost"
        key={getWorktreeHostIdentity(w)}
        onClick={() => {
          navigate()
          activateAndRevealWorkspace(w.id, { executionHostId: w.hostId })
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
    <aside>
      <div>
        <strong>
          <svg viewBox="0 0 40 28" aria-hidden="true">
            <path fill="currentColor" d="M1 24Q8 24 13 17Q23 3 37 2Q26 16 39 25Q25 20 16 23Z" />
          </svg>
          Orca
        </strong>
        <Button variant="ghost" aria-label="作業状況を閉じる" onClick={toggleRight}>
          <X />
        </Button>
      </div>
      <h2>作業状況</h2>
      {bot && (
        <strong>
          <BotAvatar bot={bot} className="size-16 overflow-hidden rounded-full" />
          {bot.name}
        </strong>
      )}
      {work.inProgress.map((row) => (
        <p key={row.key}>
          {botActivityRowTitle(row)} · {row.dot === 'blocked' ? '確認待ち' : '進行中'}
        </p>
      ))}
      {activity.map((c) => (
        <Button key={c.chatId} variant="ghost" disabled={busy} onClick={() => openChat(c.chatId)}>
          <MessageSquare />
          <span>{c.title}</span>
          {c.live === 'needs-you' ? '確認待ち' : '応答中'}
        </Button>
      ))}
      {!activity.length && !work.inProgress.length && (
        <p>
          {!bot
            ? 'Bot を選択してください'
            : tree.state === 'ready'
              ? '応答中のチャットはありません'
              : '作業状況を取得できていません'}
        </p>
      )}
      {work.completed.slice(0, 2).map((row) => (
        <p key={row.key}>
          {botActivityRowTitle(row)} ·{' '}
          {row.dot === 'done' ? '完了' : row.dot === 'failed' ? '失敗' : '終了'}
        </p>
      ))}
      <hr />
      <h2 tabIndex={-1} ref={workspaceHeading}>
        <Layers />
        ワークスペース
      </h2>
      {workspaceRows.length ? workspaceRows : <p>該当するワークスペースはありません</p>}
    </aside>
  )
}
