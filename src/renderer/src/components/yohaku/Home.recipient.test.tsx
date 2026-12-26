// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Bot } from '../../../../shared/bot-types'
import Home from './Home'
import { botKey } from './home-session'

const catalog = vi.hoisted(() => ({
  bots: Array<Pick<Bot, 'hostId' | 'id' | 'name' | 'agent'>>()
}))
vi.mock('@/lib/bot-catalog', () => ({ useBots: () => catalog.bots }))
vi.mock('../bots/use-bot-chat-tree', () => ({
  useBotChatTree: () => ({ chats: [], state: 'ready' })
}))
vi.mock('../bots/use-bot-agent-choices', () => ({
  useBotAgentMenu: () => ({ choices: ['codex'] })
}))
vi.mock('../bots/use-bot-activity', () => ({
  useBotActivity: () => ({ inProgress: [], completed: [] })
}))
vi.mock('../bots/BotAvatar', () => ({ BotAvatar: () => null }))
vi.mock('../bots/lazy-bot-dialogs', () => ({
  LazyBotCreationDialog: ({
    onImport,
    onCreated,
    onClose,
    mode
  }: {
    onImport: () => void
    onCreated?: () => void
    onClose: () => void
    mode: string
  }) => (
    <>
      <button onClick={onImport}>Import</button>
      <button
        onClick={() => {
          onClose()
          onCreated?.()
        }}
      >
        Finish {mode}
      </button>
    </>
  )
}))

afterEach(cleanup)
it.each(['new', 'import'])(
  'keeps a draft unassigned when another bot reconnects before %s completes',
  (mode) => {
    catalog.bots = []
    const app = <Home open close={() => {}} navigate={() => {}} />
    const view = render(app)
    const input = screen.getByLabelText('メッセージ')
    fireEvent.change(input, { target: { value: 'private draft' } })
    fireEvent.click(screen.getByText('設定を変える'))
    fireEvent.click(screen.getByText('Bot を追加'))
    if (mode === 'import') {
      fireEvent.click(screen.getByText('Import'))
    }
    const a: (typeof catalog.bots)[number] = { hostId: 'local', id: 'a', name: 'A', agent: 'codex' }
    const b = { ...a, id: 'b', name: 'B' }
    catalog.bots = [a]
    view.rerender(<Home open close={() => {}} navigate={() => {}} />)
    fireEvent.click(screen.getByText(`Finish ${mode}`))
    fireEvent.click(screen.getByText('チャットに戻る'))
    const recipient = screen.getByLabelText('Bot を選択')
    expect(recipient).toHaveProperty('value', '')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('alert').textContent).toContain('送信先')
    catalog.bots = [a, b]
    view.rerender(<Home open close={() => {}} navigate={() => {}} />)
    expect(recipient).toHaveProperty('value', '')
    fireEvent.change(recipient, { target: { value: botKey(b) } })
    expect(input).toHaveProperty('value', 'private draft')
    fireEvent.change(recipient, { target: { value: botKey(a) } })
    expect(input).toHaveProperty('value', '')
  }
)

it('keeps the composer and recipient while settings replace the chat surface', () => {
  const bot = { hostId: 'local', id: 'sample', name: 'Sample', agent: 'codex' } as const
  catalog.bots = [bot]
  render(<Home open close={() => {}} navigate={() => {}} />)
  const input = screen.getByLabelText('メッセージ')
  fireEvent.change(input, { target: { value: 'keep this' } })
  expect(screen.queryByText('プラグイン')).toBeNull()
  fireEvent.click(screen.getByText('設定を変える'))
  expect(screen.getByText('Bot の管理')).toBeTruthy()
  expect(screen.getByText('ワークスペース')).toBeTruthy()
  expect(screen.getByText('作業状況')).toBeTruthy()
  fireEvent.keyDown(screen.getByText('チャットに戻る'), { key: 'Escape' })
  expect(screen.queryByText('プラグイン')).toBeNull()
  expect(screen.getByLabelText('Bot を選択')).toHaveProperty('value', botKey(bot))
  expect(input).toHaveProperty('value', 'keep this')
})
