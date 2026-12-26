import {meetsBaseline, parseVersion} from '../shared/version'

export const COMPACT_THRESHOLD_RATIO = 0.8

export const COMPACT_HEADROOM_TOKENS = 65_536

export interface ContextReserve {
  threshold: number
  headroom: number
  output: number
  headroomStart?: number
}

function bootVersion(): string | undefined {
  const boot = (globalThis as {__DSH_BOOT__?: {release?: {version?: unknown}}}).__DSH_BOOT__
  return typeof boot?.release?.version === 'string' ? boot.release.version : undefined
}

export function reserveGeometry(window: number | undefined, maxOutputTokens: number | undefined, harnessVersion: string | undefined = bootVersion()): ContextReserve | undefined {
  if (window === undefined || !Number.isFinite(window) || window <= 0) return undefined
  const output = Math.min(maxOutputTokens !== undefined && Number.isFinite(maxOutputTokens) && maxOutputTokens > 0 ? maxOutputTokens : 0, window)
  const modern = harnessVersion !== undefined && parseVersion(harnessVersion) !== null && meetsBaseline(harnessVersion, '0.4.0-alpha.2')
  const headroom = modern ? 32_768 : COMPACT_HEADROOM_TOKENS
  const ratio = modern ? 0.9 : COMPACT_THRESHOLD_RATIO
  const pressureBudget = window - headroom - (modern ? 0 : output)
  if (pressureBudget <= 0) return undefined
  const threshold = Math.floor(Math.min(window * ratio, pressureBudget))
  return {threshold, headroom, output, ...(modern ? {headroomStart: pressureBudget} : {})}
}
