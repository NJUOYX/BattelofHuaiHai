import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadCatalog } from '../../data/loadCatalog.mts'
import {
  PERIPHERAL_TOWNS,
  recordSiegeApproach,
  getSiegeBonus,
  checkNanjingReliefOrder,
  resolveAirdroppedOrderBonus,
  scoreTownControl,
  recordFormationLossAndScore,
  scoreKmtUnitElimination,
  checkImmediateVictory,
  assertNotFinished,
  resolveFinalOutcome,
} from '../../core/outcome.mts'

const { catalog } = loadCatalog()
if (!catalog) throw new Error('Shared catalog failed M0 checks')
const playerAid = JSON.parse(readFileSync(new URL('../../../assets/data/player_aid.json', import.meta.url), 'utf8'))

const baseOutcomeState = () => ({
  turn: 1,
  phase: 'active',
  vp: { PLA: 0, KMT: 0 },
  liquidation: 0,
  options: { airdroppedOrder: false },
  control: {},
  surroundedSince: {},
  siegeTriggers: [],
  formationLosses: {},
  ledger: [],
  outcome: null,
  units: {
    pKeep: { id: 'pKeep', faction: 'PLA', formation: '一纵', unitType: 'infantry', smallScale: false, hex: '2809', isolated: false },
    kKeep: { id: 'kKeep', faction: 'KMT', formation: '第二兵团', unitType: 'infantry', smallScale: false, hex: '2310', isolated: false },
  },
})

test('T.score.siege', () => {
  // lobster-trace: hh.score.siege
  const s1 = recordSiegeApproach(baseOutcomeState(), 1, true)
  assert.equal(getSiegeBonus(s1), 0)
  assert.equal(getSiegeBonus({ ...s1, turn: 2 }), 1)
  const s2 = recordSiegeApproach({ ...s1, turn: 2 }, 1, true)
  assert.equal(getSiegeBonus(s2), 1)
  assert.equal(getSiegeBonus({ ...s2, turn: 3 }), 2)
})

test('T.score.order', () => {
  // lobster-trace: hh.score.order
  // D3 resolution: main rule text => +1 per qualifying adjacent ally (harder to liquidate)
  const noAlly = {
    ...baseOutcomeState(),
    turn: 2,
    surroundedSince: { '第二兵团': 1 },
    units: {
      u2: { id: 'u2', faction: 'KMT', formation: '第二兵团', parentCode: '5', hex: '2910' },
    },
  }
  const r0 = checkNanjingReliefOrder(noAlly, catalog.hexes, '第二兵团', 4)
  assert.equal(r0.allies, 0)
  assert.equal(r0.state.liquidation, 1)

  const withAlly = {
    ...noAlly,
    units: {
      ...noAlly.units,
      a1: { id: 'a1', faction: 'KMT', formation: '十三兵团', parentCode: '8', hex: '2810' },
    },
  }
  const r1 = checkNanjingReliefOrder(withAlly, catalog.hexes, '第二兵团', 4)
  assert.equal(r1.allies, 1)
  assert.equal(r1.modifiedRoll, 5)
  assert.equal(r1.state.liquidation, 0)
})

test('T.score.bonus', () => {
  // lobster-trace: hh.score.bonus
  const base = {
    ...baseOutcomeState(),
    units: {
      u2: { id: 'u2', faction: 'KMT', formation: '第二兵团', hex: '2810' },
      u13: { id: 'u13', faction: 'KMT', formation: '十三兵团', hex: '2911' },
    },
  }
  const off = resolveAirdroppedOrderBonus(base, catalog.hexes)
  assert.equal(off.awarded, 0)
  assert.equal(off.state.vp.KMT, 0)

  const on = resolveAirdroppedOrderBonus({ ...base, options: { airdroppedOrder: true } }, catalog.hexes)
  assert.equal(on.awarded, 2)
  assert.equal(on.state.vp.KMT, 2)
  // Running again in the same turn does not double-count
  const again = resolveAirdroppedOrderBonus(on.state, catalog.hexes)
  assert.equal(again.awarded, 0)
  assert.equal(again.state.vp.KMT, 2)
})

test('T.score.points', () => {
  // lobster-trace: hh.score.points
  const s = { ...baseOutcomeState(), options: { airdroppedOrder: true }, liquidation: 3, vp: { PLA: 0, KMT: 2 } }
  const res = resolveFinalOutcome(s, [])
  assert.equal(res.state.vp.PLA, 3)
  assert.equal(res.state.outcome.reason, 'vp')
  assert.equal(res.state.outcome.winner, 'PLA')
})

test('T.score.town', () => {
  // lobster-trace: hh.score.town
  assert.deepEqual([...PERIPHERAL_TOWNS].sort(),['0002','0108','0206','0312','0601','0603','0824','2201','3401'])
  assert.equal(PERIPHERAL_TOWNS.has('0621'),false)
  const s3 = {
    ...baseOutcomeState(),
    control: {
      '2016': 'PLA', // 宿县 (valid)
      '1408': 'PLA', // 砀山 (valid)
      '1413': 'PLA', // 永城 (valid)
      '0002': 'PLA', // 考城 (peripheral)
    },
  }
  assert.equal(scoreTownControl(s3).bonus, 0)
  const s4 = { ...s3, control: { ...s3.control, '2617': 'PLA' } } // 灵璧 (4th valid)
  assert.equal(scoreTownControl(s4).bonus, 1)
})

test('T.score.heavy', () => {
  // lobster-trace: hh.score.heavy
  const s8 = { ...baseOutcomeState(), formationLosses: { '第二兵团': 8 } }
  const s9 = recordFormationLossAndScore(s8, playerAid.scoringTable, '第二兵团', 1)
  assert.equal(s9.formationLosses['第二兵团'], 9)
  assert.equal(s9.vp.PLA, 5)
  const s10 = recordFormationLossAndScore(s9, playerAid.scoringTable, '第二兵团', 1)
  assert.equal(s10.vp.PLA, 5)
})

test('T.score.empty', () => {
  // lobster-trace: hh.score.empty
  const s = {
    ...baseOutcomeState(),
    units: {
      pKeep: baseOutcomeState().units.pKeep,
      kLast: { ...baseOutcomeState().units.kKeep, hex: null },
    },
  }
  const checked = checkImmediateVictory(s)
  assert.equal(checked.outcome.winner, 'PLA')
  assert.equal(checked.outcome.reason, 'empty_board')
})

test('T.score.isolated', () => {
  // lobster-trace: hh.score.isolated
  const oneIso = {
    ...baseOutcomeState(),
    units: {
      pKeep: baseOutcomeState().units.pKeep,
      k1: { id: 'k1', faction: 'KMT', hex: '2310', isolated: true },
      k2: { id: 'k2', faction: 'KMT', hex: '2311', isolated: false },
    },
  }
  assert.equal(checkImmediateVictory(oneIso).outcome, null)

  const allIso = {
    ...oneIso,
    units: { ...oneIso.units, k2: { ...oneIso.units.k2, isolated: true } },
  }
  const ended = checkImmediateVictory(allIso)
  assert.equal(ended.outcome.winner, 'PLA')
  assert.equal(ended.outcome.reason, 'all_isolated')
})

test('T.score.bengbu', () => {
  // lobster-trace: hh.score.bengbu
  const s = { ...baseOutcomeState(), control: { '2424': 'PLA' } }
  const ended = checkImmediateVictory(s)
  assert.equal(ended.outcome.winner, 'PLA')
  assert.equal(ended.outcome.reason, 'bengbu_captured')
  assert.throws(() => assertNotFinished(ended), /FINISHED/)
})

test('T.score.twenty', () => {
  // lobster-trace: hh.score.twenty
  const s = { ...baseOutcomeState(), liquidation: 20 }
  const ended = checkImmediateVictory(s)
  assert.equal(ended.outcome.winner, 'PLA')
  assert.equal(ended.outcome.reason, 'liquidation_20')
})

test('T.score.reroll', () => {
  // lobster-trace: hh.score.reroll
  const s = { ...baseOutcomeState(), vp: { PLA: 0, KMT: 5 }, liquidation: 1 }
  const fail = resolveFinalOutcome(s, [1, 1])
  assert.equal(fail.state.outcome.winner, 'PLA')
  assert.equal(fail.state.outcome.reason, 'liquidation_reroll')

  const hold = resolveFinalOutcome(s, [1, 2])
  assert.equal(hold.state.outcome.winner, 'KMT')
  assert.equal(hold.state.outcome.reason, 'vp')
})

test('T.score.final', () => {
  // lobster-trace: hh.score.final
  assert.equal(resolveFinalOutcome({ ...baseOutcomeState(), vp: { PLA: 4, KMT: 5 } }, []).state.outcome.winner, 'KMT')
  assert.equal(resolveFinalOutcome({ ...baseOutcomeState(), vp: { PLA: 5, KMT: 5 } }, []).state.outcome.winner, 'DRAW')
  assert.equal(resolveFinalOutcome({ ...baseOutcomeState(), vp: { PLA: 6, KMT: 5 } }, []).state.outcome.winner, 'PLA')
})

test('T.score.enemy', () => {
  // lobster-trace: hh.score.enemy
  const s0 = baseOutcomeState()
  const s1 = scoreKmtUnitElimination(s0, { id: 'b1', faction: 'PLA', unitType: 'infantry', smallScale: false })
  assert.equal(s1.vp.KMT, 2)
  const s2 = scoreKmtUnitElimination(s1, { id: 'm1', faction: 'PLA', unitType: 'militia', smallScale: true })
  assert.equal(s2.vp.KMT, 2)
})
