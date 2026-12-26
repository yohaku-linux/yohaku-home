import type { Bot } from '../../../../shared/bot-types'
import type { BotChatTreeChat } from '../../../../shared/bots/bot-chat-tree'

export function botKey(bot: Pick<Bot, 'hostId' | 'id'>): string {
  return JSON.stringify([bot.hostId, bot.id])
}

export function resolveHomeSession(
  owner: string,
  selection: { owner: string; id: string; fresh?: boolean } | null,
  chats: readonly Pick<BotChatTreeChat, 'chatId' | 'liveSessionId' | 'run' | 'person' | 'homeOf'>[]
): string | null {
  if (!selection || selection.owner !== owner) {
    return null
  }
  const row = chats.find((chat) => chat.chatId === selection.id)
  if (!row) {
    return selection.fresh ? selection.id : null
  }
  if (row.run || row.person || row.homeOf) {
    return null
  }
  return row.liveSessionId ?? row.chatId
}

export function initialHomeOwner(drafts: Record<string, string>, first: string): string {
  return drafts[''] ? '' : first
}

export function assignHomeDraft(
  drafts: Record<string, string>,
  next: string
): Record<string, string> {
  if (!next || !drafts[''] || drafts[next]) {
    return drafts
  }
  return { ...drafts, '': '', [next]: drafts[''] }
}
