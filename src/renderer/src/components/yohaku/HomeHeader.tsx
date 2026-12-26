import { brand, useHomeMessages } from './home-messages'
import { useEffect, useState } from 'react'
import { Layers } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import ring from './yohaku-ring.png'

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    return installWindowVisibilityInterval({ run: () => setNow(new Date()), intervalMs: 15000 })
  }, [])
  return <time>{now.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</time>
}

export function HomeHeader({ close }: { close: () => void }) {
  const msg = useHomeMessages()
  return (
    <header>
      <strong>
        <img src={ring} alt="" />
        {brand.system}
      </strong>
      <Button
        variant="ghost"
        onClick={close}
        aria-label={msg.back}
        title={`${msg.back} (${msg.backShortcut})`}
      >
        <Layers />
        <i />
      </Button>
      <Clock />
    </header>
  )
}
