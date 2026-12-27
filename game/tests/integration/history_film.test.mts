import test from 'node:test'
import assert from 'node:assert/strict'
import { buildScenario3Data } from '../../tools/release.mts'
import { SCENARIO_SPECS } from '../../scenarios/catalog.mts'
import {
  entArchiveCatalog,
  entValidateArchive,
  entLookupArchive,
  entDateBriefing,
} from '../../ent/archive.mts'
import {
  entCompareDateIntervals,
  entCompareTimeline,
  entBuildContrastLayers,
  entBuildContrastSummary,
} from '../../ent/contrast.mts'
import {
  entPickFilmHighlights,
  entCreateFilmPlan,
  entRenderKeepsake,
  entExportShareReplay,
  entImportShareReplay,
} from '../../ent/film.mts'

const data = buildScenario3Data()

test('T.archive.source', () => {
  // lobster-trace: hh.archive.source
  const cat = entArchiveCatalog()
  const ok = entValidateArchive(cat)
  assert.equal(ok.ok, true, ok.errors.join('; '))
  // Missing source, unverified status, or unlicensed image must fail validation
  const bad = entValidateArchive([
    { id: 'x1', kind: 'event', title: 'X', dateRange: ['1948-11-05', '1948-11-06'], source: '', locator: '', verificationStatus: 'draft', mediaBasis: 'unknown', image: 'foo.png' },
  ])
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.length >= 3)
})

test('T.archive.entry', () => {
  // lobster-trace: hh.archive.entry
  const xz = entLookupArchive('2310', 'scen_3')
  assert.ok(xz.some((e: any) => e.id === 'loc.2310'))
  const duyuming = entLookupArchive('person.duyuming')
  assert.equal(duyuming.length, 1)
  assert.equal(duyuming[0].title, '杜聿明')
})

test('T.archive.date', () => {
  // lobster-trace: hh.archive.date
  const b1 = entDateBriefing(SCENARIO_SPECS.scen_3, { month: '11月', days: '11-12日' }, [], true)
  assert.equal(b1.show, true)
  assert.ok(b1.entries.length > 0)
  // Reload with seenKeys must not repeat popup
  const b2 = entDateBriefing(SCENARIO_SPECS.scen_3, { month: '11月', days: '11-12日' }, b1.seenKeys, true)
  assert.equal(b2.show, false)
  // Disabled briefing never shows
  const b3 = entDateBriefing(SCENARIO_SPECS.scen_3, { month: '11月', days: '11-12日' }, [], false)
  assert.equal(b3.show, false)
})

test('T.contrast.time', () => {
  // lobster-trace: hh.contrast.time
  assert.equal(entCompareDateIntervals(['1948-11-15', '1948-11-16'], ['1948-11-11', '1948-11-12']), 'early')
  assert.equal(entCompareDateIntervals(['1948-11-15', '1948-11-16'], ['1948-11-17', '1948-11-18']), 'late')
  assert.equal(entCompareDateIntervals(['1948-11-15', '1948-11-16'], ['1948-11-14', '1948-11-15']), 'concurrent')
  assert.equal(entCompareDateIntervals(['1948-11-15', '1948-11-16'], null), 'not_occurred')

  // Scenario 3 covers Nov 11-18; Dec event must be out_of_scope
  const tl = entCompareTimeline(SCENARIO_SPECS.scen_3, { legacy: false, facts: [] }, entArchiveCatalog())
  const dec = tl.items.find((i: any) => i.id === 'evt.xuzhou_capture')
  assert.equal(dec.status, 'out_of_scope')
  // Legacy branch marks unrecorded in-scope events insufficient_data
  const leg = entCompareTimeline(SCENARIO_SPECS.scen_3, { legacy: true, facts: [] }, entArchiveCatalog())
  const suxian = leg.items.find((i: any) => i.id === 'evt.suxian_cut')
  assert.equal(suxian.status, 'insufficient_data')
})

test('T.contrast.map', () => {
  // lobster-trace: hh.contrast.map
  const entries = entArchiveCatalog()
  const simFrame = { units: { u1: { hex: '2310', side: 'PLA', steps: 2 } } }
  const hist = entBuildContrastLayers('historical', ['1948-11-11', '1948-11-12'], simFrame, entries)
  assert.equal(hist.historicalLayer.visible, true)
  assert.equal(hist.simulationLayer.visible, false)
  // Scattered points are never connected as a fake frontline polyline
  assert.equal(hist.historicalLayer.connectAsLine, false)
  assert.ok(hist.historicalLayer.missingCoords.length > 0)

  const overlay = entBuildContrastLayers('overlay', ['1948-11-11', '1948-11-12'], simFrame, entries)
  assert.equal(overlay.historicalLayer.visible, true)
  assert.equal(overlay.simulationLayer.visible, true)
  assert.equal(overlay.legend.length, 2)
})

test('T.contrast.summary', () => {
  // lobster-trace: hh.contrast.summary
  const branch = {
    legacy: false,
    facts: [{ frameIndex: 7, date: { month: '11月', days: '13-14日' }, controlChanges: [{ hex: '2016', from: 'KMT', to: 'PLA', isTown: true }], ledgerEntries: [] }],
  }
  const sum = entBuildContrastSummary(SCENARIO_SPECS.scen_3, branch, entArchiveCatalog())
  assert.match(sum.disclaimer, /不构成历史因果/)
  const sx = sum.entries.find((e: any) => e.id === 'evt.suxian_cut')
  assert.equal(sx.status, 'early')
  assert.equal(sx.simFrame, 7)
  assert.equal(sx.causalClaim, false)
})

test('T.film.pick', () => {
  // lobster-trace: hh.film.pick
  assert.equal(entPickFilmHighlights({ moments: [] }, 5).length, 0)
  const many = {
    moments: [
      { id: '1', type: 'underdog_victory', priority: 1, startFrame: 1, unitIds: ['a'], title: 'A' },
      { id: '2', type: 'annihilation', priority: 5, startFrame: 9, unitIds: ['a', 'b'], title: 'B' },
      { id: '3', type: 'encirclement', priority: 4, startFrame: 5, unitIds: ['a'], title: 'C' },
      { id: '4', type: 'heavy_damage', priority: 3, startFrame: 3, unitIds: ['a'], title: 'D' },
      { id: '5', type: 'town_capture', priority: 2, startFrame: 7, unitIds: ['a'], title: 'E' },
      { id: '6', type: 'town_capture', priority: 2, startFrame: 8, unitIds: ['a'], title: 'F' },
    ],
  }
  const picked = entPickFilmHighlights(many, 5)
  assert.equal(picked.length, 5)
  // Top 5 excludes #1 (priority 1), then sorted chronologically by startFrame ASC
  assert.deepEqual(picked.map((p: any) => p.id), ['4', '3', '5', '6', '2'])
})

test('T.film.play', () => {
  // lobster-trace: hh.film.play
  const five = [1, 2, 3, 4, 5].map(i => ({ id: 'm' + i, turn: i, startFrame: i * 2, title: '事件' + i, hex: '2310', detail: 'd' }))
  const hi = entCreateFilmPlan('highlight', five, 20, entArchiveCatalog())
  assert.ok(hi.totalMs >= 30000 && hi.totalMs <= 60000)
  const doc = entCreateFilmPlan('documentary', five, 20, entArchiveCatalog())
  assert.ok(doc.totalMs >= 120000 && doc.totalMs <= 300000)
  assert.equal(hi.writesCareer, false)
  const full = entCreateFilmPlan('full', five, 20)
  assert.equal(full.usesFullReview, true)
})

test('T.film.keepsake', () => {
  // lobster-trace: hh.film.keepsake
  const payload = {
    title: '<script>alert(1)</script> 淮海纪念',
    scenarioTitle: '剧本 3',
    seatLabel: '解放军',
    resultLabel: '获胜',
    highlights: [{ turn: 1, title: '<b>碾庄</b>', detail: 'test' }],
  }
  for (const kind of ['scorecard', 'poster', 'newspaper', 'booklet']) {
    const out = entRenderKeepsake(kind, payload)
    assert.ok(out.content.includes('模拟推演'))
    assert.ok(!out.content.includes('<script>'))
    assert.ok(out.content.includes('&lt;script&gt;'))
  }
})

test('T.film.share', () => {
  // lobster-trace: hh.film.share
  const state = {
    scenarioId: 'scen_3', turn: 2, vp: { PLA: 5, KMT: 2 }, seed: 999, cursor: 12, undo: {},
    review: { frames: [{ turn: 1, phase: 3, kind: 'move', loss: [0, 0], vp: [0, 0], units: [['SHEET1_PLA_R03C03', '2809', 2, '一纵']], control: [['2910', 'PLA']], forts: [] }] },
  }
  const exp = entExportShareReplay(state, { moments: [] }, { title: '分享样本' })
  assert.ok(exp.bytes <= exp.maxBytes)
  assert.ok(!exp.raw.includes('"seed"'))
  assert.ok(!exp.raw.includes('"cursor"'))
  assert.ok(!exp.raw.includes('"undo"'))

  const imp = entImportShareReplay(exp.raw, data.map, data.units)
  assert.equal(imp.ok, true)
  assert.equal(imp.canRegisterCareer, false)

  // Reject script injection, bad hex, and wrong version
  assert.equal(entImportShareReplay('{"x":"<script>"}', data.map, data.units).ok, false)
  assert.equal(entImportShareReplay(JSON.stringify({ shareSchemaVersion: 9, readOnly: true, frames: [] }), data.map, data.units).ok, false)
  assert.equal(entImportShareReplay(JSON.stringify({
    shareSchemaVersion: 1, readOnly: true,
    frames: [{ turn: 1, units: [['SHEET1_PLA_R03C03', '9999', 1, 'x']] }],
  }), data.map, data.units).ok, false)
})
