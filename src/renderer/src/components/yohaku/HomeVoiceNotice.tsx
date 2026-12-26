import { useLayoutEffect, useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { navigateFromRail } from '../app-rail/app-rail-navigation'
import { openVoiceSettings } from '../dictation/dictation-toasts'
import {
  dispatchDictationControl,
  DICTATION_CONTROL_EVENT
} from '../dictation/dictation-control-events'
import { registerDictationModal, type DictationNotice } from '../dictation/dictation-modal-notice'
import { useHomeMessages } from './home-messages'

export function HomeVoiceNotice({ navigate }: { navigate: () => void }) {
  const msg = useHomeMessages()
  const [notice, setNotice] = useState<DictationNotice | null>(null)
  const failed = useAppStoreKey('dictationState') === 'error'
  useLayoutEffect(() => {
    const unregister = registerDictationModal(setNotice)
    function clear(event: Event) {
      if (event instanceof CustomEvent && event.detail !== 'stop') {
        setNotice(null)
      }
    }
    document.addEventListener(DICTATION_CONTROL_EVENT, clear, true)
    return () => {
      unregister()
      document.removeEventListener(DICTATION_CONTROL_EVENT, clear, true)
    }
  }, [])
  const visible = failed ? 'recordingKept' : notice
  if (!visible) {
    return null
  }
  return (
    <div data-yh-voice="" role="alert">
      <span>{msg[visible]}</span>
      <Button
        variant="outline"
        onClick={() => {
          navigate()
          navigateFromRail(openVoiceSettings)
        }}
      >
        {msg.voiceSettings}
      </Button>
      {failed && (
        <Button variant="outline" onClick={() => dispatchDictationControl('retry')}>
          {msg.retry}
        </Button>
      )}
      <Button
        variant="ghost"
        aria-label={failed ? msg.discardAudio : msg.dismiss}
        onClick={() => {
          if (failed) {
            dispatchDictationControl('cancel')
          }
          setNotice(null)
        }}
      >
        <X />
      </Button>
    </div>
  )
}
