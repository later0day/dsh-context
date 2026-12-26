import { watchHistoryFaces } from '../../../src/client/historyPage'
import { asClientCtx, TestClientCtx } from './harness'

export function armHistoryFaces(remote: unknown): TestClientCtx {
  const ctx = new TestClientCtx()
  ctx.setService('remote', remote)
  ctx.setService('remote.session', {
    get page() {
      throw new Error('cannot get property "remote.session" without inject')
    },
  })
  watchHistoryFaces(asClientCtx(ctx))
  return ctx
}

export const historyEvent = (type: string, seq: number, data: unknown) => ({ type, seq, time: seq, data })

export function historyPageFace(events: unknown[], calls: unknown[] = [], envelope: (records: unknown[]) => unknown = r => ({ ok: true, value: { records: r } })) {
  return {
    page: (request: unknown) => {
      calls.push(request)
      return Promise.resolve(envelope(events.map(event => ({ type: 'event', event }))))
    },
  }
}
