import { trimLandedOverlap } from './dictation-retry-overlap'
import { currentDictationModal } from './dictation-modal-notice'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { describeClipboardWriteFailure } from '@/lib/clipboard/clipboard-write-failure'
import { appendDictationText } from '../../../../shared/speech/dictation/dictation-transcript-spacing'
import { insertText, type DictationInsertionTarget } from './dictation-insertion-target'

let nextRecoveryId = 0

export type DictationTranscriptDelivery = ((
  text: string,
  target: DictationInsertionTarget | null
) => void) & {
  /** Everything this session has typed into its target so far. */
  landedText: () => string
  /** Exclude finals already delivered to the draft or its manual recovery surface. */
  retryRemainder: (transcript: string) => { text: string; matched: boolean }
  /** Waits for every final so far to land; false if any required recovery. */
  settled: () => Promise<boolean>
  /** What AI cleanup is holding back, or null when nothing is held. */
  held: () => string | null
  /** Stops holding: `text` (the cleaned words), else the held words as heard, lands once where they were going. */
  releaseHeld: (text?: string, fallback?: DictationInsertionTarget | null) => void
  /** Holds the finals that follow, as a retry of a failed session does while cleanup is on. */
  hold: () => void
}

/** One session's finals, inserted in order; misses go to the originating modal or the clipboard. With `hold`, finals wait for AI cleanup and land together. */
export function createDictationTranscriptDelivery(hold = false): DictationTranscriptDelivery {
  // Keep the originating surface across a retry, even if the user leaves it meanwhile.
  const recover = currentDictationModal()?.recover
  const recording = recover ? ++nextRecoveryId : 0
  let covered = ''
  let lastLanded = ''
  let allLanded = ''
  let missed = ''
  let queue = Promise.resolve()
  let holding = hold
  let held = ''
  let heldTarget: DictationInsertionTarget | null = null
  const insert = (text: string, target: DictationInsertionTarget | null): void => {
    // Count each queued final once, in source order even while an insertion is pending.
    if (recover) {
      covered = appendDictationText(covered, text)
    }
    queue = queue.then(async () => {
      const landed = target ? await insertText(text, target, lastLanded).catch(() => false) : false
      if (landed) {
        lastLanded = text
        allLanded = appendDictationText(allLanded, text)
        return
      }
      missed = appendDictationText(missed, text)
      if (recover) {
        recover(recording, text)
      } else {
        await copyMissedDictation(missed, target !== null)
      }
    })
  }
  const deliver = (text: string, target: DictationInsertionTarget | null): void => {
    // A shortcut can start before the editor gets focus. Keep those words together until finish.
    if (!holding && target && !held) {
      insert(text, target)
      return
    }
    held = appendDictationText(held, text)
    heldTarget = target
  }
  return Object.assign(deliver, {
    landedText: () => allLanded,
    retryRemainder: (transcript: string) => {
      // Cut only the first copy. A repeated phrase in the new tail is real speech.
      if (covered && transcript.startsWith(covered)) {
        return { text: transcript.slice(covered.length).trim(), matched: true }
      }
      return trimLandedOverlap(covered || allLanded, transcript)
    },
    settled: () => queue.then(() => missed === ''),
    held: () => (holding && held ? held : null),
    hold: (): void => {
      holding = true
      held = ''
    },
    releaseHeld: (text = held, fallback: DictationInsertionTarget | null = null): void => {
      if (!holding && !held) {
        return
      }
      held = ''
      holding = false
      if (text) {
        insert(text, heldTarget ?? fallback)
      }
    }
  })
}

async function copyMissedDictation(text: string, hadTarget: boolean): Promise<void> {
  // One toast per session's missed text, updated as more arrives.
  const id = 'dictation-missed-text'
  try {
    await window.api.ui.writeClipboardText(text)
  } catch (error) {
    toast.error(
      translate(
        'auto.components.dictation.dictation-transcript-delivery.lost',
        "Dictation couldn't be inserted or copied."
      ),
      { id, description: describeClipboardWriteFailure(error) }
    )
    return
  }
  toast.message(
    hadTarget
      ? translate(
          'auto.components.dictation.dictation-transcript-delivery.copiedAfterFailedInsert',
          "Dictation couldn't be inserted, so it was copied to the clipboard."
        )
      : translate(
          'auto.components.dictation.dictation-transcript-delivery.copiedWithoutTarget',
          'No text field was focused, so dictation was copied to the clipboard.'
        ),
    { id }
  )
}
