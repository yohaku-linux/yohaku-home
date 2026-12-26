import { brand, useHomeMessages } from './home-messages'
import { useHomeLayer } from './use-home-layer'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Menu, Search, SquarePen, Settings } from 'lucide-react'
import { PortalContainerContext } from '@/components/ui/portal-container-context'
import { Button } from '@/components/ui/button'
import { useBots, startBotSession } from '@/lib/bot-catalog'
import { botTarget } from '@/lib/bot-hosts'
import { useBotChatTree } from '../bots/use-bot-chat-tree'
import { LazyBotCreationDialog } from '../bots/lazy-bot-dialogs'
import { sendStructuredAgentSessionMessage } from '../native-chat/session/structured/delivery/structured-agent-session-message-sender'
import type { BotAgent } from '../../../../shared/bot-types'
import { assignHomeDraft, initialHomeOwner, botKey, resolveHomeSession } from './home-session'
import { Manta } from './Manta'
import './home.css'

import { HomeChat } from './HomeChat'
import { HomeStatus } from './HomeStatus'
import { HomeHeader } from './HomeHeader'

type Selection = { owner: string; id: string; fresh?: boolean; agent: BotAgent }
export default function Home({
  open,
  close,
  navigate
}: {
  open: boolean
  close: () => void
  navigate: () => void
}) {
  const msg = useHomeMessages()
  const bots = useBots(open)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [owner, setOwner] = useState<string | null>(null)
  const [dialog] = useState(() => document.createElement('dialog'))
  const first = bots[0]
  if (owner === null && first) {
    setOwner(initialHomeOwner(drafts, botKey(first)))
  }
  const bot = bots.find((b) => botKey(b) === owner) ?? null
  const key = bot ? botKey(bot) : ''
  const searchInput = useRef<HTMLInputElement>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [chosen, setChosen] = useState<{ owner: string; agent: BotAgent } | null>(null)
  const agent = chosen?.owner === key ? chosen.agent : bot?.agent
  const tree = useBotChatTree(bot)
  const chats = useMemo(
    () => tree.chats.filter((c) => !c.run && !c.person && !c.homeOf),
    [tree.chats]
  )
  const session = resolveHomeSession(key, selection, tree.chats)
  if (selection?.fresh && selection.owner === key && chats.some((c) => c.chatId === selection.id)) {
    setSelection({ ...selection, fresh: false })
  }

  const draft = drafts[key] ?? ''
  const [creation, setCreation] = useState<'new' | 'import' | null>(null)
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState<string | null>(null)
  const [left, setLeft] = useState(() => innerWidth >= 900)
  const [managing, setManaging] = useState(false)
  const previous = useRef<HTMLElement | null>(null)
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open && managing) {
      back.current?.focus()
    } else if (open && previous.current) {
      const target = previous.current
      previous.current = null
      if (target.isConnected) {
        target.focus()
      } else {
        ;(input.current ?? panel.current)?.focus()
      }
    }
  }, [open, managing])
  const input = useRef<HTMLTextAreaElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  if (!left && search !== null) {
    setSearch(null)
  }
  const matches = (s: string) => s.toLowerCase().includes(search?.trim().toLowerCase() ?? '')
  const { isComposing, setComposing } = useHomeLayer({
    open,
    dialog,
    close,
    input,
    panel,
    setLeft
  })
  useEffect(() => {
    if (open && !managing && !selection) {
      input.current?.focus()
    }
  }, [key, open, selection, managing])
  useEffect(() => {
    if (open && !managing && left && search !== null) {
      searchInput.current?.focus()
    }
  }, [open, left, search, managing])
  if (!open) {
    return null
  }
  function collapse() {
    if (innerWidth < 900) {
      setLeft(false)
    }
  }
  function choose(next: string) {
    if (sending.current) {
      return
    }
    if (!key && draft && next) {
      setDrafts((d) => assignHomeDraft(d, next))
    }
    setOwner(next)
    setSelection(null)
    if (next !== owner) {
      setChosen(null)
    }
    setError('')
    collapse()
  }
  function create() {
    // An offline recipient still owns its thread and draft.
    if (owner === null) {
      setOwner('')
    }
    setCreation('new')
  }
  function send() {
    if (sending.current || isComposing() || !draft.trim()) {
      return
    }
    if (!bot || !agent) {
      if (bots.length) {
        setError(msg.recipient)
        return
      }
      create()
      return
    }
    if (bot.paused) {
      setError(msg.paused)
      return
    }
    sending.current = true
    setBusy(true)
    setError('')
    const text = draft.trim()
    const target = botTarget(bot)
    void startBotSession(bot, { agent })
      .then((id) => {
        if (!sendStructuredAgentSessionMessage({ target, sessionId: id, text })) {
          throw new Error(msg.failedSend)
        }
        setDrafts((d) => ({ ...d, [key]: '' }))
        setOwner(key)
        setSelection({ owner: key, id, fresh: true, agent })
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : msg.failedStart))
      .finally(() => {
        sending.current = false
        setBusy(false)
      })
  }
  function openChat(id: string) {
    if (!bot || sending.current) {
      return
    }
    setOwner(key)
    setSearch(null)
    setSelection({ owner: key, id, agent: bot.agent })
    collapse()
  }
  const settings = () => {
    previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setSearch(null)
    collapse()
    setManaging(true)
  }
  const toggleLeft = () => {
    panel.current?.focus()
    setLeft(!left)
  }
  const navigation = (
    <Button variant="ghost" aria-label={msg.nav} onClick={toggleLeft}>
      <Menu />
    </Button>
  )
  return createPortal(
    <PortalContainerContext value={dialog}>
      <div
        data-yh=""
        className="light"
        tabIndex={-1}
        ref={panel}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.nativeEvent.isComposing || e.keyCode === 229) {
            return
          }
          if (e.key === 'Escape' && !e.defaultPrevented) {
            e.preventDefault()
            if (managing) {
              setManaging(false)
            } else if (left && search !== null) {
              setSearch(null)
            } else if (innerWidth < 900 && left) {
              collapse()
            } else {
              close()
            }
          }
        }}
        onKeyUp={(e) => e.stopPropagation()}
      >
        <HomeHeader close={close} />
        <div data-yh-body="" hidden={managing} inert={managing}>
          {left && (
            <nav>
              <div>
                {navigation}
                <Button
                  variant="ghost"
                  aria-label={msg.search}
                  onClick={() => setSearch(search === null ? '' : null)}
                >
                  <Search />
                </Button>
              </div>
              {search !== null && (
                <input
                  ref={searchInput}
                  placeholder={msg.search}
                  aria-label={msg.historySearch}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              )}
              <Button
                variant="ghost"
                data-current={!selection}
                disabled={busy}
                onClick={() => {
                  choose(key)
                  setSearch(null)
                  input.current?.focus()
                }}
              >
                <SquarePen />
                {msg.newChat}
              </Button>
              <h3>{msg.recent}</h3>
              {chats
                .filter((c) => matches(c.title))
                .map((c) => (
                  <Button
                    variant="ghost"
                    key={c.chatId}
                    disabled={busy}
                    data-current={selection?.id === c.chatId}
                    onClick={() => openChat(c.chatId)}
                  >
                    <span>{c.title}</span>
                  </Button>
                ))}
              {tree.state === 'failed' ? (
                <Button variant="outline" onClick={tree.retry}>
                  {msg.retry}
                </Button>
              ) : (
                !chats.some((c) => matches(c.title)) && (
                  <p>
                    {bot && tree.state === 'loading'
                      ? msg.loading
                      : search
                        ? msg.noResults
                        : msg.noHistory}
                  </p>
                )
              )}
              <footer>
                <Manta />
                {brand.home}
                <Button variant="ghost" onClick={settings} aria-label={msg.settings}>
                  <Settings />
                </Button>
              </footer>
            </nav>
          )}
          <HomeChat
            navigation={navigation}
            left={left}
            bots={bots}
            hasUnassignedDraft={Boolean(drafts[''])}
            bot={bot}
            busy={busy}
            choose={choose}
            create={create}
            selection={selection}
            session={session}
            input={input}
            draft={draft}
            onDraft={(text) => {
              if (!key) {
                setOwner('')
              }
              setDrafts((d) => ({ ...d, [key]: text }))
            }}
            isComposing={isComposing}
            onComposing={setComposing}
            send={send}
            search={() => {
              setLeft(true)
              setSearch('')
            }}
            agent={agent}
            onAgent={(agent) => setChosen({ owner: key, agent })}
            error={error}
            navigate={navigate}
            close={close}
            settings={settings}
          />
        </div>
        {managing && (
          <HomeStatus
            bot={bot}
            bots={bots}
            busy={busy}
            back={back}
            create={create}
            dismiss={() => setManaging(false)}
            navigate={() => {
              setManaging(false)
              navigate()
            }}
            tree={tree}
            openChat={(id) => {
              setManaging(false)
              openChat(id)
            }}
          />
        )}
      </div>
      {creation && (
        <LazyBotCreationDialog
          mode={creation}
          onImport={() => setCreation('import')}
          onClose={() => setCreation(null)}
        />
      )}
    </PortalContainerContext>,
    dialog
  )
}
