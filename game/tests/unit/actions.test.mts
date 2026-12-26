import test from 'node:test'
import assert from 'node:assert/strict'
import { loadCatalog } from '../../data/loadCatalog.mts'
import {
  applyFortColumnCap,
  removeFort,
  restUnit,
  resolvePoliticalOffensive,
  toggleMilitiaMode,
  resolveSweepMilitia,
  unlockReorgDivision,
  deployReorgDivision,
  repairPlaInfantry,
} from '../../core/actions.mts'

const { catalog } = loadCatalog()
if (!catalog) throw new Error('Shared catalog failed M0 checks')

test('T.action.fort', () => {
  // lobster-trace: hh.action.fort
  const normal = [{ id: 'd1', smallScale: false }]
  const smallOnly = [{ id: 'd2', smallScale: true }]
  assert.equal(applyFortColumnCap('4/1', 1, normal), '2/1')
  assert.equal(applyFortColumnCap('4/1', 2, normal), '1/1')
  assert.equal(applyFortColumnCap('4/1', 2, smallOnly), '4/1')
  assert.equal(applyFortColumnCap('1/2', 2, normal), '1/2')
})

test('T.action.remove', () => {
  // lobster-trace: hh.action.remove
  const base = {
    forts: { '2910': 1 },
    units: {
      u1: { id: 'u1', faction: 'KMT', hex: '2910', steps: 2, status: 0, done: false },
    },
  }
  const after = removeFort(base, 'u1')
  assert.equal(after.forts['2910'], undefined)
  assert.equal(after.units.u1.status, 1)
  assert.equal(after.units.u1.done, true)
  assert.throws(() => removeFort(after, 'u1'))
})

test('T.action.rest', () => {
  // lobster-trace: hh.action.rest
  const base = {
    broken: [],
    forts: {},
    units: {
      u1: { id: 'u1', faction: 'PLA', formation: '一纵', hex: '2809', status: 2, done: false, isolated: false },
    },
  }
  const rested = restUnit(base, 'u1', new Set())
  assert.equal(rested.units.u1.status, 1)
  assert.equal(rested.units.u1.done, true)

  assert.throws(() => restUnit({ ...base, units: { u1: { ...base.units.u1, isolated: true } } }, 'u1', new Set()), /孤立/)
  assert.throws(() => restUnit(base, 'u1', new Set(['2809'])), /敌控/)
})

test('T.action.political', () => {
  // lobster-trace: hh.action.political
  // Check prisonerTable '政攻' row for die=4 -> code '0o' (orange 0)
  assert.equal(catalog.tables.prisonerTable.rows[3].cells['政攻'].code, '0o')
  const base = {
    replacements: 6,
    events: { xubengDefeat: false },
    forts: {},
    units: {
      hq1: { id: 'hq1', faction: 'PLA', formation: '一纵', unitType: 'hq', hex: '2808' },
      p1: { id: 'p1', faction: 'PLA', formation: '一纵', unitType: 'infantry', hex: '2809' },
      k1: { id: 'k1', faction: 'KMT', formation: '第七兵团', unitType: 'infantry', hex: '2810', steps: 2, maxSteps: 2, quality: 0, status: 0, isolated: true },
    },
  }
  const res = resolvePoliticalOffensive(base, catalog, '一纵', 'k1', 4)
  assert.equal(res.cell.code, '0o')
  assert.equal(res.surrendered, 0)
  assert.equal(res.state.units.k1.status, 1)
  assert.equal(res.state.replacements, 6)
})

test('T.action.militia', () => {
  // lobster-trace: hh.action.militia
  const base = {
    units: {
      m1: { id: 'm1', faction: 'PLA', unitType: 'militia', mode: 'M', smallScale: false, move: 3, defense: 0, attack: 0, done: false, hex: '2809' },
    },
  }
  const flipped = toggleMilitiaMode(base, 'm1')
  assert.equal(flipped.units.m1.mode, 'G')
  assert.equal(flipped.units.m1.smallScale, true)
  assert.equal(flipped.units.m1.move, 0)
  assert.equal(flipped.units.m1.defense, 1)
  assert.equal(flipped.units.m1.done, true)
})

test('T.action.sweep', () => {
  // lobster-trace: hh.action.sweep
  const base = {
    units: {
      k1: { id: 'k1', faction: 'KMT', unitType: 'infantry', steps: 2, done: false, hex: '2810' },
      m1: { id: 'm1', faction: 'PLA', unitType: 'militia', steps: 1, hex: '2809' },
    },
  }
  const miss = resolveSweepMilitia(base, catalog.hexes, 'k1', 'm1', 5)
  assert.equal(miss.eliminated, false)
  assert.equal(miss.state.units.m1.hex, '2809')
  assert.equal(miss.state.units.k1.done, true)

  const hit = resolveSweepMilitia(base, catalog.hexes, 'k1', 'm1', 6)
  assert.equal(hit.eliminated, true)
  assert.equal(hit.state.units.m1.hex, null)
  assert.equal(hit.state.units.k1.done, true)
})

test('T.action.reserve', () => {
  // lobster-trace: hh.action.reserve
  const base = {
    turn: 1,
    annihilatedFormations: [],
    reorgReserve: ['SHEET2_KMT_R00C03'],
    reorgSlots: [],
    units: {
      hq2: { id: 'hq2', faction: 'KMT', formation: '第二兵团', unitType: 'hq', hex: '2310' },
      u2: { id: 'u2', faction: 'KMT', formation: '第二兵团', unitType: 'infantry', hex: '2310' },
      SHEET2_KMT_R00C03: { id: 'SHEET2_KMT_R00C03', faction: 'KMT', formation: '整编', unitType: 'infantry', hex: null, boundFormation: null },
    },
  }
  const u1 = unlockReorgDivision(base, '第七兵团')
  assert.equal(u1.reorgSlots.length, 1)
  assert.equal(u1.reorgSlots[0].availableTurn, 2)
  // Duplicate call for same formation does not unlock a second slot
  const dup = unlockReorgDivision(u1, '第七兵团')
  assert.equal(dup.reorgSlots.length, 1)

  // Cannot deploy on same turn
  assert.throws(() => deployReorgDivision(u1, 'SHEET2_KMT_R00C03', '2310', 1, 'reinforcement'), /下回合|未解锁/)

  // Succeeds in next turn's reinforcement phase
  const deployed = deployReorgDivision(u1, 'SHEET2_KMT_R00C03', '2310', 2, 'reinforcement')
  assert.equal(deployed.units['SHEET2_KMT_R00C03'].hex, '2310')
  assert.equal(deployed.reorgSlots.length, 0)
})

test('T.action.repair', () => {
  // lobster-trace: hh.action.repair
  const base = {
    replacements: 6,
    units: {
      p1: { id: 'p1', faction: 'PLA', unitType: 'infantry', steps: 1, maxSteps: 2, hex: '2809' },
    },
  }
  const repaired = repairPlaInfantry(base, 'p1', 'reinforcement')
  assert.equal(repaired.units.p1.steps, 2)
  assert.equal(repaired.replacements, 4)

  assert.throws(() => repairPlaInfantry(base, 'p1', 'movement'), /增援/)
  assert.throws(() => repairPlaInfantry({ ...base, replacements: 1 }, 'p1', 'reinforcement'), /补员/)
})
