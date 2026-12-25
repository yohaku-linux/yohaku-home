import { lazy, Suspense, useMemo } from 'react'
import {
  PanelRight,
  ArrowUp,
  Settings,
  RefreshCw,
  ChevronDown,
  Plus,
  SlidersHorizontal,
  PanelsTopLeft
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { botTarget } from '@/lib/bot-hosts'
import { useBotAgentMenu } from '../bots/use-bot-agent-choices'
import { useStructuredAgentSessionActiveAgent } from '../native-chat/session/status/structured-agent-session-status-hooks'
import { activateRailDestination } from '../app-rail/app-rail-destinations'
import { isBotAgent, type Bot, type BotAgent } from '../../../../shared/bot-types'
import { structuredAgentSessionTabId } from '../../../../shared/agent-session/view/structured-agent-session-projection'
import { botKey } from './home-session'
import { Manta } from './Manta'

const Chat = lazy(() => import('../native-chat/NativeChatView'))

function Conversation({ bot, id, agent }: { bot: Bot; id: string; agent: BotAgent }) {
  const { hostId } = bot
  const target = useMemo(() => botTarget({ hostId }), [hostId])
  const current = useStructuredAgentSessionActiveAgent(id, target)
  return (
    <Suspense fallback="読み込み中…">
      <Chat
        mode="structured"
        isVisible
        isFocusedGroup
        tabId={structuredAgentSessionTabId(id)}
        target={target}
        sessionId={id}
        agent={current && isBotAgent(current) ? current : agent}
      />
    </Suspense>
  )
}

function AgentMenu({
  bot,
  select,
  agent
}: {
  bot: Bot
  select: (agent: BotAgent) => void
  agent: BotAgent
}) {
  const { choices } = useBotAgentMenu(bot.hostId, true, agent)
  return (
    <label className="yh-agent">
      <SlidersHorizontal />
      {agent}
      <select
        aria-label="AI を選択"
        value={agent}
        onChange={(e) => {
          if (isBotAgent(e.target.value)) {
            select(e.target.value)
          }
        }}
      >
        {[...new Set([agent, ...choices])].map((a) => (
          <option key={a}>{a}</option>
        ))}
      </select>
    </label>
  )
}

export function HomeChat({
  navigation,
  left,
  hasUnassignedDraft,
  bots,
  bot,
  busy,
  choose,
  create,
  toggleRight,
  selection,
  session,
  input,
  draft,
  onDraft,
  isComposing,
  onComposing,
  send,
  search,
  agent,
  onAgent,
  error,
  navigate,
  close,
  settings
}: {
  navigation: React.ReactNode
  left: boolean
  hasUnassignedDraft: boolean
  bots: readonly Bot[]
  bot: Bot | null
  busy: boolean
  choose: (key: string) => void
  create: () => void
  toggleRight: () => void
  selection: { agent: BotAgent } | null
  session: string | null
  input: React.RefObject<HTMLTextAreaElement | null>
  draft: string
  onDraft: (text: string) => void
  isComposing: () => boolean
  onComposing: (value: boolean) => void
  send: () => void
  search: () => void
  agent: BotAgent | undefined
  onAgent: (agent: BotAgent) => void
  error: string
  navigate: () => void
  close: () => void
  settings: () => void
}) {
  const key = bot ? botKey(bot) : ''
  return (
    <main>
      <div className="yh-tools">
        {!left && navigation}
        {bots.length ? (
          <label>
            {bot?.name ?? 'Bot を選択'}
            <ChevronDown />
            <select
              aria-label="Bot を選択"
              disabled={busy}
              value={key}
              onChange={(e) => choose(e.target.value)}
            >
              {(!bot || hasUnassignedDraft) && (
                <option value="">{hasUnassignedDraft ? '未割り当ての下書き' : 'Bot を選択'}</option>
              )}
              {bots.map((b) => (
                <option key={botKey(b)} value={botKey(b)}>
                  {b.name} · {b.agent} · {b.hostId}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <Button variant="ghost" onClick={create}>
            Bot を作成
            <ChevronDown />
          </Button>
        )}
        <Button variant="ghost" aria-label="作業状況" onClick={toggleRight}>
          <PanelRight />
        </Button>
      </div>
      {selection ? (
        <div className="yh-chat">
          {bot && session ? (
            <Conversation
              key={JSON.stringify([key, session])}
              bot={bot}
              id={session}
              agent={selection.agent}
            />
          ) : (
            <Button variant="outline" onClick={() => choose(key)}>
              会話を開けません。新しいチャットへ
            </Button>
          )}
        </div>
      ) : (
        <section className="yh-start">
          <div>
            <Manta />
            <h1>今日は何をしよう？</h1>
            <article>
              <textarea
                aria-label="メッセージ"
                ref={input}
                disabled={busy}
                value={draft}
                placeholder={bot ? `${bot.name}に聞いてみる` : 'メッセージを入力'}
                onChange={(e) => onDraft(e.target.value)}
                onCompositionStart={() => {
                  onComposing(true)
                }}
                onCompositionEnd={() => {
                  onComposing(false)
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing &&
                    !isComposing() &&
                    e.keyCode !== 229
                  ) {
                    e.preventDefault()
                    send()
                  }
                }}
              />
              <div>
                <Button variant="ghost" onClick={search} aria-label="プロジェクトと履歴を検索">
                  <Plus />
                </Button>
                {bot && agent ? (
                  <AgentMenu bot={bot} agent={agent} select={onAgent} />
                ) : (
                  <Button variant="ghost" onClick={create}>
                    <SlidersHorizontal />
                    AI を設定
                  </Button>
                )}
                <Button
                  variant="ghost"
                  aria-label="送信"
                  disabled={busy || !draft.trim()}
                  onClick={send}
                >
                  <ArrowUp />
                </Button>
              </div>
            </article>
            {error && <p role="alert">{error}</p>}
            <div className="yh-pills">
              <Button
                variant="outline"
                onClick={() => {
                  navigate()
                  activateRailDestination('tasks')
                }}
              >
                <PanelsTopLeft />
                タスクを開く
              </Button>
              <Button variant="outline" onClick={close}>
                <RefreshCw />
                作業を再開
              </Button>
              <Button variant="outline" onClick={settings}>
                <Settings />
                設定を変える
              </Button>
            </div>
          </div>
        </section>
      )}
    </main>
  )
}
