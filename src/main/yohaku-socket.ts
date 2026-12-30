import { once } from 'node:events'
import { chmod, lstat, mkdir, realpath } from 'node:fs/promises'
import { createServer } from 'node:net'
import { dirname, isAbsolute, resolve } from 'node:path'

export type DesktopState = { botId: string; conversationId: string; answer: string; busy: boolean }
type Result = DesktopState | { error: string }

function parse(line: Buffer): string | undefined {
  const request: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(line))
  if (
    request &&
    typeof request === 'object' &&
    'v' in request &&
    request.v === 1 &&
    'op' in request
  ) {
    const count = Object.keys(request).length
    if (request.op === 'state' && count === 2) {
      return undefined
    }
    if (
      request.op === 'send' &&
      count === 3 &&
      'text' in request &&
      typeof request.text === 'string' &&
      request.text.trim()
    ) {
      return request.text
    }
  }
  throw new Error('invalid_request')
}

export async function listenDesktop(path: string, handle: (text?: string) => Promise<Result>) {
  const dir = dirname(path)
  if (!isAbsolute(path) || resolve(path) !== path || Buffer.byteLength(path) > 107) {
    throw new Error('invalid_path')
  }
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const stat = await lstat(dir)
  if (
    !stat.isDirectory() ||
    (await realpath(dir)) !== dir ||
    stat.uid !== process.getuid?.() ||
    (stat.mode & 0o777) !== 0o700
  ) {
    throw new Error('unsafe_directory')
  }
  let ready = false
  let active = false
  const server = createServer({ allowHalfOpen: true }, (socket) => {
    socket.on('error', () => socket.destroy())
    if (!ready) {
      socket.destroy()
      return
    }
    socket.setTimeout(10000, () => socket.destroy())
    const finish = (result: Result) => {
      socket.end(`${JSON.stringify({ v: 1, ok: !('error' in result), ...result })}\n`, () =>
        socket.destroy()
      )
    }
    const chunks: Buffer[] = []
    let size = 0
    socket.on('end', () => {
      if (!socket.isPaused()) {
        socket.destroy()
      }
    })
    socket.on('data', (chunk: Buffer) => {
      const end = chunk.indexOf(10)
      size += chunk.length
      if (size > 65536 || (end !== -1 && end !== chunk.length - 1)) {
        socket.pause()
        finish({ error: 'invalid_request' })
        return
      }
      chunks.push(chunk)
      if (end === -1) {
        return
      }
      socket.pause()
      if (active) {
        finish({ error: 'busy' })
        return
      }
      let text
      try {
        text = parse(Buffer.concat(chunks))
      } catch {
        finish({ error: 'invalid_request' })
        return
      }
      active = true
      void handle(text)
        .then(finish, () => finish({ error: 'unavailable' }))
        .finally(() => {
          active = false
        })
    })
  })
  server.maxConnections = 16
  server.on('error', () => console.warn('[Yohaku] desktop socket unavailable'))
  // Never unlink another listener, even if the address appears stale.
  server.listen(path)
  await once(server, 'listening')
  try {
    await chmod(path, 0o600)
    ready = true
  } catch (error) {
    server.close()
    throw error
  }
  return server
}
