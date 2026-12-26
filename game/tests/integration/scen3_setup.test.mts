import test from 'node:test'
import assert from 'node:assert/strict'
import { loadCatalog } from '../../data/loadCatalog.mts'
import {
  SCEN3_CALENDAR,
  createScen3Setup,
  isRoadDisabled,
  validateDeployment,
  resolveKmtInitialDamage,
  resolvePlaInitialDamage,
  applyTurnStartEvents,
  resolve296Reinforcement,
  finalizeRosterQueue,
} from '../../scenarios/scen_3.mts'

const { catalog } = loadCatalog()
if (!catalog) throw new Error('Shared catalog failed M0 checks')

test('T.setup.init', () => {
  // lobster-trace: hh.setup.init
  const state = createScen3Setup(catalog)
  assert.deepEqual(state.vp, { PLA: 0, KMT: 0 })
  assert.equal(state.liquidation, 0)
  assert.equal(state.replacements, 6)
  assert.equal(state.phase, 'setup_before_removal_score')
  assert.equal(state.supplyMax['第二兵团'], 4)
  assert.equal(state.supply['第二兵团'], 3)
  assert.equal(state.supplyMax['十二兵团'], 4)
  assert.equal(state.supply['十二兵团'], 3)
  for (const [formation, maxVal] of Object.entries(state.supplyMax)) {
    if (formation === '第二兵团' || formation === '十二兵团') continue
    if (formation === '第三绥区') assert.equal(state.supply[formation], 0)
    else assert.equal(state.supply[formation], maxVal)
  }

  // D4: Haizhou refugees road-validity across Scenario 3 turns 1..4 (campaign turns 4..7)
  assert.equal(SCEN3_CALENDAR.length, 4)
  assert.deepEqual(
    SCEN3_CALENDAR.map(c => [c.turn, c.campaignTurn, c.days, c.roadsDisabled.lianyungangXuzhou, c.roadsDisabled.xuzhouBengbu, c.railwaySupplyValid]),
    [
      [1, 4, '11-12日', true, true, true],
      [2, 5, '13-14日', true, true, true],
      [3, 6, '15-16日', false, true, true],
      [4, 7, '17-18日', false, true, true],
    ]
  )
  assert.equal(isRoadDisabled({ ...state, turn: 1 }, '3009', '2910'), true)
  assert.equal(isRoadDisabled({ ...state, turn: 2 }, '3009', '2910'), true)
  assert.equal(isRoadDisabled({ ...state, turn: 3 }, '3009', '2910'), false)
  assert.equal(isRoadDisabled({ ...state, turn: 4 }, '3009', '2910'), false)
  for (const turn of [1, 2, 3, 4]) {
    assert.equal(isRoadDisabled({ ...state, turn }, '2310', '2311'), true)
    assert.equal(isRoadDisabled({ ...state, turn }, '2311', '2310'), true)
  }
})

test('T.setup.deploy', () => {
  // lobster-trace: hh.setup.deploy
  const state = createScen3Setup(catalog)
  // 25军40师 (7th Army Group regular unit) must deploy at 2910 or adjacent excluding 3009.
  const bad = validateDeployment(catalog, state, [{ counterId: 'SHEET2_KMT_R04C01', hex: '3009' }])
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.some(e => e.includes('3009') && e.includes('排除')), bad.errors.join('; '))

  const good = validateDeployment(catalog, state, [{ counterId: 'SHEET2_KMT_R04C01', hex: '2910' }])
  assert.equal(good.ok, true, good.errors.join('; '))

  // Impassable lake 3011 rejected
  const lake = validateDeployment(catalog, state, [{ counterId: 'SHEET2_KMT_R04C04', hex: '3011' }])
  assert.equal(lake.ok, false)
  assert.ok(lake.errors.some(e => e.includes('3011')))

  // 63rd Army at 3111 passes position check and stays backPending without fabricated stats
  const sixtyThird = validateDeployment(catalog, state, [
    { counterId: 'SHEET2_KMT_R04C04', hex: '3111' },
    { counterId: 'SHEET2_KMT_R04C05', hex: '3111' },
  ])
  assert.equal(sixtyThird.ok, true, sixtyThird.errors.join('; '))
  assert.equal(state.units['SHEET2_KMT_R04C04'].backPending, true)
  assert.equal(state.units['SHEET2_KMT_R04C05'].backPending, true)
})

test('T.setup.damage', () => {
  // lobster-trace: hh.setup.damage
  const base = createScen3Setup(catalog)
  // Place one eligible unit per corps (25, 64, 100, 44) plus excluded 148th Div at 2016
  const placements = {
    SHEET2_KMT_R04C01: '2910', // 25/40
    SHEET2_KMT_R04C03: '2016', // 25/148 (excluded from initial damage)
    SHEET2_KMT_R04C06: '2910', // 64/156
    SHEET2_KMT_R04C08: '2911', // 100/44
    SHEET2_KMT_R05C09: '2911', // 44/150
  }
  for (const [id, hex] of Object.entries(placements)) base.units[id].hex = hex

  const { state, results } = resolveKmtInitialDamage(base, [3, 4, 5, 1], {
    '25': 'SHEET2_KMT_R04C01',
    '64': 'SHEET2_KMT_R04C06',
    '100': 'SHEET2_KMT_R04C08',
    '44': 'SHEET2_KMT_R05C09',
  })
  assert.deepEqual(
    results.map(r => [r.corps, r.roll, r.loss]),
    [['25', 3, 0], ['64', 4, 1], ['100', 5, 1], ['44', 1, 0]]
  )
  assert.equal(state.units['SHEET2_KMT_R04C01'].steps, 2)
  assert.equal(state.units['SHEET2_KMT_R04C06'].steps, 1)
  assert.equal(state.units['SHEET2_KMT_R04C08'].steps, 1)
  assert.equal(state.units['SHEET2_KMT_R05C09'].steps, 2)
  // Base state must stay untouched
  assert.equal(base.units['SHEET2_KMT_R04C06'].steps, 2)

  // Selecting excluded 148th Div when 25th corps rolls >= 4 must throw
  assert.throws(() => resolveKmtInitialDamage(base, [4, 1, 1, 1], { '25': 'SHEET2_KMT_R04C03' }), /148/)
})

test('T.setup.cap', () => {
  // lobster-trace: hh.setup.cap
  const base = createScen3Setup(catalog)
  const plaIds = Object.values(base.units)
    .filter(u => u.faction === 'PLA' && u.steps >= 2)
    .slice(0, 5)
    .map(u => u.id)
  assert.equal(plaIds.length, 5)
  for (const id of plaIds) base.units[id].hex = '2809'

  const { state, totalLoss, rollsUsed, results } = resolvePlaInitialDamage(base, plaIds, [1, 1, 1, 1, 1])
  assert.equal(totalLoss, 4)
  assert.equal(rollsUsed, 4)
  assert.equal(results.length, 4)
  for (let i = 0; i < 4; i++) assert.equal(state.units[plaIds[i]].steps, base.units[plaIds[i]].steps - 1)
  assert.equal(state.units[plaIds[4]].steps, base.units[plaIds[4]].steps)
  // Purity check
  assert.equal(base.units[plaIds[0]].steps, state.units[plaIds[0]].steps + 1)
})

test('T.setup.replace', () => {
  // lobster-trace: hh.setup.replace
  const base = createScen3Setup(catalog)
  base.units['SHEET2_KMT_R00C00'].hex = '2310' // Liu Zhi
  assert.equal(base.events.mainForcePhobia, true)
  assert.equal(base.events.duYumingReplaced, false)

  const first = applyTurnStartEvents(base)
  assert.deepEqual(first.triggered, ['du_yuming'])
  assert.equal(first.state.units['SHEET2_KMT_R00C00'].hex, null)
  assert.equal(first.state.units['SHEET2_KMT_R00C08'].hex, '2310') // Du Yuming
  assert.equal(first.state.events.mainForcePhobia, false)
  assert.equal(first.state.events.duYumingReplaced, true)

  // Round-trip serialize/reload and rerun turn-start events: must NOT replace again
  const reloaded = JSON.parse(JSON.stringify(first.state))
  const second = applyTurnStartEvents(reloaded)
  assert.deepEqual(second.triggered, [])
  assert.equal(second.state.units['SHEET2_KMT_R00C00'].hex, null)
  assert.equal(second.state.units['SHEET2_KMT_R00C08'].hex, '2310')
  assert.equal(second.state.events.mainForcePhobia, false)
})

test('T.setup.reinforce', () => {
  // lobster-trace: hh.setup.reinforce
  const s0 = createScen3Setup(catalog)
  const id296 = 'SHEET2_KMT_R00C05'
  assert.deepEqual(s0.queue.reinforcement296, [id296])
  assert.equal(s0.units[id296].hex, null)

  // Turn 1: roll 4 -> does NOT enter
  const r1 = resolve296Reinforcement(s0, 4, catalog, '2424')
  assert.equal(r1.entered, false)
  assert.deepEqual(r1.state.queue.reinforcement296, [id296])
  assert.equal(r1.state.units[id296].hex, null)

  // Turn 2: roll 5 -> enters at 2424
  const s2 = { ...r1.state, turn: 2, date: SCEN3_CALENDAR[1] }
  const r2 = resolve296Reinforcement(s2, 5, catalog, '2424')
  assert.equal(r2.entered, true)
  assert.deepEqual(r2.state.queue.reinforcement296, [])
  assert.equal(r2.state.units[id296].hex, '2424')

  // Turn 3: roll 6 -> already entered, skipped, never duplicated
  const s3 = { ...r2.state, turn: 3, date: SCEN3_CALENDAR[2] }
  const r3 = resolve296Reinforcement(s3, 6, catalog, '2424')
  assert.equal(r3.entered, false)
  assert.equal(r3.skipped, true)
  assert.equal(r3.state.units[id296].hex, '2424')
  assert.equal(Object.values(r3.state.units).filter(u => u.id === id296).length, 1)
})

test('T.setup.queue', () => {
  // lobster-trace: hh.setup.queue
  const chosen6 = ['SHEET2_KMT_R03C01', 'SHEET2_KMT_R03C02'] // 99/99 + 92/99 = 4 steps
  const chosen8 = ['SHEET2_KMT_R07C01', 'SHEET2_KMT_R07C02'] // 29/55 + 74/55 = 4 steps
  const roster = finalizeRosterQueue(catalog, chosen6, chosen8)

  const deployedSet = new Set(roster.deployedIds)
  const queueSet = new Set(roster.queueIds)
  const removedSet = new Set(roster.removedIds)
  const reserveSet = new Set(roster.reserveIds)

  // Empty intersection between deployed and queue
  for (const id of deployedSet) assert.equal(queueSet.has(id), false, `Overlap: ${id}`)
  // 181st Div is removed, not queued
  assert.equal(removedSet.has('SHEET2_KMT_R07C03'), true)
  assert.equal(queueSet.has('SHEET2_KMT_R07C03'), false)
  // All 5 ZJ armor units + 296th Div are in queue
  for (const id of ['SHEET2_KMT_R09C01', 'SHEET2_KMT_R09C02', 'SHEET2_KMT_R09C03', 'SHEET2_KMT_R09C04', 'SHEET2_KMT_R09C06', 'SHEET2_KMT_R00C05']) {
    assert.equal(queueSet.has(id), true, `Missing queued unit: ${id}`)
  }

  // Disjoint union must exactly match all 234 non-marker unit IDs
  const combined = [...roster.deployedIds, ...roster.queueIds, ...roster.removedIds, ...roster.reserveIds]
  const allNonMarkers = Object.values(catalog.units).filter(u => !u.isMarker).map(u => u.id)
  assert.equal(allNonMarkers.length, 234)
  assert.equal(combined.length, 234)
  assert.equal(new Set(combined).size, 234)
  assert.deepEqual(new Set(combined), new Set(allNonMarkers))

  // Wrong step count or removed unit rejected
  assert.throws(() => finalizeRosterQueue(catalog, ['SHEET2_KMT_R03C01'], chosen8), /4/)
  assert.throws(() => finalizeRosterQueue(catalog, chosen6, ['SHEET2_KMT_R07C01', 'SHEET2_KMT_R07C03']), /181|候选|无效/)
})
