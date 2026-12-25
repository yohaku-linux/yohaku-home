import { expect, it } from 'vitest'
import { assignHomeDraft, initialHomeOwner, resolveHomeSession } from './home-session'

it('keeps a pending launch and a cleared chat bound to the selected owner', () => {
  const pending = { owner: 'host-a/bot', id: 'first', fresh: true }
  expect(resolveHomeSession('host-b/bot', pending, [])).toBeNull()
  expect(resolveHomeSession('host-a/bot', pending, [])).toBe('first')
  const rows = [{ chatId: 'first', liveSessionId: 'next' }]
  expect(resolveHomeSession('host-a/bot', pending, rows)).toBe('next')
  expect(resolveHomeSession('host-a/bot', { ...pending, fresh: false }, [])).toBeNull()
})

it('keeps unassigned text until an explicit destination has space for it', () => {
  const drafts = { '': 'pending', a: 'existing' }
  expect(initialHomeOwner(drafts, 'a')).toBe('')
  expect(assignHomeDraft(drafts, 'a')).toEqual({ '': 'pending', a: 'existing' })
  expect(assignHomeDraft(drafts, 'b')).toEqual({ '': '', a: 'existing', b: 'pending' })
})
