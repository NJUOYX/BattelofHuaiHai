import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { createCampaign, exportSave, importSave, createCampaignStorage } from '../../core/campaign.mts'
import { buildScenario3Data, buildRelease } from '../../tools/release.mts'

const d = buildScenario3Data()
const send = (g: any, s: any, type: string, args: any = {}) => g.apply(s, { ...args, type, version: s.rev })

test('T.events.logistics', () => {
  // lobster-trace: hh.events.logistics
  const g = createCampaign(d, [4, 2], 'scen_3')
  let s = g.start(1)
  // Railway supply sources propagate along open rail from Bengbu (2424) and Suxian (2016).
  const railSrc = g.events.kmtRailwaySources(s)
  assert.ok(railSrc.has('2424'))
  assert.ok(railSrc.has('2016'))
  assert.ok(railSrc.has('2310'))
  // Moving Xuzhou HQ (Liu Zhi) off 2310 lowers supplyMax to 9 and clamps supply.
  const lz = s.units[d.ids.liuZhi]
  s.supply['徐州剿总'] = 10
  s.supplyMax['徐州剿总'] = 10
  g.events.onUnitEnter(s, lz, '2309')
  assert.equal(s.supplyMax['徐州剿总'], 9)
  assert.equal(s.supply['徐州剿总'], 9)
  // Independent transport detachment: once per logistics phase, >=4 succeeds.
  s.phase = 1
  const ok = send(g, s, 'transport', { hex: '2310' })
  assert.ok(ok.tempSupplied.includes('2310'))
  assert.equal(ok.transportUsed, true)
  assert.throws(() => send(g, ok, 'transport', { hex: '2310' }))
  const fail = send(createCampaign(d, [3], 'scen_3'), s, 'transport', { hex: '2310' })
  assert.equal(fail.tempSupplied.length, 0)
  assert.equal(fail.transportUsed, true)
})

test('T.events.refugees', () => {
  // lobster-trace: hh.events.refugees
  const g = createCampaign(d, [3, 3], 'scen_1')
  const s = g.start(2)
  assert.equal(g.events.isRoadBlockedByRefugees(s, '2310', '2311'), false)
  // Moving Xuzhou HQ off 2310 triggers Xuzhou refugees blocking Xuzhou-Bengbu road for turns 1..4.
  g.events.onUnitEnter(s, s.units[d.ids.liuZhi], '2309')
  assert.equal(s.events.xuzhouRefugeesTurn, 1)
  assert.equal(g.events.isRoadBlockedByRefugees(s, '2310', '2311'), true)
  // Main force phobia: PLA entering hex adjacent to 2310 wins immediately while active.
  const pla = g.list(s).find((u: any) => u.side === 'PLA' && u.hex)
  g.events.onUnitEnter(s, pla, '2309')
  assert.equal(s.outcome?.winner, 'PLA')
  assert.equal(s.outcome?.reason, 'main_force_phobia')
})

test('T.events.xubeng', () => {
  // lobster-trace: hh.events.xubeng
  const g = createCampaign(d, [1, 6, 5], 'scen_3')
  const s = g.start(3)
  // Siege approach: raw roll 1 on fort activates +1 on next turn, +2 on second trigger.
  g.events.onBattleRoll(s, 'PLA', 1, true)
  assert.equal(g.events.siegeBonus(s, 'PLA', '2910'), 0)
  s.turn = 2
  assert.equal(g.events.siegeBonus(s, 'PLA', '2910'), 1)
  g.events.onBattleRoll(s, 'PLA', 1, true)
  s.turn = 3
  assert.equal(g.events.siegeBonus(s, 'PLA', '2910'), 2)
  // Xubeng defeat triggers on 2 conditions, scores towns immediately, and allows breakout.
  s.control['2016'] = 'PLA'
  s.control['2310'] = 'PLA'
  g.events.checkXubengDefeat(s)
  assert.equal(s.events.xubengDefeat, true)
  assert.ok(s.ledger.some((e: any) => e.id === 'final_towns'))
  // Self-breakout removes fort on surrounded KMT stack when 1D6 + mod >= 5.
  s.surroundedSince['第七兵团'] = 1
  const gBreak = createCampaign(d, [4], 'scen_3')
  assert.ok(s.forts['2910'] > 0)
  gBreak.events.onActionStart(s, 4)
  assert.ok(s.breakoutHexes.includes('2910'))
  assert.equal(s.forts['2910'], undefined)
})

test('T.events.campaign', () => {
  // lobster-trace: hh.events.campaign
  const g = createCampaign(d, [6, 6, 6, 6, 6, 2, 3, 6], 'scen_1')
  const s = g.start(4)
  // Telegram victory: KMT recapturing a PLA-controlled town reduces liquidation by 1.
  s.liquidation = 3
  const kmt = g.list(s).find((u: any) => u.side === 'KMT' && u.hex)
  g.events.onOccupy(s, kmt, '2310', 'PLA')
  assert.equal(s.liquidation, 2)
  // Capture of Xuzhou sets flag; next turn air roll drops max die and PLA artillery resets.
  const pla = g.list(s).find((u: any) => u.side === 'PLA' && u.hex)
  g.events.onOccupy(s, pla, '2310', 'KMT')
  assert.equal(s.events.xuzhouCapturedTurn, 1)
  const art = g.list(s).find((u: any) => u.side === 'PLA' && u.type.startsWith('artillery'))
  art.spent = true
  g.events.onActionStart(s, 3)
  assert.equal(art.spent, false)
  // South-North advance awards +1 before Xubeng defeat, +5 after.
  g.events.onEndTurn(s)
  assert.equal(s.vp.KMT, 1)
  s.turn = 2; s.events.xubengDefeat = true
  g.events.onEndTurn(s)
  assert.equal(s.vp.KMT, 6)
  // Zhang/He uprising & Liao Yunzhou trigger when adjacent; Wang/Zhang retags 11th Col at campaignTurn 16.
  const k3 = g.list(s).find((u: any) => u.formation === '第三绥区' && u.hex)
  pla.hex = Object.values(d.map[k3.hex].n)[0] as string
  s.date = { ...s.date, campaignTurn: 16 }
  g.events.onPrep(s)
  assert.equal(s.events.wangZhang, true)
  const zy11 = g.list(s).find((u: any) => u.setup?.armyGroup === '中野' && u.setup?.formation === '十一纵')
  assert.equal(zy11.formation, '华野十一纵')
  // Huaihe retreat exit on border hex awards steps VP for non-small KMT unit.
  s.events.huaiheRetreat = true
  s.phase = 6
  const runner = g.list(s).find((u: any) => u.side === 'KMT' && u.hex && !u.small && u.type === 'infantry')
  runner.hex = '4610'; runner.done = false
  const prevKmt = s.vp.KMT
  const exited = send(g, s, 'exitBoard', { id: runner.id })
  assert.equal(exited.units[runner.id].hex, null)
  assert.equal(exited.vp.KMT, prevKmt + runner.steps)
})

test('T.events.reorg', () => {
  // lobster-trace: hh.events.reorg
  const g = createCampaign(d, [3], 'scen_3')
  const s = g.start(5)
  s.phase = 2; s.replacements = 4
  const plaReorg = g.list(s).find((u: any) => u.side === 'PLA' && u.setup.formation === '整编')
  const plaHq = g.list(s).find((u: any) => u.side === 'PLA' && u.type === 'hq' && u.hex)
  for (const v of g.at(s, plaHq.hex)) if (v.id !== plaHq.id) v.hex = null
  const afterPla = send(g, s, 'reorg', { id: plaReorg.id, hqId: plaHq.id })
  assert.equal(afterPla.replacements, 2)
  assert.equal(afterPla.units[plaReorg.id].hex, plaHq.hex)
  assert.equal(afterPla.units[plaReorg.id].formation, plaHq.formation)
  // KMT reorganized division unlocks on turn+1 after formation annihilation.
  afterPla.kmtReorgReady = [{ availableTurn: 1, from: '第三绥区' }]
  const kmtReorg = g.list(afterPla).find((u: any) => u.side === 'KMT' && u.setup.formation === '整编')
  const kmtHq = g.list(afterPla).find((u: any) => u.side === 'KMT' && u.type === 'hq' && u.hex && u.hex !== '2310')
  for (const v of g.at(afterPla, kmtHq.hex)) if (v.id !== kmtHq.id) v.hex = null
  const afterKmt = send(g, afterPla, 'reorg', { id: kmtReorg.id, hqId: kmtHq.id })
  assert.equal(afterKmt.units[kmtReorg.id].hex, kmtHq.hex)
  assert.equal(afterKmt.units[kmtReorg.id].formation, kmtHq.formation)
  assert.equal(afterKmt.kmtReorgReady.length, 0)
})

test('T.scenarios.scen12', () => {
  // lobster-trace: hh.scenarios.scen12
  const g1 = createCampaign(d, [2, 2, 6], 'scen_1')
  const s1 = g1.start(1)
  assert.equal(s1.phase, 5)
  assert.equal(s1.maxTurns, 7)
  assert.equal(s1.date.days, '5-6日')
  // Party assets optional toggle & evacuation to 2424 (+3 VP).
  const withAssets = send(g1, s1, 'toggleOption', { key: 'partyAssets' })
  assert.equal(withAssets.units.SHEET2_KMT_R00C07.hex, '4206')
  g1.events.onUnitEnter(withAssets, withAssets.units.SHEET2_KMT_R00C07, '2424')
  assert.equal(withAssets.vp.KMT, 3)
  // Early flanking wave entry on Turn 1->2? Wave unlocks on campaignTurn 2 (11/7-8).
  const g2 = createCampaign(d, Array(30).fill(3), 'scen_2')
  const s2 = g2.start(2)
  assert.equal(s2.maxTurns, 9)
  let t = s2
  while (t.turn === 1) t = send(g2, t, 'next')
  assert.equal(t.date.campaignTurn, 2)
  t.phase = 2
  const early = send(g2, t, 'earlyFlank', { formation: '中野二纵', hex: '0020' })
  assert.equal(early.earlyFlankUsed, true)
  const zy2 = g2.list(early).find((u: any) => u.formation === '中野二纵')
  assert.equal(zy2.hex, '0020')
  assert.equal(zy2.status, 1)
})

test('T.scenarios.scen4', () => {
  // lobster-trace: hh.scenarios.scen4
  const g = createCampaign(d, [2, 2, 5, 2, 2, 2], 'scen_4')
  const s = g.start(7)
  assert.equal(s.maxTurns, 10)
  assert.equal(s.date.days, '23-24日')
  assert.equal(s.events.xubengDefeat, true)
  assert.equal(s.liquidation, 3)
  assert.equal(s.replacements, 0)
  assert.equal(s.supply['十二兵团'], 2)
  assert.equal(Object.keys(s.control).length, 0)
  // Fixed stalemate roll >=5 in prep skips action phases straight to phase 7 after reinforcement.
  let t = send(g, s, 'next') // phase 0 -> 1 (rolls 5 -> skipActions)
  assert.equal(t.skipActions, true)
  t = send(g, t, 'next') // 1 -> 2
  t = send(g, t, 'next') // 2 -> 7 (skips 3..6)
  assert.equal(t.phase, 7)
  // Turn 2 (11/25-26) reinforcement grants +2 PLA replacements.
  t = send(g, t, 'next') // Turn 2 phase 0
  t = send(g, t, 'next') // phase 1
  t = send(g, t, 'next') // phase 2 (+2 replacements)
  assert.equal(t.turn, 2)
  assert.equal(t.replacements, t.events.liaoYunzhou ? 3 : 2)
})

test('T.scenarios.scen56', () => {
  // lobster-trace: hh.scenarios.scen56
  const g5 = createCampaign(d, [5, 2, 2], 'scen_5')
  let s5 = g5.start(8)
  assert.equal(s5.maxTurns, 18)
  s5 = send(g5, s5, 'toggleOption', { key: 'campaignStalemate' })
  // Campaign stalemate roll 5 shortens maxTurns from 18 to 17.
  g5.events.onPrep(s5)
  assert.equal(s5.maxTurns, 17)
  // Tree bark endgame removes isolated unsupplied units.
  const isolatedUnit = g5.list(s5).find((u: any) => u.side === 'KMT' && u.hex && u.formation === '十六兵团')
  const adj = Object.values(d.map[isolatedUnit.hex].n) as string[]
  for (const h of adj) {
    const blocker = g5.list(s5).find((u: any) => u.side === 'PLA' && u.hex && !adj.includes(u.hex))
    if (blocker) blocker.hex = h
  }
  const prevSteps = isolatedUnit.steps
  g5.events.applyTreeBark(s5)
  assert.ok(isolatedUnit.steps < prevSteps || isolatedUnit.hex === null)
  // Scenario 6 runs 33 turns and supports strategic stalemate truce voting.
  const g6 = createCampaign(d, [2, 2, 2], 'scen_6')
  let s6 = g6.start(9)
  assert.equal(s6.maxTurns, 33)
  s6 = send(g6, s6, 'toggleOption', { key: 'strategicStalemate' })
  s6.phase = 0
  s6 = send(g6, s6, 'truce', { side: 'PLA' })
  s6 = send(g6, s6, 'truce', { side: 'KMT' })
  assert.equal(s6.truceVotes.PLA, true)
  assert.equal(s6.truceVotes.KMT, true)
  g6.events.onPrep(s6) // roll 2 + 2 votes >= 4 => skipActions
  assert.equal(s6.skipActions, true)
})

test('T.scenarios.switcher', () => {
  // lobster-trace: hh.scenarios.switcher
  for (const sid of ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6']) {
    const gx = createCampaign(d, [], sid)
    const sx = gx.start(1)
    assert.equal(gx.restore(exportSave(sx)).scenarioId, sid, sid + ' roundtrip save/restore')
  }
  const g1 = createCampaign(d, [], 'scen_1')
  const g3 = createCampaign(d, [], 'scen_3')
  const raw1 = exportSave(g1.start(1))
  assert.throws(() => importSave(raw1, g3))
  const backing = new Map<string, string>()
  const db = { getItem: (k: string) => backing.get(k) ?? null, setItem: (k: string, v: string) => backing.set(k, v) }
  assert.equal(createCampaignStorage(db, g3, 'scen_3').slot, 'huaihai.scen3.v2')
  assert.equal(createCampaignStorage(db, g1, 'scen_1').slot, 'huaihai.scen_1.v2')
  const html = buildRelease()
  assert.ok(html.includes('id="scenarioSelect"'))
  const nodes: any = {}
  const el = (k: string) => nodes[k] ??= { value: 'scen_3', clientWidth: 900, clientHeight: 650, style: {}, dataset: {}, innerHTML: '', classList: { toggle() {} }, setAttribute() {}, querySelectorAll() { return [] }, showModal() {}, close() {} }
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1], {
    Date: { now: () => 5 }, window: {}, structuredClone,
    localStorage: db,
    document: { getElementById: el, body: el('doc'), title: '' },
  })
  assert.ok(el('round').textContent.includes('开局'))
  el('scenarioSelect').value = 'scen_4'
  el('scenarioSelect').onchange()
  assert.ok(el('round').textContent.includes('1/10'))
  assert.ok(el('round').textContent.includes('23-24日'))
  // Switching to cpu_kmt on non-scen_3 must preserve rejection notice after onchange render.
  el('opponentMode').value = 'cpu_kmt'
  el('opponentMode').onchange()
  assert.equal(el('opponentMode').value, 'human')
  assert.match(el('notice').textContent, /仅开放剧本 3/)
  // Search input resets on scenario switch.
  el('query').value = '1913'
  el('scenarioSelect').value = 'scen_6'
  el('scenarioSelect').onchange()
  assert.equal(el('query').value, '')
  assert.ok(el('round').textContent.includes('1/33'))
  el('scenarioSelect').value = 'scen_3'
  el('scenarioSelect').onchange()
  assert.ok(el('round').textContent.includes('开局'))
})
