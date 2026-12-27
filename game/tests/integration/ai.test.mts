import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { createCampaign, exportSave } from '../../core/campaign.mts'
import { buildScenario3Data, buildRelease } from '../../tools/release.mts'
import {
  resolveOwner,
  createSessionState,
  makeToken,
  checkToken,
  canSubmit,
  publicView,
  stateFingerprint,
  createCpuEnvelope,
  parseCpuEnvelope,
  createCpuStorage,
} from '../../ai/owner.mts'
import { legalMoves, legalAttacks, legalField, legalReinforce } from '../../ai/legal.mts'
import { evaluateAttackDist, evaluatePosition, computeLiquidationRisk } from '../../ai/evaluate.mts'
import { STRATEGY_VERSION, planDecision, planBaselineB0, runAiLoop, benchmarkStrength } from '../../ai/planner.mts'

import { campaignPlan, defenseReply, searchProfile, attackOrder } from '../../ai/strategy.mts'
const d = buildScenario3Data()
const send = (g: any, s: any, type: string, args: any = {}) => g.apply(s, { ...args, type, version: s.rev })
const battleIds = ['SHEET1_PLA_R03C03', 'SHEET1_PLA_R03C04']
const guardId = 'SHEET2_KMT_R05C09'

function makeBattleState(g: any) {
  const s = g.start(7)
  s.phase = 3; s.combat = true; s.air = 0; s.forts = {}
  for (const u of g.list(s)) u.hex = null
  for (const id of battleIds) s.units[id].hex = '2809'
  s.units[guardId].hex = '2810'
  return s
}

function makeEmptyClean(g: any, phase = 3) {
  const s = g.start(11)
  s.phase = phase; s.combat = false; s.forts = {}; s.control = {}; s.air = 0
  s.events.mainForcePhobia = false; s.events.duYumingReplaced = true
  for (const u of g.list(s)) u.hex = null
  return s
}

test('T.ai.fair', () => {
  // lobster-trace: hh.ai.fair
  const gA = createCampaign(d, [1, 1, 1, 1, 1, 1], 'scen_3')
  const gB = createCampaign(d, [6, 6, 6, 6, 6, 6], 'scen_3')
  const sA = makeBattleState(gA)
  const sB = structuredClone(sA)
  sB.seed = 987654321
  sB.undo = structuredClone({ ...sA, rev: 0, undo: null })
  const rawBefore = exportSave(sA)
  const viewA = publicView(sA)
  const viewB = publicView(sB)
  assert.equal((viewA as any).seed, undefined)
  assert.equal((viewA as any).undo, undefined)
  assert.deepEqual(viewA, viewB)
  const sess = createSessionState('cpu', 'KMT', 'g-fair')
  const pA = planDecision(gA, sA, sess, makeToken(sess, sA, 1), 'standard')
  const pB = planDecision(gB, sB, sess, makeToken(sess, sB, 1), 'standard')
  assert.ok(pA && pB)
  assert.deepEqual(pA.decision, pB.decision)
  assert.deepEqual(pA.reason, pB.reason)
  assert.equal(exportSave(sA), rawBefore)
  assert.equal(sA.cursor, 0)
})

test('T.ai.owner', () => {
  // lobster-trace: hh.ai.owner
  const g = createCampaign(d, Array(40).fill(3), 'scen_3')
  // Human PLA vs CPU KMT
  const sessKmt = createSessionState('cpu', 'PLA', 'g-owner-1')
  const open = g.opening(1)
  assert.equal(resolveOwner(g, open, sessKmt), 'KMT')
  const kmtDmg = { ...structuredClone(open), opening: { stage: 'damage', due: ['64'], dice: [3, 4, 2, 1] } }
  assert.equal(resolveOwner(g, kmtDmg, sessKmt), 'KMT')
  const plaOpen = { ...structuredClone(open), opening: { stage: 'PLA', due: [], dice: [2, 2, 2, 2] } }
  assert.equal(resolveOwner(g, plaOpen, sessKmt), 'PLA')
  // Shared reinforcement phase: KMT first -> PLA second -> system next
  const reinf = g.start(2); reinf.phase = 2
  assert.equal(resolveOwner(g, reinf, sessKmt), 'KMT')
  const sessAfterKmt = { ...sessKmt, sharedDone: { KMT: true, PLA: false } }
  assert.equal(resolveOwner(g, reinf, sessAfterKmt), 'PLA')
  const sessAfterBoth = { ...sessKmt, sharedDone: { KMT: true, PLA: true } }
  assert.equal(resolveOwner(g, reinf, sessAfterBoth), 'system')
  // Pending overrides action-phase side (human must defend / assign loss even in CPU action phase).
  const bat = makeBattleState(g)
  bat.phase = 4
  bat.pending = { kind: 'defend', ids: [guardId], to: '2809', off: {}, side: 'PLA' }
  assert.equal(resolveOwner(g, bat, sessKmt), 'PLA')
  const loss = structuredClone(bat)
  loss.pending = { kind: 'loss', side: 'PLA', options: battleIds }
  assert.equal(resolveOwner(g, loss, sessKmt), 'PLA')
  // Swap roles: human KMT vs CPU PLA — KMT pending never acted on by CPU.
  const sessPla = createSessionState('cpu', 'KMT', 'g-owner-2')
  loss.pending = { kind: 'loss', side: 'KMT', options: [guardId] }
  assert.equal(resolveOwner(g, loss, sessPla), 'KMT')
  const end = g.start(3); end.outcome = { winner: 'DRAW', reason: 'vp' }
  assert.equal(resolveOwner(g, end, sessPla), 'finished')
})

test('T.ai.legal', () => {
  // lobster-trace: hh.ai.legal
  const g = createCampaign(d, [4, 2, 3], 'scen_3')
  const s = makeBattleState(g)
  s.combat = false
  const sess = createSessionState('cpu', 'KMT', 'g-legal')
  const staleTok = makeToken(sess, { ...s, rev: 99 }, 1)
  assert.equal(checkToken(staleTok, makeToken(sess, s, 1)), false)
  // Human cannot submit AI-locked commands (undo/cancel/reset) via CPU permission gate.
  assert.equal(canSubmit(g, s, sess, 'KMT', { type: 'undo', version: s.rev }), false)
  assert.equal(canSubmit(g, s, sess, 'KMT', { type: 'next', version: s.rev }), false)
  // Formation lock: once unit moved, same formation cannot attack.
  const a1 = s.units[battleIds[0]], a2 = s.units[battleIds[1]]
  const moved = send(g, s, 'move', { id: a1.id, path: ['2808'] })
  const combatState = send(g, moved, 'combat')
  assert.equal(legalAttacks(g, combatState, 'PLA').some(a => a.ids.includes(a2.id)), false)
  // KMT phase 4 cannot move.
  const k4 = makeEmptyClean(g, 4)
  k4.units[guardId].hex = '2810'
  assert.equal(legalMoves(g, k4, 'KMT').length, 0)
  // Illegal commands (wrong zone, over-stack) leave save and cursor untouched.
  const open = g.opening(1), rawBefore = exportSave(open)
  assert.throws(() => send(g, open, 'place', { id: d.ids.liuZhi, to: '2309' }))
  assert.equal(exportSave(open), rawBefore)
  // Accepted command replays identically with same seed/script.
  const s2 = makeBattleState(g)
  const tok = makeToken(sess, s2, 1)
  const prop = planDecision(g, s2, sess, tok, 'standard')!
  assert.equal(prop.decision.kind, 'command')
  const outA = g.apply(s2, prop.decision.command)
  const outB = g.apply(structuredClone(s2), prop.decision.command)
  assert.equal(exportSave(outA), exportSave(outB))
})

test('T.ai.setup', () => {
  // lobster-trace: hh.ai.setup
  // Four corps hit (dice 4,5,6,4): 148th Div must never be picked for initial damage.
  const g = createCampaign(d, [4, 5, 6, 4, ...Array(60).fill(3)], 'scen_3')
  const sess = createSessionState('cpu', 'PLA', 'g-setup')
  let s = g.opening(1)
  const sealKmt = planDecision(g, s, sess, makeToken(sess, s, 1), 'standard')!
  assert.equal(sealKmt.decision.kind, 'command')
  assert.equal(sealKmt.decision.command.type, 'seal')
  s = g.apply(s, sealKmt.decision.command)
  assert.equal(s.opening.stage, 'damage')
  assert.deepEqual(s.opening.due, ['25', '64', '100', '44'])
  for (let i = 0; i < 4; i++) {
    const p = planDecision(g, s, sess, makeToken(sess, s, i + 2), 'standard')!
    assert.equal(p.decision.kind, 'command')
    assert.equal(p.decision.command.type, 'assign')
    assert.notEqual(p.decision.command.id, d.ids.div148)
    s = g.apply(s, p.decision.command)
  }
  assert.equal(s.opening.stage, 'PLA')
  assert.equal(s.units[d.ids.div148].steps, d.units[d.ids.div148].steps)
  // PLA opening seal ensures 15 valid occupation markers.
  const sessPla = createSessionState('cpu', 'KMT', 'g-setup-pla')
  const plaSeal = planDecision(g, s, sessPla, makeToken(sessPla, s, 1), 'standard')!
  assert.equal(plaSeal.decision.command.type, 'seal')
  assert.equal(Object.keys(s.control).length, 15)
  // Insufficient replacements => no repair candidate.
  const re = g.start(3); re.phase = 2; re.replacements = 1
  assert.equal(legalReinforce(g, re, 'PLA').some(c => c.type === 'repair'), false)
  // Enemy-occupied Bengbu (2424) blocks normal KMT reinforce.
  const occ = g.start(4); occ.phase = 2
  for (const u of g.at(occ, '2424')) u.hex = null
  const pla = g.list(occ).find((u: any) => u.side === 'PLA' && u.hex)!
  pla.hex = '2424'
  assert.equal(legalReinforce(g, occ, 'KMT').some(c => c.type === 'reinforce'), false)
  // After airdrop lowers air points to 0, no further airdrop offered.
  const lg = g.start(5); lg.phase = 1; lg.air = 2
  const afterDrop = send(g, lg, 'airdrop', { formation: '第七兵团' })
  assert.equal(afterDrop.air, 0)
  const pDrop = planDecision(g, afterDrop, sess, makeToken(sess, afterDrop, 9), 'standard')!
  assert.notEqual(pDrop.decision.kind === 'command' && pDrop.decision.command.type, 'airdrop')
})

test('T.ai.formation', () => {
  // lobster-trace: hh.ai.formation
  const g = createCampaign(d, Array(20).fill(3), 'scen_3')
  const s = makeEmptyClean(g, 3)
  // Formation A (华野一纵): two units at 2809 threatening weak KMT at 2810 (high-EV joint attack)
  const a1 = s.units.SHEET1_PLA_R03C03, a2 = s.units.SHEET1_PLA_R03C04
  a1.hex = '2809'; a2.hex = '2809'; a1.done = false; a2.done = false; a1.mp = a1.move; a2.mp = a2.move
  // Formation B (华野九纵): can step onto uncontrolled town 2310 or 2016 safely
  const b1 = s.units.SHEET1_PLA_R00C05
  b1.hex = '2210'; b1.done = false; b1.mp = b1.move
  s.units.SHEET2_KMT_R05C09.hex = '2810'; s.units.SHEET2_KMT_R05C09.steps = 1; s.units.SHEET2_KMT_R05C09.defense = 1
  // Keep a KMT unit elsewhere so capturing town doesn't end game immediately.
  s.units.SHEET2_KMT_R04C06.hex = '2424'
  // Independent unit can act without locking formation A.
  const ind = g.list(s).find((u: any) => u.side === 'PLA' && u.independent && u.type === 'infantry')!
  ind.hex = '2015'; ind.done = false; ind.mp = ind.move
  const sess = createSessionState('cpu', 'KMT', 'g-form')
  const prop = planDecision(g, s, sess, makeToken(sess, s, 1), 'standard')!
  assert.equal(prop.decision.kind, 'command')
  assert.equal(prop.decision.command.type, 'move')
  assert.notEqual(prop.decision.command.id, a1.id)
  assert.notEqual(prop.decision.command.id, a2.id)
})

test('T.ai.score', () => {
  // lobster-trace: hh.ai.score
  const g = createCampaign(d, Array(20).fill(3), 'scen_3')
  // PLA can capture Bengbu (2424) for immediate win -> must take it before generic score.
  const sWin = makeEmptyClean(g, 3)
  const runner = sWin.units.SHEET1_PLA_R03C03
  runner.hex = '2324'; runner.mp = runner.move
  sWin.units.SHEET2_KMT_R04C06.hex = '2310'
  const sessPla = createSessionState('cpu', 'KMT', 'g-score-1')
  const winProp = planDecision(g, sWin, sessPla, makeToken(sessPla, sWin, 1), 'standard')!
  assert.equal(winProp.decision.kind, 'command')
  assert.equal(winProp.decision.command.type, 'move')
  assert.ok(winProp.decision.command.path.includes('2424'))
  // KMT must block immediate PLA threat on Bengbu (2424) when possible.
  const sBlk = makeEmptyClean(g, 6)
  const def = sBlk.units.SHEET2_KMT_R04C06
  def.hex = '2324'; def.mp = def.move
  sBlk.units.SHEET1_PLA_R03C03.hex = '2423'
  const sessKmt = createSessionState('cpu', 'PLA', 'g-score-2')
  const blkProp = planDecision(g, sBlk, sessKmt, makeToken(sessKmt, sBlk, 1), 'standard')!
  assert.equal(blkProp.decision.kind, 'command')
  assert.equal(blkProp.decision.command.type, 'move')
  assert.ok(blkProp.decision.command.path.includes('2424'))
  // Town scoring: Xuzhou +2, 3->4 valid towns +1, peripheral excluded, no double count after final_towns.
  const sTown = makeEmptyClean(g, 3)
  sTown.units.SHEET1_PLA_R03C03.hex = '2809'
  sTown.units.SHEET2_KMT_R04C06.hex = '2424'
  sTown.control = { '2310': 'PLA', '2603': 'PLA', '2905': 'PLA', '0002': 'PLA' } // Xuzhou + 2 valid + 1 peripheral
  assert.equal(g.breakdown(sTown).townBonus, 2)
  sTown.control['1104'] = 'PLA' // 3 valid
  assert.equal(g.breakdown(sTown).townBonus, 2)
  sTown.control['1605'] = 'PLA' // 4 valid => +1
  assert.equal(g.breakdown(sTown).townBonus, 3)
  const uBefore = evaluatePosition(g, sTown, 'PLA')
  sTown.ledger.push({ id: 'final_towns', turn: 1, side: 'PLA', delta: 3, clause: '淮通用胜利1.21' })
  sTown.vp.PLA += 3
  const uAfter = evaluatePosition(g, sTown, 'PLA')
  assert.ok(Math.abs(uBefore - uAfter) < 1e-9, 'final_towns must not be double counted')
  assert.ok(Math.abs(computeLiquidationRisk(1) - 1 / 36) < 1e-9)
})

test('T.ai.odds', () => {
  // lobster-trace: hh.ai.odds
  const g = createCampaign(d, Array(20).fill(3), 'scen_3')
  const s = makeBattleState(g)
  const cursorBefore = s.cursor
  const one = evaluateAttackDist(g, s, [battleIds[0]], '2810', {}, {})
  const two = evaluateAttackDist(g, s, battleIds, '2810', {}, {})
  assert.ok(Math.abs(one.avgAtkLoss - 5 / 6) < 1e-9, String(one.avgAtkLoss))
  assert.ok(Math.abs(one.avgDefLoss - 2 / 6) < 1e-9, String(one.avgDefLoss))
  assert.ok(Math.abs(one.retreatMarks - 2 / 6) < 1e-9, String(one.retreatMarks))
  assert.ok(Math.abs(two.avgAtkLoss - 4 / 6) < 1e-9, String(two.avgAtkLoss))
  assert.ok(Math.abs(two.avgDefLoss - 3 / 6) < 1e-9, String(two.avgDefLoss))
  assert.ok(Math.abs(two.retreatMarks - 4 / 6) < 1e-9, String(two.retreatMarks))
  assert.equal(s.cursor, cursorBefore)
})

test('T.ai.pending', () => {
  // lobster-trace: hh.ai.pending
  const g = createCampaign(d, Array(20).fill(3), 'scen_3')
  const s = makeBattleState(g)
  for (const aiFaction of ['PLA', 'KMT'] as const) {
    const human = aiFaction === 'PLA' ? 'KMT' : 'PLA'
    const sess = createSessionState('cpu', human, 'g-pend-' + aiFaction)
    const tok = (st: any) => makeToken(sess, st, 1)
    // 1. defend: defender must not cancel attacker's attack.
    const defS = structuredClone(s)
    defS.phase = aiFaction === 'PLA' ? 4 : 3
    defS.pending = { kind: 'defend', ids: aiFaction === 'PLA' ? [guardId] : battleIds, to: aiFaction === 'PLA' ? '2809' : '2810', off: {}, side: aiFaction }
    const pDef = planDecision(g, defS, sess, tok(defS), 'standard')!
    assert.equal(pDef.decision.kind, 'command')
    assert.equal(pDef.decision.command.type, 'defend')
    // 2. loss
    const lossS = structuredClone(s)
    lossS.battle = { to: '2810', side: 'PLA', queue: [{ ids: battleIds, remaining: 1, effect: {} }], defenders: [guardId], attackers: battleIds, origins: ['2809'] }
    lossS.pending = { kind: 'loss', side: aiFaction, options: aiFaction === 'PLA' ? battleIds : [guardId] }
    const pLoss = planDecision(g, lossS, sess, tok(lossS), 'standard')!
    assert.equal(pLoss.decision.command.type, 'choose')
    assert.ok(lossS.pending.options.includes(pLoss.decision.command.value))
    // 3. retreat
    const retS = structuredClone(lossS)
    retS.pending = { kind: 'retreat', side: aiFaction, options: ['2811', '2911'], ids: [guardId] }
    const pRet = planDecision(g, retS, sess, tok(retS), 'standard')!
    assert.ok(['2811', '2911'].includes(pRet.decision.command.value))
    // 4. evade
    const evS = structuredClone(lossS)
    evS.pending = { kind: 'evade', side: aiFaction, id: battleIds[0], options: ['2808', '2709'] }
    const pEv = planDecision(g, evS, sess, tok(evS), 'standard')!
    assert.ok(['2808', '2709'].includes(pEv.decision.command.value))
    // 5. advance (allows skip)
    const advS = structuredClone(lossS)
    advS.pending = { kind: 'advance', side: aiFaction, options: [battleIds[0], 'skip'] }
    const pAdv = planDecision(g, advS, sess, tok(advS), 'standard')!
    assert.ok(advS.pending.options.includes(pAdv.decision.command.value))
    // 6. reroll (allows stop)
    const rerS = structuredClone(lossS)
    rerS.pending = { kind: 'reroll', side: aiFaction, id: guardId, to: '2810', options: ['retry', 'stop'] }
    const pRer = planDecision(g, rerS, sess, tok(rerS), 'standard')!
    assert.ok(['retry', 'stop'].includes(pRer.decision.command.value))
    // Human pending stops AI.
    const humS = structuredClone(lossS)
    humS.pending = { kind: 'loss', side: human, options: [guardId] }
    assert.equal(planDecision(g, humS, sess, tok(humS), 'standard'), null)
  }
})

test('T.ai.session', () => {
  // lobster-trace: hh.ai.session
  const html = buildRelease()
  assert.ok(html.includes('id="opponentMode"'))
  assert.ok(html.includes('id="aiPanel"'))
  const backing = new Map<string, string>()
  const nodes: any = {}
  const el = (k: string) => nodes[k] ??= {
    value: k === 'scenarioSelect' ? 'scen_3' : 'human',
    clientWidth: 900, clientHeight: 650, style: {}, dataset: {}, innerHTML: '', textContent: '', hidden: false, disabled: false,
    classList: { toggle() {} }, setAttribute() {}, querySelectorAll() { return [] }, showModal() { this.open = true }, close() { this.open = false }, click() {},
  }
  const timers: Function[] = []
  const ctx: any = {
    Date: { now: () => 123 }, window: {}, structuredClone,
    setTimeout: (fn: Function) => { timers.push(fn); return timers.length },
    clearTimeout: () => {},
    localStorage: { getItem: (k: string) => backing.get(k) ?? null, setItem: (k: string, v: string) => backing.set(k, v) },
    document: { getElementById: el, body: el('doc'), title: '', oncontextmenu: null, onkeydown: null },
  }
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1], ctx)
  assert.equal(ctx.window.campaignApi.STRATEGY_VERSION, STRATEGY_VERSION)
  // Switch to CPU mode (human plays PLA, CPU plays KMT)
  el('opponentMode').value = 'cpu_kmt'
  el('opponentMode').onchange()
  assert.ok(el('aiPanel').hidden === false)
  const difficulty=el('aiDifficulty')
  const unchanged=JSON.parse(backing.get('huaihai.cpu.scen3.v1')!).state
  difficulty.value='hard';difficulty.onchange()
  const advanced=JSON.parse(backing.get('huaihai.cpu.scen3.v1')!)
  assert.equal(advanced.difficulty,'hard')
  assert.deepEqual(advanced.state,unchanged)
  // Single step executes exactly one command and stays paused.
  const revBefore = JSON.parse(backing.get('huaihai.cpu.scen3.v1')!).state.rev
  el('aiStep').onclick()
  const afterStep = JSON.parse(backing.get('huaihai.cpu.scen3.v1')!)
  assert.equal(afterStep.state.rev, revBefore + 1)
  assert.equal(afterStep.paused, true)
  // Right-click / Esc does not rollback committed state or advance AI.
  ctx.document.onkeydown({ key: 'Escape', isComposing: false, repeat: false, preventDefault() {} })
  assert.equal(JSON.parse(backing.get('huaihai.cpu.scen3.v1')!).state.rev, revBefore + 1)
  // Switching back to human restores 2-player mode.
  el('opponentMode').value = 'human'
  el('opponentMode').onchange()
  assert.equal(el('aiPanel').hidden, true)
  const g=createCampaign(d),shared=g.start(83)
  shared.phase=2
  backing.delete('huaihai.cpu.scen3.v1')
  backing.set('huaihai.scen3.v2',exportSave(shared))
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1],{...ctx,window:{}})
  el('opponentMode').value='cpu_pla';el('opponentMode').onchange()
  el('action').onclick({target:{closest:()=>({dataset:{action:'next'}})}})
  const passed=JSON.parse(backing.get('huaihai.cpu.scen3.v1')!)
  assert.equal(passed.state.phase,2)
  assert.equal(passed.sharedDone.KMT,true)
  assert.equal(passed.sharedDone.PLA,false)
  assert.equal(el('aiStep').disabled,false)
})

test('T.ai.resume', () => {
  // lobster-trace: hh.ai.resume
  const backing = new Map<string, string>()
  const rawDb = { getItem: (k: string) => backing.get(k) ?? null, setItem: (k: string, v: string) => backing.set(k, v) }
  const g = createCampaign(d, Array(200).fill(3), 'scen_3')
  const store = createCpuStorage(rawDb, g)
  // Legacy 2-player save stays 2-player (CPU slot empty).
  backing.set('huaihai.scen3.v2', exportSave(g.start(1)))
  assert.equal(store.load(), null)
  // Save & restore across opening, shared reinforcement, defend pending, loss pending, and end turn.
  const sess = createSessionState('cpu', 'PLA', 'g-res')
  const points = [
    g.opening(1),
    Object.assign(g.start(2), { phase: 2 }),
    Object.assign(makeBattleState(g), { pending: { kind: 'defend', ids: battleIds, to: '2810', off: {}, side: 'KMT' } }),
    Object.assign(makeBattleState(g), { battle: { to: '2810', side: 'PLA', queue: [{ ids: battleIds, remaining: 1, effect: {} }], defenders: [guardId], attackers: battleIds, origins: ['2809'] }, pending: { kind: 'loss', side: 'PLA', options: battleIds } }),
    Object.assign(g.start(3), { turn: 4, phase: 7, date: d.calendar[3] }),
  ]
  for (const st of points) {
    const env = createCpuEnvelope(st, sess)
    assert.equal(store.save(st, sess), true)
    const loaded = store.load()!
    assert.equal(loaded.session.mode, 'cpu')
    assert.equal(loaded.session.humanSeat, 'PLA')
    assert.equal(loaded.session.paused, true) // reload defaults to paused per design 3.2
    assert.equal(loaded.state.cursor, st.cursor)
    assert.equal(exportSave(loaded.state), exportSave(st))
    assert.equal(parseCpuEnvelope(env, g).strategyVersion, STRATEGY_VERSION)
  }
})

test('T.ai.progress', () => {
  // lobster-trace: hh.ai.progress
  const g = createCampaign(d, Array(120).fill(3), 'scen_3')
  // Empty board normal phase => legal next (no hang).
  const sEmpty = makeEmptyClean(g, 3)
  sEmpty.units.SHEET1_PLA_R03C03.hex = '2809'; sEmpty.units.SHEET1_PLA_R03C03.done = true
  sEmpty.units.SHEET2_KMT_R04C06.hex = '2424'
  const sess = createSessionState('cpu', 'KMT', 'g-prog')
  const pEnd = planDecision(g, sEmpty, sess, makeToken(sess, sEmpty, 1), 'standard')!
  assert.equal(pEnd.decision.kind, 'command')
  assert.equal(pEnd.decision.command.type, 'next')
  // Corrupt empty pending options => returns null (pause for takeover), never skips silently.
  const bad = makeBattleState(g)
  bad.pending = { kind: 'loss', side: 'PLA', options: [] }
  assert.equal(planDecision(g, bad, sess, makeToken(sess, bad, 1), 'standard'), null)
  // Cycle / duplicate fingerprint detection halts runAiLoop safely.
  const fpA = stateFingerprint(sEmpty)
  const fpB = stateFingerprint({ ...sEmpty, rev: 99, log: ['diff'], seed: 999 })
  assert.equal(fpA, fpB)
  // Finished state => null.
  const done = makeEmptyClean(g, 3); done.outcome = { winner: 'DRAW', reason: 'vp' }
  assert.equal(planDecision(g, done, sess, makeToken(sess, done, 1), 'standard'), null)
  // Budget-limited loop stops cleanly within maxSteps.
  const loop = runAiLoop(g, g.opening(1), createSessionState('cpu', 'none' as any, 'g-loop'), { maxSteps: 10, maxNodes: 50 })
  assert.ok(loop.steps <= 10)
  assert.ok(loop.haltedReason)
})

test('T.ai.strength', () => {
  // lobster-trace: hh.ai.strength
  // Deterministic paired swap-side benchmark on held-out seeds against fixed baseline B0.
  const res = benchmarkStrength(d, createCampaign, [1001, 1002, 1003, 1004], 'standard', { maxSteps: 450, maxNodes: 120 })
  assert.equal(res.games.length, 8) // 4 seeds × 2 swapped sides
  assert.equal(res.illegalCommands, 0)
  assert.equal(res.stalledGames, 0)
  assert.equal(res.games.every(x => Boolean(x.outcome?.winner)), true)
  assert.ok(res.p50Ms >= 0 && res.p95Ms >= res.p50Ms)
  // Confirm B0 also works directly as a valid planner.
  const g = createCampaign(d, Array(20).fill(3), 'scen_3')
  const s = makeBattleState(g)
  const b0 = planBaselineB0(g, s, createSessionState('cpu', 'KMT', 'g-b0'), makeToken(createSessionState('cpu', 'KMT', 'g-b0'), s, 1))
  assert.ok(b0)
})

test('T.strategy.plan',()=>{
  // lobster-trace: hh.strategy.plan
  const g=createCampaign(d), s=makeBattleState(g)
  s.events.mainForcePhobia=false
  s.units[guardId].isolated=true
  const red=campaignPlan(g,publicView(s),'PLA')
  assert.equal(red.target,'2810')
  assert.match(red.goal,/围/)
  assert.ok(red.block)
  const blue=campaignPlan(g,publicView(s),'KMT')
  assert.match(blue.goal,/解围/)
  s.units[guardId].isolated=false
  assert.match(campaignPlan(g,publicView(s),'KMT').goal,/交通/)
  s.turn=s.maxTurns||4
  assert.match(campaignPlan(g,publicView(s),'PLA').goal,/抢分/)
})
test('T.strategy.maneuver',()=>{
  // lobster-trace: hh.strategy.maneuver
  const g=createCampaign(d),s=makeEmptyClean(g,3)
  const sess=createSessionState('cpu','KMT','m16')
  s.units[battleIds[0]].hex='2809';s.units[battleIds[1]].hex='2322';s.units[guardId].hex='2310'
  const moved=send(g,s,'move',{id:battleIds[0],path:['2808']})
  assert.equal(moved.moving,battleIds[0])
  for(const level of ['easy','standard','hard']){
    const p=planDecision(g,moved,sess,makeToken(sess,moved,1),level)!
    assert.equal(p.decision.command.id,battleIds[1])
    assert.equal(p.decision.command.path.at(-1),'2424')
    assert.equal(g.apply(moved,p.decision.command).outcome.winner,'PLA')
  }
})
test('T.strategy.response',()=>{
  // lobster-trace: hh.strategy.response
  const team=(score:number,to:string,ids:string[])=>({cmd:{to,ids,support:[]},ev:score,score})
  const pairs=[team(1,'A',['1','2']),team(.8,'A',['1']),team(.7,'B',['2'])]
  assert.equal(attackOrder(pairs,0,false)[0],pairs[0])
  assert.equal(attackOrder(pairs,0,true)[0],pairs[1])
  const g=createCampaign(d,[6]),s=makeBattleState(g)
  s.units.SHEET2_KMT_R04C00.hex='2710';s.air=4
  const pending=send(g,s,'attack',{ids:battleIds,to:'2810'})
  const view=publicView(pending),p=view.pending
  const reply=defenseReply(g,view,p)
  const base=evaluateAttackDist(g,view,p.ids,p.to,p.off)
  assert.ok(evaluateAttackDist(g,view,p.ids,p.to,p.off,reply).ev<base.ev)
  const sess=createSessionState('cpu','PLA','m16')
  const tok=makeToken(sess,pending,1)
  const a=planDecision(g,pending,sess,tok,'hard')!
  const b=planDecision(createCampaign(d,[1]),{...pending,seed:4567},sess,tok,'hard')!
  assert.deepEqual(a,b)
  assert.equal(g.apply(pending,a.decision.command).cursor,1)
  assert.equal(pending.cursor,0)
})
test('T.strategy.levels',()=>{
  // lobster-trace: hh.strategy.levels
  const g=createCampaign(d),s=makeBattleState(g),sess=createSessionState('cpu','KMT','m16')
  assert.ok(searchProfile('easy').width<searchProfile('standard').width)
  assert.ok(searchProfile('hard').reply)
  const raw=JSON.parse(createCpuEnvelope(s,sess))
  delete raw.difficulty
  assert.equal(parseCpuEnvelope(JSON.stringify(raw),g).session.difficulty,'standard')
  for(const difficulty of ['easy','standard','hard']){
    sess.difficulty=difficulty
    const loaded=parseCpuEnvelope(createCpuEnvelope(s,sess),g)
    assert.equal(loaded.session.difficulty,difficulty)
    const prop=planDecision(g,s,loaded.session,makeToken(sess,s,1))!
    assert.equal(prop.reason.level,difficulty)
    assert.ok(prop.reason.plan)
  }
})
