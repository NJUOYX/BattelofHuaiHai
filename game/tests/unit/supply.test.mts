import test from 'node:test'
import assert from 'node:assert/strict'
import { loadCatalog } from '../../data/loadCatalog.mts'
import {
  plaSupplySources,
  resetAirPoints,
  hasSupplyLine,
  checkPlaSupply,
  checkKmtSupply,
  resolveAirdropSupply,
  canPlaceReinforcement,
} from '../../core/supply.mts'

const { catalog } = loadCatalog()
if (!catalog) throw new Error('Shared catalog failed M0 checks')

test('T.supply.air', () => {
  // lobster-trace: hh.supply.air
  const nov = resetAirPoints({ air: 7, date: { month: '11月' } }, [2, 3])
  assert.equal(nov.air, 5)
  assert.deepEqual(nov.rollsUsed, [2, 3])

  const dec = resetAirPoints({ air: 9, date: { month: '12月' } }, [4])
  assert.equal(dec.air, 4)

  const capped = resetAirPoints({ air: 1, date: { month: '11月' } }, [6, 6])
  assert.equal(capped.air, 12)
})

test('T.supply.route', () => {
  // lobster-trace: hh.supply.route
  const miniMap = {
    A: { id: 'A', impassable: false, neighbors: { E: 'B' }, railways: [] },
    B: { id: 'B', impassable: false, neighbors: { W: 'A', E: 'C' }, railways: [] },
    C: { id: 'C', impassable: false, neighbors: { W: 'B' }, railways: [] },
  }
  assert.equal(hasSupplyLine(miniMap, 'A', 'C', new Set(['A'])).connected, true)
  assert.equal(hasSupplyLine(miniMap, 'A', 'C', new Set(['B'])).connected, false)
  assert.equal(hasSupplyLine(miniMap, 'A', 'C', new Set(['C'])).connected, true)
})

test('T.supply.pla', () => {
  // lobster-trace: hh.supply.pla
  const sources=plaSupplySources(catalog.hexes)
  for(const id of ['0002','0018','0401','1601','2001','2301','3101','4301'])assert.ok(sources.has(id),id)
  for(const id of ['0001','0019','0301','1701','1901','2401','3001','4401','4608'])assert.ok(!sources.has(id),id)
  // Minimal corridor: SRC(0001) - MID - HQ - UNIT
  const miniMap = {
    SRC: { id: 'SRC', col: 0, row: 1, impassable: false, neighbors: { E: 'MID' }, railways: [] },
    MID: { id: 'MID', col: 1, row: 1, impassable: false, neighbors: { W: 'SRC', E: 'HQ' }, railways: [] },
    HQ: { id: 'HQ', col: 2, row: 2, impassable: false, neighbors: { W: 'MID', E: 'POS' }, railways: [] },
    POS: { id: 'POS', col: 3, row: 2, impassable: false, neighbors: { W: 'HQ' }, railways: [] },
  }
  const baseState = {
    units: {
      hq1: { id: 'hq1', faction: 'PLA', formation: '一纵', unitType: 'hq', cmdRange: 2, hex: 'HQ', isolated: false },
      u1: { id: 'u1', faction: 'PLA', formation: '一纵', unitType: 'infantry', hex: 'POS', isolated: false },
      m1: { id: 'm1', faction: 'PLA', formation: '鲁中南', unitType: 'militia', hex: 'POS', isolated: false },
    },
  }
  const cut = checkPlaSupply(miniMap, baseState, { blockedHexes: new Set(['MID']), sources: new Set(['SRC']) })
  assert.equal(cut.units.hq1.isolated, true)
  assert.equal(cut.units.u1.isolated, true)
  assert.equal(cut.units.m1.isolated, false)

  const restored = checkPlaSupply(miniMap, cut, { blockedHexes: new Set(), sources: new Set(['SRC']) })
  assert.equal(restored.units.hq1.isolated, false)
  assert.equal(restored.units.u1.isolated, false)
  assert.equal(restored.units.m1.isolated, false)
})

test('T.supply.kmt', () => {
  // lobster-trace: hh.supply.kmt
  const miniMap = {
    HQ: { id: 'HQ', col: 29, row: 10, impassable: false, neighbors: { E: 'A', W: 'B' }, railways: [] },
    A: { id: 'A', col: 30, row: 10, impassable: false, neighbors: { W: 'HQ' }, railways: [] },
    B: { id: 'B', col: 28, row: 10, impassable: false, neighbors: { E: 'HQ' }, railways: [] },
  }
  const base = {
    supply: { '第七兵团': 3 },
    supplyMax: { '第七兵团': 3 },
    units: {
      hq7: { id: 'hq7', faction: 'KMT', formation: '第七兵团', unitType: 'hq', cmdRange: 2, hex: 'HQ', isolated: false },
      u1: { id: 'u1', faction: 'KMT', formation: '第七兵团', unitType: 'infantry', hex: 'A', isolated: true },
      u2: { id: 'u2', faction: 'KMT', formation: '第七兵团', unitType: 'infantry', hex: 'B', isolated: true },
    },
  }
  const ok = checkKmtSupply(miniMap, base, { blockedHexes: new Set() })
  assert.equal(ok.supply['第七兵团'], 2)
  assert.equal(ok.units.hq7.isolated, false)
  assert.equal(ok.units.u1.isolated, false)
  assert.equal(ok.units.u2.isolated, false)

  const dry = checkKmtSupply(miniMap, { ...base, supply: { '第七兵团': 0 } }, { blockedHexes: new Set() })
  assert.equal(dry.supply['第七兵团'], 0)
  assert.equal(dry.units.hq7.isolated, true)
  assert.equal(dry.units.u1.isolated, true)
  assert.equal(dry.units.u2.isolated, true)
})

test('T.supply.drop', () => {
  // lobster-trace: hh.supply.drop
  const base = {
    air: 3,
    supply: { '第七兵团': 2 },
    supplyMax: { '第七兵团': 3 },
    units: {
      hq7: { id: 'hq7', faction: 'KMT', formation: '第七兵团', unitType: 'hq', hex: '2910' },
    },
  }
  const fail = resolveAirdropSupply(base, '第七兵团', 5, { inEnemyZoc: true })
  assert.equal(fail.success, false)
  assert.equal(fail.state.air, 1)
  assert.equal(fail.state.supply['第七兵团'], 2)

  const win = resolveAirdropSupply(base, '第七兵团', 6, { inEnemyZoc: true })
  assert.equal(win.success, true)
  assert.equal(win.state.air, 1)
  assert.equal(win.state.supply['第七兵团'], 3)
})

test('T.supply.block', () => {
  // lobster-trace: hh.supply.block
  const unit = { id: 'r1', faction: 'KMT', smallScale: false, steps: 2 }
  const zocOnly = canPlaceReinforcement(
    catalog.hexes,
    { units: {}, forts: {} },
    unit,
    '2424',
    { enemyZoc: new Set(['2424']) }
  )
  assert.equal(zocOnly.allowed, true)

  const occupied = canPlaceReinforcement(
    catalog.hexes,
    { units: { e1: { id: 'e1', faction: 'PLA', hex: '2424', smallScale: false, steps: 2 } }, forts: {} },
    unit,
    '2424',
    { enemyZoc: new Set(['2424']) }
  )
  assert.equal(occupied.allowed, false)
  assert.equal(occupied.reason, 'enemy_occupied')
})
