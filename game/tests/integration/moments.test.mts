import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { buildScenario3Data, buildRelease } from '../../tools/release.mts'
import { createCampaign, exportSave } from '../../core/campaign.mts'
import { createSessionState, makeToken, resolveOwner } from '../../ai/owner.mts'
import { planDecision } from '../../ai/planner.mts'
import {
  entCreateBus,
  entObserveCommit,
  entExtractStepFacts,
  entDetectSupplyMoments,
  entDetectBattleMoments,
  entCreateBranchTracker,
  entDefaultSettings,
  entSaveSettings,
  entLoadSettings,
} from '../../ent/moments.mts'

const baseline = JSON.parse(readFileSync(new URL('../fixtures/m18_baseline.json', import.meta.url), 'utf8'))
const data = buildScenario3Data()
const releaseHtml = buildRelease()
const releaseScript = releaseHtml.match(/<script>([\s\S]*?)<\/script>/)![1]

function memStore() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v) },
    keys: () => [...m.keys()],
    size: () => [...m.values()].reduce((s, v) => s + v.length, 0),
  }
}

function normState(s: any) {
  return {
    rev: s.rev, turn: s.turn, phase: s.phase, vp: s.vp, liquidation: s.liquidation,
    cursor: s.cursor, seed: s.seed,
    outcome: s.outcome ? { winner: s.outcome.winner, reason: s.outcome.reason, clause: s.outcome.clause } : null,
    pending: s.pending ? { kind: s.pending.kind, side: s.pending.side, options: s.pending.options } : null,
    ledgerCount: s.ledger.length,
    unitCount: Object.values(s.units).filter((u: any) => u.hex).length,
  }
}

function bootMock(state: any, preStorage: Record<string, string> = {}) {
  const storage = new Map<string, string>(Object.entries(preStorage))
  let raw = exportSave(state)
  const nodes: any = {}
  const el = (id: string) => nodes[id] ??= {
    clientWidth: 1280, clientHeight: 720, style: {}, dataset: {}, value: '', innerHTML: '', textContent: '',
    hidden: false, open: false,
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false } },
    setAttribute(k: string, v: string) { this[k] = v },
    getAttribute(k: string) { return this[k] ?? null },
    querySelectorAll() { return [] },
    querySelector() { return null },
    addEventListener() {}, removeEventListener() {},
    showModal() { this.open = true }, close() { this.open = false },
    click() {}, setPointerCapture() {},
    getScreenCTM() { return { inverse() { return {} } } },
  }
  const ctx: any = {
    window: { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }) },
    structuredClone, Blob,
    URL: { createObjectURL: () => 'blob:t', revokeObjectURL() {} },
    setTimeout: () => 0, clearTimeout() {},
    console: { warn() {}, log() {}, error() {} },
    document: { body: el('doc'), getElementById: el, createElement: el, querySelector: () => null, querySelectorAll: () => [], hidden: false },
    DOMPoint: class { x: number; y: number; constructor(x: number, y: number) { this.x = x; this.y = y } matrixTransform() { return this } },
    localStorage: {
      getItem: (k: string) => k === 'huaihai.scen3.v2' ? raw : storage.get(k) ?? null,
      setItem: (k: string, v: string) => { if (k === 'huaihai.scen3.v2') raw = v; else storage.set(k, v) },
    },
  }
  runInNewContext(releaseScript, ctx)
  return { ctx, el, storage, raw: () => raw }
}

test('T.moments.rules', () => {
  // lobster-trace: hh.moments.rules
  // Compare all 6 scenarios against frozen M18 baseline across off / full-on / cues-off.
  for (const trace of baseline.scenarios) {
    for (const mode of ['off', 'on', 'no_cues'] as const) {
      const store = memStore()
      entSaveSettings(store, { enabled: mode !== 'off', cues: mode === 'on' })
      const cfg = entLoadSettings(store)
      const bus = entCreateBus({ enabled: cfg.enabled, cues: cfg.cues })
      const tracker = entCreateBranchTracker(store)
      bus.subscribe((b: any, a: any, c: any, m: any) => tracker.recordStep(data.map, b, a, c, m))

      const g = createCampaign(data, [], trace.scenarioId)
      let s = g.spec.hasOpening ? g.opening(trace.seed) : g.start(trace.seed)
      assert.deepEqual(normState(s), {
        rev: trace.steps[0].state.rev, turn: trace.steps[0].state.turn, phase: trace.steps[0].state.phase,
        vp: trace.steps[0].state.vp, liquidation: trace.steps[0].state.liquidation,
        cursor: trace.steps[0].state.cursor, seed: trace.steps[0].state.seed,
        outcome: trace.steps[0].state.outcome, pending: trace.steps[0].state.pending,
        ledgerCount: trace.steps[0].state.ledgerCount, unitCount: trace.steps[0].state.unitCount,
      })
      const session = createSessionState('cpu', 'NONE', 'cmp-' + trace.scenarioId)
      let executedSteps = 0
      for (let idx = 1; idx < trace.steps.length; idx++) {
        const expected = trace.steps[idx]
        if (expected.cmd.type === 'passShared') {
          session.sharedDone[expected.cmd.actor] = true
          continue
        }
        const before = s
        s = g.apply(s, { ...expected.cmd, version: s.rev })
        entObserveCommit(bus, before, s, expected.cmd, { source: 'live' })
        executedSteps++
        assert.deepEqual(normState(s), {
          rev: expected.state.rev, turn: expected.state.turn, phase: expected.state.phase,
          vp: expected.state.vp, liquidation: expected.state.liquidation,
          cursor: expected.state.cursor, seed: expected.state.seed,
          outcome: expected.state.outcome, pending: expected.state.pending,
          ledgerCount: expected.state.ledgerCount, unitCount: expected.state.unitCount,
        }, `${trace.scenarioId} mode=${mode} step=${idx}`)
      }
      let errMsg: string | null = null
      try { g.apply(s, { type: 'next', version: s.rev + 99 }) } catch (e: any) { errMsg = String(e.message) }
      assert.equal(errMsg, trace.illegalError)
      if (mode === 'off') assert.equal(bus.getStats().observerCalls, 0)
      else assert.equal(bus.getStats().observerCalls, executedSteps)
    }
  }
})

test('T.moments.ai', () => {
  // lobster-trace: hh.moments.ai
  // Verify all 6 frozen AI traces (PLA/KMT x easy/standard/hard) produce identical commands, cursors, and counts with observer active.
  for (const trace of baseline.aiTraces) {
    const store = memStore()
    const bus = entCreateBus({ enabled: true, cues: true })
    const tracker = entCreateBranchTracker(store)
    bus.subscribe((b: any, a: any, c: any, m: any) => tracker.recordStep(data.map, b, a, c, m))

    const g = createCampaign(data, [], 'scen_3')
    let s = g.start(trace.seed)
    const session = createSessionState('cpu', trace.humanSeat, 'ai-cmp-' + trace.humanSeat + '-' + trace.difficulty)
    session.difficulty = trace.difficulty
    let issued = 0
    for (let k = 0; k < trace.decisions.length; k++) {
      const exp = trace.decisions[k]
      const owner = resolveOwner(g, s, session)
      assert.equal(owner, exp.actor)
      const tok = makeToken(session, s, k + 1)
      const prop = planDecision(g, s, session, tok, trace.difficulty)!
      assert.ok(prop)
      if (prop.decision.kind === 'passShared') {
        assert.equal(exp.kind, 'passShared')
        session.sharedDone[prop.actor] = true
        session.sessionRev++
        continue
      }
      const cmd = prop.decision.command
      assert.equal(cmd.type, exp.kind)
      assert.deepEqual(cmd, exp.cmd)
      const before = s
      issued++
      s = g.apply(s, { ...cmd, version: s.rev })
      if (s.phase !== 2) session.sharedDone = { KMT: false, PLA: false }
      entObserveCommit(bus, before, s, cmd, { source: 'live', isAi: true })
      assert.equal(s.cursor, exp.cursor)
      assert.equal(s.seed, exp.seed)
      assert.equal(s.rev, exp.rev)
      assert.deepEqual(s.vp, exp.vp)
    }
    assert.equal(issued, trace.issued)
    assert.equal(s.rev, trace.finalRev)
    assert.equal(s.cursor, trace.finalCursor)
  }
})

test('T.moments.facts', () => {
  // lobster-trace: hh.moments.facts
  const g = createCampaign(data, [4], 'scen_3')
  const s = g.start(1)
  // Rejected command yields null
  assert.equal(entExtractStepFacts(data.map, s, s, { type: 'move' }, { rejected: true }), null)
  // Cancel yields null
  assert.equal(entExtractStepFacts(data.map, s, s, { type: 'cancel' }), null)
  // Pending defend (unsettled attack) yields null
  const pendingDef = structuredClone(s)
  pendingDef.pending = { kind: 'defend', side: 'KMT', to: '2810', ids: [] }
  assert.equal(entExtractStepFacts(data.map, s, pendingDef, { type: 'attack', to: '2810' }), null)
  // Legacy frame missing defenders marks evidenceComplete=false
  const afterDef = structuredClone(s)
  afterDef.rev = 2
  afterDef.last = { to: '2810', side: 'PLA', attack: 6, defense: 3, raw: 4, roll: 4, column: '2:1', result: '1/1' }
  const beforeDef = structuredClone(s)
  beforeDef.pending = { kind: 'defend', side: 'KMT', to: '2810', ids: ['SHEET1_PLA_R03C03'] }
  for (const u of Object.values(beforeDef.units) as any[]) if (u.hex === '2810') u.hex = null
  const f = entExtractStepFacts(data.map, beforeDef, afterDef, { type: 'defend' })
  assert.ok(f)
  assert.equal(f.evidenceComplete, false)
})

test('T.moments.supply', () => {
  // lobster-trace: hh.moments.supply
  const miniMap: any = {
    '2424': { id: '2424', col: 24, row: 24, water: false, source: false, n: { E: '0101' } },
    '0101': { id: '0101', col: 1, row: 1, water: false, source: false, n: { W: '2424', E: '0201' } },
    '0201': { id: '0201', col: 2, row: 1, water: false, source: false, n: { W: '0101', E: '0301' } },
    '0301': { id: '0301', col: 3, row: 1, water: false, source: false, n: { W: '0201' } },
  }
  const makeState = (isolated: boolean, blockerHex: string | null, unitHex = '0301', extraUnits: any = {}) => ({
    units: {
      hq: { id: 'hq', side: 'KMT', formation: '七兵团', type: 'hq', steps: 1, hex: unitHex, isolated },
      u1: { id: 'u1', side: 'KMT', formation: '七兵团', type: 'infantry', steps: 2, hex: unitHex, isolated },
      ...(blockerHex ? { b1: { id: 'b1', side: 'PLA', formation: '一纵', type: 'infantry', steps: 2, hex: blockerHex, isolated: false } } : {}),
      ...extraUnits,
    },
  })
  const baseFacts = { frameIndex: 1, turn: 1, opening: false, isUndo: false, paths: [], supplyChanges: [] }

  // 1) Open exit -> no encirclement
  const openRes = entDetectSupplyMoments(miniMap, makeState(true, null), makeState(true, null), baseFacts, {})
  assert.equal(openRes.moments.some((m: any) => m.type === 'encirclement'), false)

  // 2) Enemy blockade + all combat isolated + HQ present -> encirclement
  const encRes = entDetectSupplyMoments(miniMap, makeState(false, '0201'), makeState(true, '0201'), baseFacts, {})
  assert.ok(encRes.moments.some((m: any) => m.type === 'encirclement'))

  // 3) Partial isolation (one combat unit supplied) -> NOT encirclement
  const partialState = makeState(true, '0201', '0301', {
    u2: { id: 'u2', side: 'KMT', formation: '七兵团', type: 'infantry', steps: 2, hex: '0301', isolated: false },
  })
  const partialRes = entDetectSupplyMoments(miniMap, partialState, partialState, baseFacts, {})
  assert.equal(partialRes.moments.some((m: any) => m.type === 'encirclement'), false)

  // 4) Unit moves out -> breakout
  const moveOutFacts = { ...baseFacts, frameIndex: 2, paths: [{ id: 'u1', side: 'KMT', formation: '七兵团', path: ['0301', '0201'] }] }
  const brkRes = entDetectSupplyMoments(miniMap, makeState(true, '0201'), makeState(false, null, '0101'), moveOutFacts, encRes.nextEncircled)
  assert.ok(brkRes.moments.some((m: any) => m.type === 'breakout'))

  // 5) Friendly relief unit moves -> relief
  const reliefFacts = { ...baseFacts, frameIndex: 2, paths: [{ id: 'r1', side: 'KMT', formation: '二兵团', path: ['0101', '0201'] }] }
  const relRes = entDetectSupplyMoments(miniMap, makeState(true, '0201'), makeState(false, null, '0301'), reliefFacts, encRes.nextEncircled)
  assert.ok(relRes.moments.some((m: any) => m.type === 'relief'))

  // 6) Unknown cause -> supply_restored (no guessed credit)
  const unkRes = entDetectSupplyMoments(miniMap, makeState(true, '0201'), makeState(false, null, '0301'), { ...baseFacts, frameIndex: 2 }, encRes.nextEncircled)
  assert.ok(unkRes.moments.some((m: any) => m.type === 'supply_restored'))

  // 7) Raw internal SHEET IDs must not leak in supply moment detail copy
  const cleanRes = entDetectSupplyMoments(miniMap, makeState(false, null), makeState(true, '0201'), {
    ...baseFacts, frameIndex: 3,
    supplyChanges: [{ id: 'SHEET1_PLA_R02C09', name: '华野二纵', formation: 'SHEET1_PLA_R02C09', side: 'PLA', hex: '0301', fromIsolated: false, toIsolated: true }],
  }, {})
  assert.ok(cleanRes.moments.length > 0)
  assert.doesNotMatch(cleanRes.moments[0].detail, /SHEET\d+_/)
  assert.match(cleanRes.moments[0].detail, /华野二纵/)
})

test('T.moments.battle', () => {
  // lobster-trace: hh.moments.battle
  const map: any = { '2910': { id: '2910', town: true, name: '碾庄集' } }
  // Two flips + heavy + annihilation + underdog
  const facts: any = {
    frameIndex: 5, turn: 2, wasOpening: false, isUndo: false,
    controlChanges: [
      { hex: '2910', from: 'KMT', to: 'PLA', isTown: true, name: '碾庄集' },
      { hex: '2910', from: 'PLA', to: 'KMT', isTown: true, name: '碾庄集' },
    ],
    ledgerEntries: [
      { id: 'heavy:第七兵团', side: 'PLA', delta: 4, clause: '重创' },
      { id: 'annih:第七兵团', side: 'PLA', delta: 13, clause: '歼灭' },
    ],
    paths: [],
  }
  const active = { battleId: 'b1', startFrame: 4, hex: '2910', side: 'PLA', attack: 4, defense: 6, loss: { PLA: 1, KMT: 2 }, settled: true, attackers: [] }
  const list = entDetectBattleMoments(map, {}, {}, facts, active)
  assert.equal(list[0].type, 'annihilation')
  assert.ok(list.some((m: any) => m.type === 'heavy_damage'))
  assert.equal(list.filter((m: any) => m.type === 'town_capture').length, 2)
  assert.ok(list.some((m: any) => m.type === 'underdog_victory'))

  // Equal attack == defense must NOT emit underdog
  const eqActive = { ...active, attack: 6, defense: 6 }
  const eqList = entDetectBattleMoments(map, {}, {}, { ...facts, ledgerEntries: [], controlChanges: [] }, eqActive)
  assert.equal(eqList.some((m: any) => m.type === 'underdog_victory'), false)
})

test('T.moments.cue', () => {
  // lobster-trace: hh.moments.cue
  const g = createCampaign(data, [4], 'scen_3')
  const t = bootMock(g.start(1))
  assert.ok(t.el('momentCue'))
  assert.equal(t.el('momentCue').hidden, true)
  // Opening settings dialog and dismissing with Escape must not mutate save.
  const before = t.raw()
  t.el('careerBtn').onclick()
  assert.equal(t.el('entDialog').open, true)
  let prevented = false
  t.ctx.document.onkeydown({ key: 'Escape', preventDefault() { prevented = true } })
  assert.equal(prevented, true)
  assert.equal(t.el('entDialog').open, false)
  assert.equal(t.raw(), before)
})

test('T.moments.branch', () => {
  // lobster-trace: hh.moments.branch
  const store = memStore()
  const tracker = entCreateBranchTracker(store)
  tracker.startNew('scen_3')
  const before: any = { rev: 1, turn: 1, phase: 3, control: { '2310': 'KMT' }, units: {}, ledger: [] }
  const after: any = { rev: 2, turn: 1, phase: 3, control: { '2310': 'PLA' }, units: {}, ledger: [] }
  const r1 = tracker.recordStep(data.map, before, after, { type: 'move' }, { source: 'live' })
  assert.ok(r1.moments.some((m: any) => m.type === 'town_capture'))
  const oldBr = tracker.getCurrent().branchId
  // Undo rolls back moments and permanently flags hadUndo
  tracker.recordStep(data.map, after, before, { type: 'undo' }, { source: 'live' })
  assert.equal(tracker.getCurrent().hadUndo, true)
  assert.equal(tracker.getCurrent().moments.length, 0)
  assert.notEqual(tracker.getCurrent().branchId, oldBr)
  // Replay / load suppresses duplicate popup
  const matchId = tracker.getCurrent().matchId
  tracker.attachLoad(after, matchId)
  const r2 = tracker.recordStep(data.map, before, after, { type: 'move' }, { source: 'replay' })
  assert.equal(r2.merged, null)
})

test('T.moments.failure', () => {
  // lobster-trace: hh.moments.failure
  const warnings: string[] = []
  const bus = entCreateBus({ enabled: true, onWarn: (m: string) => warnings.push(m) })
  bus.subscribe(() => { throw new Error('boom') })
  const res = entObserveCommit(bus, { rev: 1 }, { rev: 2 }, { type: 'next' }, { source: 'live' })
  assert.equal(res.observed, true)
  assert.equal(res.failed, 1)
  assert.equal(warnings.length, 1)

  // Quota exceeded storage must return ok=false without throwing
  const fullStore = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError') } }
  const saved = entSaveSettings(fullStore, { enabled: false })
  assert.equal(saved.ok, false)
  // Core defaults remain usable
  assert.deepEqual(entLoadSettings(fullStore), entDefaultSettings())
})
