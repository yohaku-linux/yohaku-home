import { formatAgentTypeLabel } from '../../../../shared/agent-status/presentation/agent-type-label'
import { useHomeMessages } from './home-messages'
import { lazy, Suspense, useMemo } from 'react'
import { ArrowUp, Settings, Mic, Shield, ChevronDown, Plus, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { botTarget } from '@/lib/bot-hosts'
import { useBotAgentMenu } from '../bots/use-bot-agent-choices'
import { useStructuredAgentSessionActiveAgent } from '../native-chat/session/status/structured-agent-session-status-hooks'
import type { HomeAction } from './use-home-action'
import { useNativeChatDictation } from '../native-chat/composer/editor/use-native-chat-dictation'
import { NativeChatDictationButton } from '../native-chat/composer/controls/NativeChatDictationButton'
import { isBotAgent, type Bot, type BotAgent } from '../../../../shared/bot-types'
import { structuredAgentSessionTabId } from '../../../../shared/agent-session/view/structured-agent-session-projection'
import { botKey } from './home-session'
import ring from './yohaku-ring.png'

const Chat = lazy(() => import('../native-chat/NativeChatView'))

function Conversation({ bot, id, agent }: { bot: Bot; id: string; agent: BotAgent }) {
  const msg = useHomeMessages()
  const { hostId } = bot
  const target = useMemo(() => botTarget({ hostId }), [hostId])
  const current = useStructuredAgentSessionActiveAgent(id, target)
  return (
    <Suspense fallback={msg.loading}>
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
  busy,
  agent
}: {
  bot: Bot
  select: (agent: BotAgent) => void
  busy: boolean
  agent: BotAgent
}) {
  const msg = useHomeMessages()
  const { choices } = useBotAgentMenu(bot.hostId, true, agent)
  return (
    <label>
      <SlidersHorizontal />
      <span>{formatAgentTypeLabel(agent)}</span> <ChevronDown />
      <select
        disabled={busy}
        aria-label={msg.pickAI}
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

  selection,
  session,
  input,
  draft,
  onDraft,
  isComposing,
  onComposing,
  send,
  notice,
  agent,
  onAgent,
  error,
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

  selection: { agent: BotAgent } | null
  session: string | null
  input: React.RefObject<HTMLTextAreaElement | null>
  draft: string
  onDraft: (text: string) => void
  isComposing: () => boolean
  onComposing: (value: boolean) => void
  notice: (message: string) => void
  send: (control?: HomeAction) => void
  agent: BotAgent | undefined
  onAgent: (agent: BotAgent) => void
  error: string
  settings: () => void
}) {
  const msg = useHomeMessages()
  const voice = useNativeChatDictation(input, busy)
  const key = bot ? botKey(bot) : ''
  return (
    <main>
      <div data-yh-tools="">
        {!left && navigation}
        {bots.length ? (
          <label>
            {bot?.name ?? msg.pickBot}
            <ChevronDown />
            <select
              aria-label={msg.pickBot}
              disabled={busy}
              value={key}
              onChange={(e) => choose(e.target.value)}
            >
              {(!bot || hasUnassignedDraft) && (
                <option value="">{hasUnassignedDraft ? msg.unassigned : msg.pickBot}</option>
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
            {msg.createBot}
            <ChevronDown />
          </Button>
        )}
        {!left && (
          <Button variant="ghost" aria-label={msg.settings} onClick={settings}>
            <Settings />
          </Button>
        )}
      </div>
      {selection ? (
        <div
          data-yh-chat=""
          data-voice={msg.voiceOff}
          data-hint={bot ? msg.ask(bot.name) : msg.enterMessage}
        >
          {error && <p role="alert">{error}</p>}
          {bot && session ? (
            <Conversation
              key={JSON.stringify([key, session])}
              bot={bot}
              id={session}
              agent={selection.agent}
            />
          ) : (
            <Button variant="outline" onClick={() => choose(key)}>
              {msg.unavailable}
            </Button>
          )}
        </div>
      ) : (
        <section data-yh-start="">
          <div>
            <img src={ring} alt="" />
            {error && <p role="alert">{error}</p>}
            <article>
              <textarea
                key={key}
                aria-label={msg.messageLabel}
                ref={input}
                disabled={busy}
                value={draft}
                placeholder={bot ? msg.ask(bot.name) : msg.enterMessage}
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
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => send('attach')}
                  aria-label={msg.attach}
                >
                  <Plus />
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => send('permissions')}
                  aria-label={msg.permissions}
                >
                  <Shield />
                </Button>
                {bot && agent ? (
                  <AgentMenu busy={busy} bot={bot} agent={agent} select={onAgent} />
                ) : (
                  <Button
                    variant="ghost"
                    onClick={() => (bots.length ? notice(msg.recipient) : create())}
                  >
                    <SlidersHorizontal />
                    {msg.setAI}
                  </Button>
                )}
                {voice.dictationDisabled ? (
                  <Button
                    variant="ghost"
                    aria-label={msg.voiceOff}
                    title={msg.voiceOff}
                    disabled={busy}
                    onClick={() => notice(msg.voiceOff)}
                  >
                    <Mic />
                  </Button>
                ) : (
                  <NativeChatDictationButton
                    disabled={false}
                    isDictating={voice.isDictating}
                    isHoldMode={voice.isDictationHoldMode}
                    onToggle={voice.toggleDictation}
                    onHoldStart={voice.startHoldDictation}
                    onHoldEnd={voice.stopHoldDictation}
                  />
                )}
                <Button
                  variant="ghost"
                  aria-label={msg.send}
                  disabled={busy || !draft.trim()}
                  onClick={() => send()}
                >
                  <ArrowUp />
                </Button>
              </div>
            </article>
          </div>
        </section>
      )}
    </main>
  )
}
