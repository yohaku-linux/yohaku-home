import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import { listenDesktop } from './yohaku-socket'
import type { OrcaRuntimeService } from './runtime/orca-runtime'
import { runtimeBotChats, requireStructuredHost, botMessageBody } from './bots/bot-chat-session'
import { botChatReads } from './bots/bot-chat-reads'
import { botGroupCompletedReply } from '../shared/bots/bot-group'
import { mintAgentSessionOperationId } from './runtime/orchestration/mailbox/structured-pointer/structured-pointer-operation-id'
import { sendAgentTurn } from './runtime/orchestration/turn-delivery/send-agent-turn'

export async function startDesktop(runtime: OrcaRuntimeService, path: string, profile: string) {
  const pin = join(profile, 'yohaku-desktop-bot')
  let pending: { session: string; operationId: string } | undefined
  let last: { session: string; answer: string; updatedAt: number | undefined } | undefined
  const server = await listenDesktop(path, async (text) => {
    runtime.bots.assertEnabled()
    const bots = runtime.bots.list()
    const id = await readFile(pin, 'utf8').catch((error: unknown) => {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return null
      }
      throw error
    })
    const matches = bots.filter((b) => (id === null ? b.name === 'まんたすけ' : b.id === id))
    const bot = matches[0]
    if (matches.length !== 1 || !bot || bot.paused) {
      return { error: 'bot_unavailable' }
    }
    const botId = bot.id
    if (id === null) {
      await writeFile(pin, botId, { flag: 'wx', mode: 0o600 })
    }
    const host = await requireStructuredHost(runtime)
    return runtimeBotChats(runtime).withChat(botId, 'owner', async (conversationId) => {
      const status = host.readStatusSummary(conversationId)
      if (pending && pending.session !== conversationId) {
        pending = undefined
        return { error: 'conversation_changed' }
      }
      if (pending) {
        const { operationId } = pending
        const refused = new Set<string>()
        const replies = await botChatReads(runtime).turnItems(
          conversationId,
          [{ operationId }],
          undefined,
          undefined,
          refused
        )
        const rows = replies.get(operationId)?.items ?? []
        if (refused.has(operationId)) {
          pending = undefined
          return { error: 'refused' }
        }
        if (rows.some((row) => row.body.kind === 'turn' && row.body.state !== 'running')) {
          pending = undefined
          const answer = botGroupCompletedReply(rows)?.full
          if (!answer) {
            last = undefined
            return { error: 'no_reply' }
          }
          last = { session: conversationId, answer, updatedAt: status?.updatedAt }
        }
      }
      const busy = !!pending || status?.status === 'working' || status?.status === 'attention'
      if (text === undefined) {
        return {
          botId,
          conversationId,
          busy,
          answer: pending
            ? ''
            : last?.session === conversationId && last.updatedAt === status?.updatedAt
              ? last.answer
              : (status?.lastAssistantMessage ?? '')
        }
      }
      if (busy) {
        return { error: 'busy' }
      }
      const operationId = mintAgentSessionOperationId(Date.now())
      const outcome = await sendAgentTurn({
        kind: 'structured-session',
        host,
        sessionId: conversationId,
        callerKey: 'yohaku-desktop',
        admissionOnly: true,
        turn: {
          operationId,
          body: botMessageBody(text),
          personsMessage: true,
          delivery: 'queue',
          expectedRuntimeFence:
            host.deps.store.requireWritableRecord(conversationId).lease.runtimeFence
        }
      })
      if (outcome.kind === 'refused') {
        return { error: 'refused' }
      }
      pending = { session: conversationId, operationId }
      return { botId, conversationId, answer: '', busy: true }
    })
  })
  app.once('will-quit', () => server.close())
}
