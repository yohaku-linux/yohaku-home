import { keepFocusPressProps } from '@/lib/overlay-interaction/focus-keeping-press'
import {
  useLayoutEffect,
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject
} from 'react'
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
import { appendDictationText } from '../../../../shared/speech/dictation/dictation-transcript-spacing'

export type RecoveredRecording = { recording: number; text: string }

export function HomeVoiceNotice({
  navigate,
  input,
  missed,
  setMissed
}: {
  navigate: () => void
  input: RefObject<HTMLTextAreaElement | null>
  missed: RecoveredRecording[]
  setMissed: Dispatch<SetStateAction<RecoveredRecording[]>>
}) {
  const msg = useHomeMessages()
  const [notice, setNotice] = useState<DictationNotice | null>(null)
  const failed = useAppStoreKey('dictationState') === 'error'
  useLayoutEffect(() => {
    const unregister = registerDictationModal({
      notify: setNotice,
      input,
      recover: (recording, text) =>
        setMissed((prior) => {
          const existing = prior.find((item) => item.recording === recording)
          if (!existing) {
            return [...prior, { recording, text }]
          }
          return prior.map((item) =>
            item === existing ? { recording, text: appendDictationText(item.text, text) } : item
          )
        })
    })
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
  }, [input, setMissed])
  const visible = failed ? 'recordingKept' : notice
  if (!visible && !missed.length) {
    return null
  }
  return (
    <div data-yh-voice="" role="alert">
      {missed.map(({ recording, text }) => (
        <div key={recording} data-yh-recovered="">
          <label>
            {msg.recoverTranscript}
            <textarea readOnly value={text} onFocus={(event) => event.currentTarget.select()} />
          </label>
          <Button
            variant="ghost"
            aria-label={msg.discardTranscript}
            onClick={() =>
              setMissed((prior) => prior.filter((item) => item.recording !== recording))
            }
          >
            <X />
          </Button>
        </div>
      ))}
      {visible && (
        <>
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
            <Button
              {...keepFocusPressProps}
              variant="outline"
              onClick={() => dispatchDictationControl('retry')}
            >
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
        </>
      )}
    </div>
  )
}
