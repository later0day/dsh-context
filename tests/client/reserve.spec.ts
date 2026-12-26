// @vitest-environment node

import assert from 'node:assert/strict'
import {describe, test} from 'vitest'
import {COMPACT_HEADROOM_TOKENS, reserveGeometry} from '../../src/client/reserve'

describe('reserve', () => {
  function triggerAtOrLeftOfMasks(reserve: NonNullable<ReturnType<typeof reserveGeometry>>, window: number): boolean {
    return reserve.threshold <= window - reserve.output - reserve.headroom
  }

  describe('reserveGeometry', () => {
    test('Alpha.2 pressure uses its new defaults independently of the output reservation', () => {
      for (const version of ['0.4.0-alpha.2', '0.4.0-alpha.3', '0.4.0', '0.5.0']) {
        for (const output of [8_000, 256_000, 1_000_000]) {
          assert.deepEqual(reserveGeometry(1_000_000, output, version), {threshold: 900_000, headroom: 32_768, output, headroomStart: 967_232})
        }
      }
      assert.deepEqual(reserveGeometry(100_000, 80_000, '0.4.0-alpha.2'), {threshold: 67_232, headroom: 32_768, output: 80_000, headroomStart: 67_232})
      assert.equal(reserveGeometry(32_768, 0, '0.4.0-alpha.2'), undefined)
      assert.deepEqual(reserveGeometry(32_769, 0, '0.4.0-alpha.2'), {threshold: 1, headroom: 32_768, output: 0, headroomStart: 1})
    })

    test('older and unrecognized releases retain the legacy pressure policy', () => {
      for (const version of ['0.3.0-rc.5', '0.4.0-alpha.1', 'invalid']) {
        assert.deepEqual(reserveGeometry(1_000_000, 256_000, version), {threshold: 678_464, headroom: 65_536, output: 256_000})
      }
    })

    test('the real client boot release selects the running Host defaults', () => {
      const global = globalThis as {__DSH_BOOT__?: {release?: {version?: unknown}}}
      const previous = global.__DSH_BOOT__
      try {
        for (const boot of [{}, {release: {}}, {release: {version: 42}}]) {
          global.__DSH_BOOT__ = boot
          assert.equal(reserveGeometry(1_000_000, 256_000)?.threshold, 678_464)
        }
        global.__DSH_BOOT__ = {release: {version: '0.4.0-alpha.2'}}
        assert.equal(reserveGeometry(1_000_000, 256_000)?.threshold, 900_000)
      } finally {
        if (previous === undefined) delete global.__DSH_BOOT__
        else global.__DSH_BOOT__ = previous
      }
    })

    test('no positive window: no reserve', () => {
      assert.equal(reserveGeometry(undefined, 256_000), undefined)
      assert.equal(reserveGeometry(0, 256_000), undefined)
      assert.equal(reserveGeometry(-1_000, 256_000), undefined)
      assert.equal(reserveGeometry(Number.NaN, 256_000), undefined)
      assert.equal(reserveGeometry(Number.POSITIVE_INFINITY, 256_000), undefined)
    })

    test('the deepseek defaults bind the pressure budget when it is smaller; a small output cap leaves the ratio binding', () => {
      const reserve = reserveGeometry(1_000_000, 256_000)
      assert.deepEqual(reserve, {threshold: 678_464, headroom: COMPACT_HEADROOM_TOKENS, output: 256_000})
      assert.ok(triggerAtOrLeftOfMasks(reserve, 1_000_000))
      const ratio = reserveGeometry(1_000_000, 8_000)
      assert.deepEqual(ratio, {threshold: 800_000, headroom: COMPACT_HEADROOM_TOKENS, output: 8_000})
      assert.ok(triggerAtOrLeftOfMasks(ratio, 1_000_000))
    })

    test('an unknown, non-positive, or non-finite output cap reserves no output', () => {
      const expected = {threshold: 800_000, headroom: COMPACT_HEADROOM_TOKENS, output: 0}
      for (const cap of [undefined, 0, -8_000, Number.NaN, Number.POSITIVE_INFINITY] as const) assert.deepEqual(reserveGeometry(1_000_000, cap), expected, String(cap))
      assert.deepEqual(reserveGeometry(1_000_000, 'junk' as unknown as number), expected)
    })

    test('a window too small to hold the headroom reserves nothing, as dsh refuses that route', () => {
      assert.equal(reserveGeometry(65_536, 0), undefined)
      assert.equal(reserveGeometry(65_535, 0), undefined)
      assert.equal(reserveGeometry(1_000, 200), undefined)
      assert.equal(reserveGeometry(1_000, 1_000), undefined)
      assert.equal(reserveGeometry(1_000, 5_000), undefined)
      const tight = reserveGeometry(65_537, 0)
      assert.deepEqual(tight, {threshold: 1, headroom: COMPACT_HEADROOM_TOKENS, output: 0})
      assert.ok(triggerAtOrLeftOfMasks(tight, 65_537))
    })
  })
})
