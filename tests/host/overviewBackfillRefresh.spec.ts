import assert from 'node:assert/strict'
import {test} from 'vitest'
import {materializedSessionOf} from '../../src/host/overviewCorpus'
import {boot, call, dayOf, pageOf, recordOf, summaryOf, timelineOf} from './helpers/overview'

test('inline backfill materializations populate the first overview and refresh without a Harness projection cache', async () => {
  const identity = {path: '/logs/inline', sizeBytes: 10, mtimeMs: 5}
  const h = await boot({records: [recordOf('inline')], persistence: {stat: async () => ({header: {id: 'inline'}, location: {path: identity.path}, sizeBytes: identity.sizeBytes})}, noColdFaces: true})
  const saveFold = (tokens: number, version: number): void => {
    h.state.cachedSessions.set(
      'inline',
      materializedSessionOf('inline', {id: 'inline', createdAt: 1, cwd: '/repo/inline'}, 'cached', {
        asOfSeq: version,
        values: {contextTimeline: timelineOf({total: tokens, turns: version}), contextActivity: {days: {'2026-11-01': dayOf(tokens, 1, {turns: version})}}},
      }),
    )
    h.state.cachedIdentities.set('inline', identity)
    h.state.captureIdentities.set('inline', identity)
    h.state.foldedVersion = version
    h.state.foldedIds = ['inline']
    h.state.workerFoldedIds = []
  }
  try {
    saveFold(10, 1)
    assert.equal(summaryOf(await call(h, {part: 'summary'})).tokens, 10)
    saveFold(20, 2)
    assert.equal(summaryOf(await call(h, {part: 'summary'})).tokens, 20)
    assert.equal(pageOf(await call(h, {part: 'page'})).items[0].turns, 2)
    assert.deepEqual(h.calls.cached, [])
  } finally {
    await h.dispose()
  }
})
