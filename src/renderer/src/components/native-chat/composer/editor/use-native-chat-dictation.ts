import { EmbeddedComposerHint } from './embedded-composer-context'
import { presentDictationNotice } from '../../../dictation/dictation-modal-notice'
import { useContext, useCallback, useState, type RefObject } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { dispatchDictationControl } from '../../../dictation/dictation-control-events'

export function useNativeChatDictation(
  textareaRef: RefObject<{ focus: () => void } | null>,
  disabled: boolean
): {
  dictationDisabled: boolean
  isDictating: boolean
  isDictationHoldMode: boolean
  toggleDictation: () => void
  startHoldDictation: () => void
  stopHoldDictation: () => void
} {
  const [dictationPressed, setDictationPressed] = useState(false)
  const dictationState = useAppStoreKey('dictationState')
  const voiceSettings = useAppStoreKey('settings', (settings) => settings?.voice)
  const isDictating =
    dictationPressed ||
    dictationState === 'starting' ||
    dictationState === 'listening' ||
    dictationState === 'stopping'
  const embedded = useContext(EmbeddedComposerHint) !== null
  const setup =
    embedded && !isDictating && !disabled && (!voiceSettings?.enabled || !voiceSettings.sttModel)
  const dictationDisabled =
    !isDictating && (disabled || (!embedded && voiceSettings?.enabled !== true))
  const focusForDictation = useCallback(() => textareaRef.current?.focus(), [textareaRef])
  const toggleDictation = useCallback(() => {
    if (setup) {
      presentDictationNotice(voiceSettings?.enabled ? 'noModel' : 'voiceOff')
    } else if (isDictating) {
      dispatchDictationControl('stop')
    } else if (!dictationDisabled) {
      focusForDictation()
      dispatchDictationControl('toggle')
    }
  }, [dictationDisabled, focusForDictation, isDictating, setup, voiceSettings?.enabled])
  const startHoldDictation = useCallback(() => {
    if (disabled || dictationDisabled || isDictating) {
      return
    }
    setDictationPressed(true)
    focusForDictation()
    dispatchDictationControl('start')
  }, [disabled, dictationDisabled, focusForDictation, isDictating])
  const stopHoldDictation = useCallback(() => {
    setDictationPressed(false)
    dispatchDictationControl('stop')
  }, [])
  return {
    dictationDisabled,
    isDictating,
    isDictationHoldMode: !setup && voiceSettings?.dictationMode === 'hold',
    toggleDictation,
    startHoldDictation,
    stopHoldDictation
  }
}

export function nativeChatDictationFieldProps(
  dictation: ReturnType<typeof useNativeChatDictation>
) {
  return {
    dictationDisabled: dictation.dictationDisabled,
    isDictating: dictation.isDictating,
    isDictationHoldMode: dictation.isDictationHoldMode,
    onDictationToggle: dictation.toggleDictation,
    onDictationHoldStart: dictation.startHoldDictation,
    onDictationHoldEnd: dictation.stopHoldDictation
  }
}
