import { useEffect, useState } from 'react'
import { Layers } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { Manta } from './Manta'

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    return installWindowVisibilityInterval({ run: () => setNow(new Date()), intervalMs: 15000 })
  }, [])
  return <time>{now.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</time>
}

export function HomeHeader({ close }: { close: () => void }) {
  return (
    <header>
      <strong>
        <Manta />
        Yohaku Linux
      </strong>
      <Button
        variant="ghost"
        onClick={close}
        aria-label="開発画面に戻る"
        title="開発画面に戻る (Ctrl/⌘ + Shift + F12)"
      >
        <Layers />
        <i />
      </Button>
      <Clock />
    </header>
  )
}
