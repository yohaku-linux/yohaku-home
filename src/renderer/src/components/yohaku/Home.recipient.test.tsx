// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Bot } from '../../../../shared/bot-types'
import { useAppStore } from '@/store/index'
import { makeWorktree } from '@/store/slices/worktrees/worktree.test-fixture'
import { registerSettingsLeaveGuard } from '../settings/page/settings-leave-guard'
import { activateAndRevealWorkspace } from '@/lib/workspace/activation/worktree-activation'
import { TooltipProvider } from '@/components/ui/tooltip'
import {
  getDefaultSettings,
  getDefaultVoiceSettings
} from '../../../../shared/orca-profiles/constants'
import { createDictationTranscriptDelivery } from '../dictation/dictation-transcript-delivery'
import { captureInsertionTarget } from '../dictation/dictation-insertion-target'
import { DICTATION_CONTROL_EVENT } from '../dictation/dictation-control-events'
import {
  readNativeChatDraftCache,
  writeNativeChatDraftCache
} from '../native-chat/drafts/native-chat-draft-views'
import { structuredAgentSessionDraftScopeKey } from '../native-chat/drafts/native-chat-draft-scope'
import HomeSurface from './Home'
import { presentDictationNotice } from '../dictation/dictation-modal-notice'
import { openVoiceSettings } from '../dictation/dictation-toasts'
import { startBotSession } from '@/lib/bot-catalog'
import {
  EmbeddedComposerHint,
  availablePromptSuggestion
} from '../native-chat/composer/editor/embedded-composer-context'
import { useContext } from 'react'
import { botKey } from './home-session'

const catalog = vi.hoisted(() => ({
  bots: Array<Pick<Bot, 'hostId' | 'id' | 'name' | 'agent'>>()
}))
vi.mock('@/lib/bot-catalog', () => ({
  useBots: () => catalog.bots,
  startBotSession: vi.fn(async () => 'thread')
}))
vi.mock('../bots/use-bot-chat-tree', () => ({
  useBotChatTree: () => ({
    chats: catalog.bots.length ? [{ chatId: 'thread', title: 'Earlier', live: 'idle' }] : [],
    state: 'ready'
  })
}))
vi.mock('../bots/use-bot-agent-choices', () => ({
  useBotAgentMenu: () => ({ choices: ['codex', 'claude'] })
}))
vi.mock('../bots/items/use-bot-items', () => ({ useBotItems: () => ({ read: null }) }))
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
      <button onClick={onClose}>Cancel creation</button>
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
    fireEvent.click(screen.getByLabelText('設定'))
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
    expect(screen.getByLabelText('メッセージ')).toHaveProperty('value', 'private draft')
    fireEvent.change(recipient, { target: { value: botKey(a) } })
    expect(screen.getByLabelText('メッセージ')).toHaveProperty('value', '')
  }
)

it('keeps the composer and recipient while settings replace the chat surface', () => {
  const bot = { hostId: 'local', id: 'sample', name: 'Sample', agent: 'codex' } as const
  catalog.bots = [bot]
  render(<Home open close={() => {}} navigate={() => {}} />)
  const input = screen.getByLabelText('メッセージ')
  fireEvent.change(input, { target: { value: 'keep this' } })
  expect(screen.queryByText('プラグイン')).toBeNull()
  fireEvent.click(screen.getByLabelText('設定'))
  expect(screen.getByText('Bot の管理')).toBeTruthy()
  expect(screen.getByText('ワークスペース')).toBeTruthy()
  expect(screen.getByText('作業状況')).toBeTruthy()
  fireEvent.keyDown(screen.getByText('チャットに戻る'), { key: 'Escape' })
  expect(screen.queryByText('プラグイン')).toBeNull()
  expect(screen.getByLabelText('Bot を選択')).toHaveProperty('value', botKey(bot))
  expect(input).toHaveProperty('value', 'keep this')
})

vi.mock('@/lib/workspace/activation/worktree-activation', () => ({
  activateAndRevealWorkspace: vi.fn()
}))
vi.mock('../native-chat/NativeChatView', () => ({
  default: function Chat({ sessionId }: { sessionId: string }) {
    const hint = useContext(EmbeddedComposerHint)
    return (
      <div data-hint={hint} data-suggestion={availablePromptSuggestion(hint, 'hidden completion')}>
        Session {sessionId}
      </div>
    )
  }
}))
vi.mock('../native-chat/session/status/structured-agent-session-status-hooks', () => ({
  useStructuredAgentSessionActiveAgent: () => null
}))

it('waits for discard before activating a workspace from settings', async () => {
  const { activeView, worktreesByRepo } = useAppStore.getState()
  const row = makeWorktree({
    id: 'tree',
    repoId: 'repo',
    hostId: 'local',
    displayName: 'Destination'
  })
  useAppStore.setState({ activeView: 'settings', worktreesByRepo: { repo: [row] } })
  const confirm = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  const unregister = registerSettingsLeaveGuard(confirm)
  const navigate = vi.fn()
  try {
    render(<Home open close={() => {}} navigate={navigate} />)
    for (const approved of [false, true]) {
      fireEvent.click(screen.getByLabelText('設定'))
      await act(async () => {
        fireEvent.click(screen.getByText('Destination'))
      })
      expect(navigate).toHaveBeenCalledTimes(approved ? 2 : 1)
      expect(confirm).toHaveBeenCalledTimes(approved ? 2 : 1)
      expect(activateAndRevealWorkspace).toHaveBeenCalledTimes(approved ? 1 : 0)
    }
    expect(activateAndRevealWorkspace).toHaveBeenCalledWith('tree', { executionHostId: 'local' })
  } finally {
    unregister()
    useAppStore.setState({ activeView, worktreesByRepo })
  }
})

it('resumes the same thread, draft and AI after cancelling creation while disconnected', async () => {
  const bot = { hostId: 'local', id: 'sample', name: 'Sample', agent: 'codex' } as const
  catalog.bots = [bot]
  const home = () => <Home open close={() => {}} navigate={() => {}} />
  const view = render(home())
  fireEvent.change(screen.getByLabelText('メッセージ'), { target: { value: 'pending' } })
  fireEvent.change(screen.getByLabelText('AI を選択'), { target: { value: 'claude' } })
  fireEvent.click(screen.getByLabelText('最近のチャット'))
  fireEvent.click(screen.getByText('Earlier'))
  await screen.findByText('Session thread')
  catalog.bots = []
  view.rerender(home())
  fireEvent.click(screen.getByLabelText('設定'))
  fireEvent.click(screen.getByText('Bot を追加'))
  fireEvent.click(screen.getByText('Cancel creation'))
  fireEvent.click(screen.getByText('チャットに戻る'))
  catalog.bots = [{ ...bot, id: 'other' }, bot]
  view.rerender(home())
  expect(screen.getByLabelText('Bot を選択')).toHaveProperty('value', botKey(bot))
  await screen.findByText('Session thread')
  fireEvent.click(screen.getByLabelText('新しいチャット'))
  expect(screen.getByLabelText('メッセージ')).toHaveProperty('value', 'pending')
  expect(screen.getByLabelText('AI を選択')).toHaveProperty('value', 'claude')
})

it('routes dictation to the focused draft and refuses a late transcript after switching bots', async () => {
  const { settings, dictationState } = useAppStore.getState()
  const bot = { hostId: 'local', id: 'one', name: 'One', agent: 'codex' } as const
  const other = { ...bot, id: 'two', name: 'Two' }
  catalog.bots = [bot, other]
  const control = vi.fn()
  document.addEventListener(DICTATION_CONTROL_EVENT, control)
  try {
    useAppStore.setState({
      settings: {
        ...(settings ?? getDefaultSettings('fixture')),
        voice: {
          ...getDefaultVoiceSettings(),
          enabled: true,
          sttModel: 'fixture',
          dictationMode: 'toggle'
        }
      },
      dictationState: 'idle'
    })
    render(
      <TooltipProvider>
        <Home open close={() => {}} navigate={() => {}} />
      </TooltipProvider>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Start dictation' }))
    expect(control).toHaveBeenCalledWith(expect.objectContaining({ detail: 'toggle' }))
    const target = captureInsertionTarget()
    if (!target) {
      throw new Error('missing input')
    }
    const deliver = createDictationTranscriptDelivery()
    await act(async () => {
      deliver('spoken words', target)
      expect(await deliver.settled()).toBe(true)
    })
    expect(screen.getByLabelText('メッセージ')).toHaveProperty('value', 'spoken words')
    fireEvent.change(screen.getByLabelText('Bot を選択'), { target: { value: botKey(other) } })
    await act(async () => {
      deliver('前半', target)
      // A retry can finish before the previous insertion's promise resolves.
      const tail = deliver.retryRemainder('spoken words前半前半後半')
      expect(tail.text).toBe('前半後半')
      deliver(tail.text, target)
      expect(await deliver.settled()).toBe(false)
      expect(deliver.retryRemainder('spoken words前半前半後半').text).toBe('')
      const next = createDictationTranscriptDelivery()
      next('前半', target)
      expect(await next.settled()).toBe(false)
      expect(next.retryRemainder('前半後半').text).toBe('後半')
      expect(next.landedText()).toBe('')
    })
    expect(deliver.landedText()).toBe('spoken words')
    expect(screen.getByDisplayValue('前半前半後半')).toHaveProperty('readOnly', true)
    expect(screen.getByDisplayValue('前半')).toHaveProperty('readOnly', true)
    expect(screen.getByLabelText('メッセージ')).toHaveProperty('value', '')
  } finally {
    document.removeEventListener(DICTATION_CONTROL_EVENT, control)
    useAppStore.setState({ settings, dictationState })
  }
})

vi.mock('../native-chat/drafts/native-chat-composer-draft-load', () => ({
  hydrateNativeChatComposerDrafts: async () => {}
}))
it('keeps both drafts when the bot reuses an empty session with unsent text', async () => {
  const scope = structuredAgentSessionDraftScopeKey('thread')
  catalog.bots = [{ hostId: 'local', id: 'sample', name: 'Sample', agent: 'codex' }]
  writeNativeChatDraftCache(scope, 'earlier draft', { unsaved: true })
  try {
    render(<Home open close={() => {}} navigate={() => {}} />)
    fireEvent.change(screen.getByLabelText('メッセージ'), { target: { value: 'new draft' } })
    fireEvent.click(screen.getByLabelText('権限を選択'))
    await screen.findByText('Session thread')
    expect(readNativeChatDraftCache(scope)).toBe('earlier draft')
    expect(screen.getByRole('alert').textContent).toContain('新しいチャット')
    fireEvent.click(screen.getByLabelText('新しいチャット'))
    expect(screen.getByLabelText('メッセージ')).toHaveProperty('value', 'new draft')
  } finally {
    writeNativeChatDraftCache(scope, '')
  }
})

function Home(props: React.ComponentProps<typeof HomeSurface>) {
  return (
    <TooltipProvider>
      <HomeSurface {...props} />
    </TooltipProvider>
  )
}

it('keeps the bot hint without a completion while regular chat keeps suggestions', async () => {
  catalog.bots = [{ hostId: 'local', id: 'a', name: 'Alpha', agent: 'codex' }]
  render(<Home open close={() => {}} navigate={() => {}} />)
  fireEvent.click(screen.getByLabelText('最近のチャット'))
  fireEvent.click(screen.getByText('Earlier'))
  const chat = await screen.findByText('Session thread')
  expect(chat.getAttribute('data-hint')).toBe('Alphaに聞いてみる')
  expect(chat.hasAttribute('data-suggestion')).toBe(false)
  expect(availablePromptSuggestion(null, 'visible completion')).toBe('visible completion')
})

it('ends IME ownership when a disconnected bot replaces the composing textarea', async () => {
  const bot = { hostId: 'local', id: 'one', name: 'One', agent: 'codex' } as const
  catalog.bots = [bot]
  const home = () => <Home open close={() => {}} navigate={() => {}} />
  const view = render(home())
  vi.mocked(startBotSession).mockClear().mockRejectedValueOnce(new Error('offline test'))
  const initial = screen.getByLabelText('メッセージ')
  fireEvent.compositionStart(initial)
  fireEvent.change(initial, { target: { value: '変換中' } })
  fireEvent.keyDown(initial, { key: 'Enter' })
  expect(startBotSession).not.toHaveBeenCalled()
  catalog.bots = []
  view.rerender(home())
  expect(initial.isConnected).toBe(false)
  catalog.bots = [bot]
  view.rerender(home())
  const next = screen.getByLabelText('メッセージ')
  fireEvent.change(next, { target: { value: '再接続' } })
  await act(async () => {
    fireEvent.keyDown(next, { key: 'Enter' })
  })
  expect(startBotSession).toHaveBeenCalledTimes(1)
})

vi.mock('../dictation/dictation-toasts', () => ({ openVoiceSettings: vi.fn() }))

it('presents missing model, update and failure inside Home and routes to Voice settings', async () => {
  const { settings, dictationState } = useAppStore.getState()
  const navigate = vi.fn()
  catalog.bots = [{ hostId: 'local', id: 'one', name: 'One', agent: 'codex' }]
  try {
    useAppStore.setState({
      settings: {
        ...(settings ?? getDefaultSettings('fixture')),
        voice: { ...getDefaultVoiceSettings(), enabled: true, sttModel: '' }
      },
      dictationState: 'idle'
    })
    const view = render(<Home open close={() => {}} navigate={navigate} />)
    const input = screen.getByLabelText('メッセージ')
    fireEvent.change(input, { target: { value: 'keep' } })
    fireEvent.click(screen.getByRole('button', { name: 'Start dictation' }))
    expect(screen.getByRole('alert').textContent).toContain('未選択')
    expect(input).toHaveProperty('value', 'keep')
    fireEvent.click(screen.getByLabelText('最近のチャット'))
    fireEvent.click(screen.getByText('Earlier'))
    await screen.findByText('Session thread')
    act(() => {
      presentDictationNotice('updateModel')
    })
    expect(screen.getByRole('alert').textContent).toContain('更新')
    act(() => {
      presentDictationNotice('voiceFailed')
    })
    expect(screen.getByRole('alert').textContent).toContain('失敗')
    fireEvent.click(screen.getByText('音声設定を開く'))
    expect(navigate).toHaveBeenCalledOnce()
    expect(openVoiceSettings).toHaveBeenCalledOnce()
    view.unmount()
    expect(presentDictationNotice('voiceFailed')).toBe(false)
  } finally {
    useAppStore.setState({ settings, dictationState })
  }
})
