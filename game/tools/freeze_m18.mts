// Freeze M18 baseline snapshot (size, cold-start timing, 6-scenario traces, and 6 AI traces).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { performance } from 'node:perf_hooks'
import { buildScenario3Data } from './release.mts'
import { createCampaign } from '../core/campaign.mts'
import { createSessionState, makeToken, resolveOwner } from '../ai/owner.mts'
import { planDecision } from '../ai/planner.mts'

function normalizeState(s: any) {
  const unitSummary: Record<string, any> = {}
  for (const id of Object.keys(s.units).sort()) {
    const u = s.units[id]
    if (u.hex || u.steps !== u.maxSteps || u.status) {
      unitSummary[id] = { hex: u.hex, steps: u.steps, status: u.status, done: u.done, isolated: u.isolated }
    }
  }
  return {
    rev: s.rev,
    turn: s.turn,
    phase: s.phase,
    vp: s.vp,
    liquidation: s.liquidation,
    cursor: s.cursor,
    seed: s.seed,
    outcome: s.outcome ? { winner: s.outcome.winner, reason: s.outcome.reason, clause: s.outcome.clause } : null,
    pending: s.pending ? { kind: s.pending.kind, side: s.pending.side, options: s.pending.options } : null,
    control: Object.keys(s.control).sort().reduce((acc: any, k) => { acc[k] = s.control[k]; return acc }, {}),
    forts: Object.keys(s.forts).sort().reduce((acc: any, k) => { acc[k] = s.forts[k]; return acc }, {}),
    supply: Object.keys(s.supply).sort().reduce((acc: any, k) => { acc[k] = s.supply[k]; return acc }, {}),
    ledgerCount: s.ledger.length,
    ledger: s.ledger.map((e: any) => e ? { id: e.id, turn: e.turn, side: e.side, delta: e.delta } : null),
    unitCount: Object.values(s.units).filter((u: any) => u.hex).length,
    units: unitSummary,
  }
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function measureColdStart(htmlPath: URL, runs = 10) {
  const html = readFileSync(htmlPath, 'utf8')
  const bytes = Buffer.byteLength(html, 'utf8')
  const match = html.match(/<script>([\s\S]*?)<\/script>/)
  if (!match) throw new Error('Script tag not found in huaihai.html')
  const script = match[1]
  const samples: number[] = []
  for (let i = 0; i < runs; i++) {
    const nodes: any = {}
    const storage = new Map<string, string>()
    const el = (id: string) => nodes[id] ??= {
      clientWidth: 1280, clientHeight: 720, style: {}, dataset: {}, value: '', innerHTML: '', textContent: '',
      hidden: false, open: false,
      classList: { toggle() {}, add() {}, remove() {}, contains() { return false } },
      setAttribute(k: string, v: string) { this[k] = v },
      getAttribute(k: string) { return this[k] ?? null },
      querySelectorAll() { return [] },
      querySelector() { return null },
      addEventListener() {},
      removeEventListener() {},
      showModal() { this.open = true },
      close() { this.open = false },
      click() {},
      setPointerCapture() {},
      getScreenCTM() { return { inverse() { return {} } } },
    }
    const ctx = {
      window: { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }) },
      structuredClone,
      Blob,
      URL: { createObjectURL: () => 'blob:bench', revokeObjectURL() {} },
      setTimeout: () => 0,
      clearTimeout() {},
      console: { warn() {}, log() {}, error() {} },
      document: { body: el('doc'), getElementById: el, createElement: el, querySelector: () => null, querySelectorAll: () => [], hidden: false },
      DOMPoint: class { x: number; y: number; constructor(x: number, y: number) { this.x = x; this.y = y } matrixTransform() { return this } },
      localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v) }, removeItem: (k: string) => { storage.delete(k) } },
    }
    const t0 = performance.now()
    runInNewContext(script, ctx)
    const t1 = performance.now()
    samples.push(Number((t1 - t0).toFixed(3)))
  }
  return { bytes, runs, samples, medianMs: Number(median(samples).toFixed(3)) }
}

function captureScenarioTrace(data: any, scenarioId: string, seed: number, maxSteps: number) {
  const g = createCampaign(data, [], scenarioId)
  let s = g.spec.hasOpening ? g.opening(seed) : g.start(seed)
  const steps: any[] = [{ step: 0, cmd: 'init', ok: true, error: null, state: normalizeState(s) }]
  let session = createSessionState('cpu', 'NONE', 'baseline-' + scenarioId)
  // Run deterministic AI steps + one intentional illegal command to freeze rejection reason.
  for (let i = 1; i <= maxSteps; i++) {
    const owner = resolveOwner(g, s, session)
    if (owner === 'finished' || owner === null) break
    if (owner === 'system') break
    const tok = makeToken(session, s, i)
    const prop = planDecision(g, s, session, tok, 'standard')
    if (!prop) break
    if (prop.decision.kind === 'passShared') {
      session.sharedDone[prop.actor] = true
      session.sessionRev++
      steps.push({ step: i, cmd: { type: 'passShared', actor: prop.actor }, ok: true, error: null, state: normalizeState(s) })
      continue
    }
    const cmd = prop.decision.command
    try {
      s = g.apply(s, { ...cmd, version: s.rev })
      if (s.phase !== 2) session.sharedDone = { KMT: false, PLA: false }
      steps.push({ step: i, cmd, ok: true, error: null, state: normalizeState(s) })
    } catch (err: any) {
      steps.push({ step: i, cmd, ok: false, error: String(err?.message ?? err), state: normalizeState(s) })
      break
    }
  }
  // Intentional illegal command check (stale version)
  let illegalError: string | null = null
  try {
    g.apply(s, { type: 'next', version: s.rev + 99 })
  } catch (err: any) {
    illegalError = String(err?.message ?? err)
  }
  return { scenarioId, seed, stepCount: steps.length - 1, illegalError, steps }
}

function captureAiTrace(data: any, humanSeat: 'PLA' | 'KMT', difficulty: 'easy' | 'standard' | 'hard', seed: number, maxSteps: number) {
  const g = createCampaign(data, [], 'scen_3')
  let s = g.start(seed)
  const session = createSessionState('cpu', humanSeat, 'ai-base-' + humanSeat + '-' + difficulty)
  session.difficulty = difficulty
  const decisions: any[] = []
  let issued = 0
  for (let i = 1; i <= maxSteps; i++) {
    const owner = resolveOwner(g, s, session)
    if (owner === 'finished' || owner === null || owner === 'system') break
    // Let baseline planner drive both seats deterministically while recording cursor & commands.
    const tok = makeToken(session, s, i)
    const prop = planDecision(g, s, session, tok, difficulty)
    if (!prop) break
    if (prop.decision.kind === 'passShared') {
      session.sharedDone[prop.actor] = true
      session.sessionRev++
      decisions.push({ i, actor: prop.actor, kind: 'passShared', cursor: s.cursor, seed: s.seed, plan: prop.reason?.plan ?? '' })
      continue
    }
    const cmd = prop.decision.command
    issued++
    s = g.apply(s, { ...cmd, version: s.rev })
    if (s.phase !== 2) session.sharedDone = { KMT: false, PLA: false }
    decisions.push({ i, actor: prop.actor, kind: cmd.type, cmd, cursor: s.cursor, seed: s.seed, rev: s.rev, vp: s.vp, plan: prop.reason?.plan ?? '' })
  }
  return { humanSeat, difficulty, seed, issued, finalRev: s.rev, finalCursor: s.cursor, finalVp: s.vp, outcome: s.outcome ? s.outcome.reason : null, decisions }
}

const data = buildScenario3Data()
const coldStart = measureColdStart(new URL('../huaihai.html', import.meta.url), 10)
const scenarios = ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'].map((sid, idx) =>
  captureScenarioTrace(data, sid, 1001 + idx, sid === 'scen_3' ? 40 : 20)
)
const aiTraces = (['PLA', 'KMT'] as const).flatMap(seat =>
  (['easy', 'standard', 'hard'] as const).map(diff =>
    captureAiTrace(data, seat, diff, 2026, 25)
  )
)

const baseline = {
  frozenAt: new Date().toISOString(),
  version: 'M18',
  coldStart,
  scenarios,
  aiTraces,
}

const outDir = new URL('../tests/fixtures/', import.meta.url)
mkdirSync(outDir, { recursive: true })
writeFileSync(new URL('m18_baseline.json', outDir), JSON.stringify(baseline, null, 2))
console.log(`Frozen M18 baseline: ${coldStart.bytes} bytes, median cold start ${coldStart.medianMs} ms, ${scenarios.length} scenarios, ${aiTraces.length} AI traces.`)
