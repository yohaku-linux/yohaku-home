import { brand, useHomeMessages } from './home-messages'
import { ClipboardCheck, History, Plus, Settings, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Bot } from '../../../../shared/bot-types'
import { BotAvatar } from '../bots/BotAvatar'
import ring from './yohaku-ring.png'

export function HomeHeader({
  close,
  bot,
  tabs,
  selected,
  open,
  remove,
  history,
  items,
  settings,
  busy,
  left,
  navigation,
  managing
}: {
  close: () => void
  bot: Bot | null
  tabs: readonly { chatId: string; title: string }[]
  selected: string | null
  open: (id: string | null) => void
  remove: (id: string) => void
  history: () => void
  items: () => void
  settings: () => void
  busy: boolean
  left: boolean
  navigation: React.ReactNode
  managing: boolean
}) {
  const msg = useHomeMessages()
  const avatar = bot && (
    <BotAvatar bot={bot} className="size-5 shrink-0 overflow-hidden rounded-full" />
  )
  return (
    <header>
      {(left || managing) && (
        <strong>
          <Button variant="ghost" aria-label={msg.back} title={msg.back} onClick={close}>
            <img src={ring} alt="" />
            {brand.home}
          </Button>
        </strong>
      )}
      {!managing && (
        <>
          {!left && navigation}
          <div data-yh-tabs="">
            <Button
              disabled={busy || !bot}
              variant="ghost"
              data-current={selected === 'home'}
              onClick={() => open('home')}
            >
              {avatar}
              {msg.home}
            </Button>
            {tabs.map((tab) => (
              <div key={tab.chatId} data-current={selected === tab.chatId}>
                <Button
                  disabled={busy}
                  variant="ghost"
                  title={tab.title}
                  onClick={() => open(tab.chatId)}
                >
                  {avatar}
                  <span className="max-w-36 truncate">{tab.title}</span>
                </Button>
                <Button
                  disabled={busy}
                  variant="ghost"
                  aria-label={`${msg.dismiss} ${tab.title}`}
                  onClick={() => remove(tab.chatId)}
                >
                  <X />
                </Button>
              </div>
            ))}
            {selected === null && (
              <span className="shrink-0 px-2 text-muted-foreground">{msg.newChat}</span>
            )}
          </div>
          <Button
            disabled={busy}
            variant="ghost"
            aria-label={msg.newChat}
            title={msg.newChat}
            onClick={() => open(null)}
          >
            <Plus />
          </Button>
          <div className="flex-1" />
          <Button
            disabled={busy || !bot}
            variant="ghost"
            aria-label={msg.recent}
            title={msg.recent}
            onClick={history}
          >
            <History />
          </Button>
          <Button
            disabled={!bot}
            variant="ghost"
            aria-label={msg.items}
            title={msg.items}
            onClick={items}
          >
            <ClipboardCheck />
          </Button>
          <Button
            disabled={!bot}
            variant="ghost"
            aria-label={msg.botSettings}
            title={msg.botSettings}
            onClick={settings}
          >
            <Settings />
          </Button>
        </>
      )}
    </header>
  )
}
