// A modal owns the visible feedback while the normal toast and pill are inert.
export type DictationNotice =
  | 'voiceOff'
  | 'noModel'
  | 'updateModel'
  | 'voiceFailed'
  | 'noSpeech'
  | 'micLost'
  | 'recordingKept'

type Receiver = {
  notify: (notice: DictationNotice) => void
  recover: (recording: number, text: string) => void
  input: { readonly current: HTMLTextAreaElement | null }
}
let receiver: Receiver | null = null

export function registerDictationModal(receiverForVisit: Receiver): () => void {
  receiver = receiverForVisit
  return () => {
    if (receiver === receiverForVisit) {
      receiver = null
    }
  }
}

export function presentDictationNotice(notice: DictationNotice, fallback?: () => void): boolean {
  if (!receiver) {
    fallback?.()
    return false
  }
  receiver.notify(notice)
  return true
}

export function currentDictationModal(): Receiver | null {
  return receiver
}
