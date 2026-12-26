import { createContext } from 'react'

// An embedded chat can supply a fixed hint instead of a completable suggestion.
export const EmbeddedComposerHint = createContext<string | null>(null)

export function availablePromptSuggestion(
  hint: string | null,
  suggestion?: string
): string | undefined {
  return hint === null ? suggestion : undefined
}
