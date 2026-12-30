import { useHomeItemsLayout } from './use-home-items-layout'
import { HomeNav, HomePanel, showBot } from './HomeNavigation'
import { HomeVoiceNotice, type RecoveredRecording } from './HomeVoiceNotice'
import { EmbeddedComposerHint } from '../native-chat/composer/editor/embedded-composer-context'
import { useHomeMessages } from './home-messages'
import { useHomeLayer, useHomeFocus } from './use-home-layer'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Menu } from 'lucide-react'
import { PortalContainerContext } from '@/components/ui/portal-container-context'
import { Button } from '@/components/ui/button'
import { useBots, startBotSession, openBotChat } from '@/lib/bot-catalog'
import { botTarget } from '@/lib/bot-hosts'
import { useBotChatTree } from '../bots/use-bot-chat-tree'
import { LazyBotCreationDialog } from '../bots/lazy-bot-dialogs'
import { sendStructuredAgentSessionMessage } from '../native-chat/session/structured/delivery/structured-agent-session-message-sender'
import type { BotAgent } from '../../../../shared/bot-types'
import { assignHomeDraft, initialHomeOwner, botKey, resolveHomeSession } from './home-session'
import { readNativeChatComposerDraft } from '../native-chat/drafts/native-chat-composer-draft-store'
import { hydrateNativeChatComposerDrafts } from '../native-chat/drafts/native-chat-composer-draft-load'
import { writeNativeChatDraftCache } from '../native-chat/drafts/native-chat-draft-views'
import { structuredAgentSessionDraftScopeKey } from '../native-chat/drafts/native-chat-draft-scope'
import { useHomeAction, type HomeAction } from './use-home-action'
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
  const trackItems = useHomeItemsLayout(open)
  const msg = useHomeMessages()
  const bots = useBots(open)
  const [missed, setMissed] = useState<RecoveredRecording[]>([])
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [owner, setOwner] = useState<string | null>(null)
  const [dialog] = useState(() => document.createElement('dialog'))
  const first = bots[0]
  if (owner === null && first) {
    setOwner(initialHomeOwner(drafts, botKey(first)))
  }
  const bot = bots.find((b) => botKey(b) === owner) ?? null
  const key = bot ? botKey(bot) : ''
  const [selection, setSelection] = useState<Selection | null>(null)
  const [chosen, setChosen] = useState<{ owner: string; agent: BotAgent } | null>(null)
  const agent = chosen?.owner === key ? chosen.agent : bot?.agent
  const tree = useBotChatTree(bot)
  const chats = useMemo(
    () => tree.chats.filter((c) => !c.run && !c.person && !c.homeOf),
    [tree.chats]
  )
  const [panelMode, setPanelMode] = useState<'history' | 'activity' | null>(null)
  const [tabs, setTabs] = useState<Record<string, string[]>>({})
  const [newDraft, setNewDraft] = useState(false)
  const home = chats.find((c) => c.origin === 'home' && !c.closed)
  const current =
    selection ??
    (!newDraft && bot && home ? { owner: key, id: home.chatId, agent: bot.agent } : null)
  const session = resolveHomeSession(key, current, tree.chats)
  const visibleTabs = (tabs[key] ?? []).flatMap((id) =>
    chats.filter((c) => c.chatId === id && id !== home?.chatId)
  )
  useEffect(() => {
    if (open) {
      dialog
        .querySelector('[data-yh-tabs] [data-current=true]')
        ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
  }, [open, dialog, current?.id, visibleTabs.length])
  function remember(id: string) {
    setTabs((all) => ({ ...all, [key]: [...new Set([...(all[key] ?? []), id])] }))
  }
  if (selection?.fresh && selection.owner === key && chats.some((c) => c.chatId === selection.id)) {
    setSelection({ ...selection, fresh: false })
  }

  const draft = drafts[key] ?? ''
  const [creation, setCreation] = useState<'new' | 'import' | null>(null)
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const [error, setError] = useState('')
  const [left, setLeft] = useState(() => innerWidth >= 900)
  const [managing, setManaging] = useState(false)
  const { previous, back, input, panel } = useHomeFocus(open, managing)
  const action = useHomeAction(open && !managing, session, panel, setError, msg.unavailableAction)
  const { isComposing, setComposing } = useHomeLayer({
    open,
    dialog,
    close,
    input,
    panel,
    setLeft
  })
  useEffect(() => {
    if (open && !managing && !current?.id) {
      input.current?.focus()
    }
  }, [key, open, current?.id, managing, input])
  if (!open) {
    return 'yohakuDesktop' in window ? (
      <Button
        className="fixed bottom-2 left-2 z-50"
        variant="outline"
        onClick={() => window.dispatchEvent(new Event('yohaku-home'))}
      >
        Yohaku Home
      </Button>
    ) : null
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
    setPanelMode(null)
    setNewDraft(Boolean(!key && draft && next))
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
  function send(control?: HomeAction) {
    if (sending.current || isComposing() || (!control && !draft.trim())) {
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
      .then(async (id) => {
        let keepDraft = false
        if (control) {
          // Orca may reuse an empty thread with unsent text or file chips.
          await hydrateNativeChatComposerDrafts()
          const scope = structuredAgentSessionDraftScopeKey(id)
          const existing = readNativeChatComposerDraft(scope)
          if (draft && (existing.text || existing.images.length)) {
            keepDraft = true
            setError(msg.separateDrafts)
          } else if (draft) {
            writeNativeChatDraftCache(scope, draft)
          }
          if (input.current && !input.current.closest('[inert]')) {
            action.current = { id, control }
          }
        } else if (!sendStructuredAgentSessionMessage({ target, sessionId: id, text })) {
          throw new Error(msg.failedSend)
        }
        if (!keepDraft) {
          setDrafts((d) => ({ ...d, [key]: '' }))
        }
        setOwner(key)
        remember(id)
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
    setError('')
    setOwner(key)
    setPanelMode(null)
    if (id !== home?.chatId) {
      remember(id)
    }
    setSelection({ owner: key, id, agent: bot.agent })
    collapse()
  }
  function openTab(id: string | null) {
    if (sending.current) {
      return
    }
    setPanelMode(null)
    if (id === null) {
      choose(key)
      setNewDraft(true)
    } else if (id !== 'home') {
      openChat(id)
    } else if (home) {
      choose(key)
    } else if (bot) {
      sending.current = true
      setBusy(true)
      void openBotChat(bot)
        .then((id) => {
          setNewDraft(false)
          setSelection({ owner: key, id, agent: bot.agent, fresh: true })
        })
        .catch(() => setError(msg.failedStart))
        .finally(() => {
          sending.current = false
          setBusy(false)
        })
    }
  }
  const settings = () => {
    setPanelMode(null)
    previous.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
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
            } else if (panelMode) {
              setPanelMode(null)
            } else if (innerWidth < 900 && left) {
              collapse()
            } else {
              close()
            }
          }
        }}
        onKeyUp={(e) => e.stopPropagation()}
      >
        <HomeHeader
          close={close}
          bot={bot}
          tabs={visibleTabs}
          selected={current?.id === home?.chatId && current ? 'home' : (current?.id ?? null)}
          open={openTab}
          remove={(id) => {
            setTabs((all) => ({ ...all, [key]: (all[key] ?? []).filter((entry) => entry !== id) }))
            if (current?.id === id) {
              choose(key)
            }
          }}
          history={() => setPanelMode(panelMode === 'history' ? null : 'history')}
          items={() => showBot(navigate, bot, false, undefined, trackItems)}
          settings={() => showBot(navigate, bot, true)}
          busy={busy}
          left={left}
          navigation={navigation}
          managing={managing}
        />
        <HomeVoiceNotice navigate={navigate} input={input} missed={missed} setMissed={setMissed} />
        <div data-yh-body="" hidden={managing} inert={managing}>
          {left && (
            <HomeNav
              owner={key}
              unassigned={!!drafts['']}
              bots={bots}
              busy={busy}
              activity={() => {
                collapse()
                setPanelMode('activity')
              }}
              item={(b, uid) => showBot(navigate, b, false, uid)}
              navigate={navigate}
              create={create}
              choose={choose}
              navigation={navigation}
              settings={settings}
              close={close}
            />
          )}
          <EmbeddedComposerHint value={bot ? msg.ask(bot.name) : msg.enterMessage}>
            <HomeChat
              left={left}
              bots={bots}
              hasUnassignedDraft={Boolean(drafts[''])}
              bot={bot}
              busy={busy}
              choose={choose}
              create={create}
              selection={current}
              session={session}
              input={input}
              draft={draft}
              onDraft={(text) => {
                setNewDraft(true)
                if (!key) {
                  setOwner('')
                }
                setDrafts((d) => ({ ...d, [key]: text }))
              }}
              isComposing={isComposing}
              onComposing={setComposing}
              send={send}
              notice={setError}
              agent={agent}
              onAgent={(agent) => setChosen({ owner: key, agent })}
              error={error}
              settings={settings}
            />
          </EmbeddedComposerHint>
          {panelMode && (
            <HomePanel
              panelMode={panelMode}
              dismiss={() => setPanelMode(null)}
              tree={tree}
              chats={chats}
              openChat={openChat}
              busy={busy}
            />
          )}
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
