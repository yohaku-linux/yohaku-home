import { Circle, Monitor } from 'lucide-react'
import type { Bot } from '../../../../shared/bot-types'
import { Button } from '@/components/ui/button'
import { BotAvatar } from '../bots/BotAvatar'
import { useBotItems } from '../bots/items/use-bot-items'

export function HomeBotRow({
  bot,
  selected,
  busy,
  choose,
  openItem
}: {
  bot: Bot
  selected: boolean
  busy: boolean
  choose: () => void
  openItem: (uid: string) => void
}) {
  const { read } = useBotItems(bot)
  return (
    <>
      <Button
        variant="ghost"
        disabled={busy}
        data-current={selected}
        title={`${bot.name} · ${bot.hostId}`}
        onClick={choose}
      >
        <BotAvatar bot={bot} className="size-8 shrink-0 overflow-hidden rounded-full" />
        <span data-yh-label="">{bot.name}</span>
        {bot.hostId === 'local' && bot.name === 'まんたすけ' && 'yohakuDesktop' in window && (
          <Monitor />
        )}
      </Button>
      {read?.items
        .filter((item) => item.status === 'working' && item.owner.botId === bot.id)
        .map((item) => (
          <Button
            data-yh-item=""
            key={item.uid}
            variant="ghost"
            title={item.title}
            onClick={() => openItem(item.uid)}
          >
            <Circle />
            <span data-yh-label="">{item.title}</span>
          </Button>
        ))}
    </>
  )
}
