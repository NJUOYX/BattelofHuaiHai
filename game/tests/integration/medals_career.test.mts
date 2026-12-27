import test from 'node:test'
import assert from 'node:assert/strict'
import {
  entMedalCatalog,
  entEvaluateMedals,
  entCommitMedals,
  entBuildMedalGallery,
} from '../../ent/medals.mts'
import {
  entRatingConfigs,
  entEvaluateGrade,
  entEmptyProfile,
  entRegisterEndgame,
  entSummarizeCareer,
  entExportProfile,
  entImportProfile,
} from '../../ent/career.mts'
import {
  entBuildUnitService,
  entAggregateBattleCredits,
  entComputeHonourBoards,
} from '../../ent/honours.mts'

function memStore() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
}

function makeRichBranch(over: any = {}) {
  return {
    matchId: 'm-1',
    branchId: 'br-0',
    scenarioId: 'scen_3',
    legacy: false,
    hadUndo: false,
    facts: [
      {
        frameIndex: 1, turn: 1, kind: 'move',
        paths: [{ id: 'u1', side: 'PLA', formation: '一纵', kind: 'move', path: ['2809', '2810'], edges: 1 }],
        controlChanges: [{ hex: '2910', from: 'KMT', to: 'PLA', isTown: true, name: '碾庄集' }],
        unitLosses: [], ledgerEntries: [], supplyChanges: [],
      },
      {
        frameIndex: 2, turn: 1, kind: 'defend',
        fight: { battleId: 'b1', hex: '2910', side: 'PLA', attack: 6, defense: 3, raw: 4, roll: 4, column: '2:1', result: '1/2', settled: true },
        attackers: [{ id: 'u1', side: 'PLA', formation: '一纵', hex: '2809' }, { id: 'u2', side: 'PLA', formation: '一纵', hex: '2810' }],
        defenders: [{ id: 'k1', side: 'KMT', formation: '七兵团', hex: '2910' }],
        unitLosses: [{ id: 'k1', side: 'KMT', formation: '七兵团', hex: '2910', lostSteps: 3, eliminated: true }],
        ledgerEntries: [{ id: 'heavy:七兵团', side: 'PLA', delta: 4 }, { id: 'annih:七兵团', side: 'PLA', delta: 13 }],
        controlChanges: [{ hex: '2310', from: 'KMT', to: 'PLA', isTown: true, name: '徐州' }],
        paths: [], supplyChanges: [],
      },
    ],
    moments: [
      { id: 'm1', type: 'underdog_victory', side: 'PLA', startFrame: 2, unitIds: ['u1'], formation: '一纵', title: '以少胜多' },
      { id: 'm2', type: 'heavy_damage', side: 'PLA', startFrame: 2, unitIds: [], formation: '七兵团', title: '重创' },
      { id: 'm3', type: 'annihilation', side: 'PLA', startFrame: 2, unitIds: [], formation: '七兵团', title: '歼灭' },
      { id: 'm4', type: 'encirclement', side: 'PLA', startFrame: 2, unitIds: ['k1'], formation: '七兵团', title: '合围' },
      { id: 'm5', type: 'breakout', side: 'PLA', startFrame: 2, unitIds: ['u1'], formation: '一纵', title: '突围' },
      { id: 'm6', type: 'relief', side: 'PLA', startFrame: 2, unitIds: ['u1'], formation: '一纵', title: '解围' },
    ],
    ...over,
  }
}

test('T.medals.catalog', () => {
  // lobster-trace: hh.medals.catalog
  const cat = entMedalCatalog()
  assert.equal(cat.length, 40)
  assert.equal(new Set(cat.map((m: any) => m.id)).size, 40)
  // Verify exact category distribution: 8/6/5/5/6/6/4
  const counts: Record<string, number> = {}
  for (const m of cat) counts[m.category] = (counts[m.category] ?? 0) + 1
  assert.deepEqual(counts, { combat: 8, strategy: 6, defense: 5, survival: 5, history: 6, challenge: 6, hidden: 4 })

  // Every single medal has both hit and miss predicates
  const missCtx = {
    seat: 'PLA', outcome: null, battleCount: 0, maxAttackersInBattle: 0, maxEnemyLossInBattle: 0,
    cumulativeBattles: 0, townCaptures: 0, vpDiff: 0, cumulativeWins: 0, townsLost: 5, townRetakes: 0,
    maxDefenseStreak: 0, zeroLossDefenses: 0, finalControl: {}, ownLoss: 20, supplyCutsOwn: 3, factCount: 0,
    turn: 1, maxTurns: 4, touchedHexes: [], scenariosPlayedCount: 0, hadUndo: true, difficulty: 'easy',
    wonSidesCount: 0, moments: [],
  }
  const hitCtx = {
    seat: 'PLA', outcome: { winner: 'PLA', reason: 'bengbu_captured' }, battleCount: 10, maxAttackersInBattle: 3,
    maxEnemyLossInBattle: 4, cumulativeBattles: 120, townCaptures: 5, vpDiff: 15, cumulativeWins: 12,
    townsLost: 0, townRetakes: 2, maxDefenseStreak: 3, zeroLossDefenses: 2,
    finalControl: { '2310': 'PLA', '2910': 'PLA', '2016': 'PLA' }, ownLoss: 0, supplyCutsOwn: 0, factCount: 5,
    turn: 2, maxTurns: 4, touchedHexes: ['2018'], scenariosPlayedCount: 6, hadUndo: false, difficulty: 'hard',
    wonSidesCount: 2,
    moments: [
      { type: 'underdog_victory', side: 'PLA' }, { type: 'heavy_damage', side: 'PLA' },
      { type: 'annihilation', side: 'PLA' }, { type: 'encirclement', side: 'PLA' },
      { type: 'breakout', side: 'PLA' }, { type: 'relief', side: 'PLA' },
    ],
  }
  for (const m of cat) {
    assert.equal(Boolean(m.evaluate(missCtx)), false, `Expected miss for ${m.id}`)
    const special = {
      'def.keep_xuzhou': { ...hitCtx, seat: 'KMT', finalControl: { '2310': 'KMT' } },
      'srv.full_distance': { ...hitCtx, turn: 4, maxTurns: 4 },
      'chl.draw_master': { ...hitCtx, outcome: { winner: 'DRAW' } },
      'hid.liquidation_20': { ...hitCtx, outcome: { winner: 'PLA', reason: 'liquidation_20' } },
      'hid.empty_board': { ...hitCtx, outcome: { winner: 'PLA', reason: 'empty_board' } },
      'hid.all_isolated': { ...hitCtx, outcome: { winner: 'PLA', reason: 'all_isolated' } },
      'hid.phobia': { ...hitCtx, outcome: { winner: 'PLA', reason: 'main_force_phobia' } },
    }[m.id] ?? hitCtx
    assert.equal(Boolean(m.evaluate(special)), true, `Expected hit for ${m.id}`)
  }
})

test('T.medals.award', () => {
  // lobster-trace: hh.medals.award
  const br = makeRichBranch()
  const prof = entEmptyProfile()
  // In-game preview never writes profile
  const prev = entEvaluateMedals(br, prof, { seat: 'PLA', scenarioId: 'scen_3', vp: { PLA: 17, KMT: 5 } })
  assert.ok(prev.preview.length > 0)
  assert.equal(Object.keys(prof.medals).length, 0)
  // After valid endgame commit, medals unlock once and duplicate commit is idempotent
  const c1 = entCommitMedals(prof, br, { seat: 'PLA', scenarioId: 'scen_3', outcome: { winner: 'PLA', reason: 'vp' }, vp: { PLA: 17, KMT: 5 }, finalControl: { '2310': 'PLA' } })
  assert.ok(c1.newlyUnlocked.length > 0)
  const c2 = entCommitMedals(c1.profile, br, { seat: 'PLA', scenarioId: 'scen_3', outcome: { winner: 'PLA', reason: 'vp' }, vp: { PLA: 17, KMT: 5 }, finalControl: { '2310': 'PLA' } })
  assert.equal(c2.newlyUnlocked.length, 0)
})

test('T.medals.gallery', () => {
  // lobster-trace: hh.medals.gallery
  const empty = entBuildMedalGallery(entEmptyProfile())
  assert.equal(empty.total, 40)
  assert.equal(empty.unlockedCount, 0)
  // Hidden medals never leak name or condition before unlock
  const hid = empty.items.filter((i: any) => i.hidden)
  assert.equal(hid.length, 4)
  for (const h of hid) assert.equal(h.name, '？？？')
  // Unlocked medal with missing replay retains honour and explains reason
  const prof = entEmptyProfile()
  prof.medals['cbt.first_blood'] = { id: 'cbt.first_blood', unlockedAt: '2026-12-27', matchId: 'm-gone', frameIndex: 2 }
  const gal = entBuildMedalGallery(prof, () => false)
  const item = gal.items.find((i: any) => i.id === 'cbt.first_blood')
  assert.equal(item.unlocked, true)
  assert.equal(item.replayAvailable, false)
  assert.match(item.missingReason, /荣誉已保留/)
})

test('T.career.grade', () => {
  // lobster-trace: hh.career.grade
  const cfgs = entRatingConfigs()
  assert.equal(Object.keys(cfgs).length, 6)
  for (const sid of ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6']) {
    for (const side of ['PLA', 'KMT']) {
      assert.ok(cfgs[sid][side].dimensions.length === 5)
      const weightSum = cfgs[sid][side].dimensions.reduce((s: number, d: any) => s + d.weight, 0)
      assert.ok(Math.abs(weightSum - 1) < 1e-9)
    }
  }
  const br = makeRichBranch()
  const res = entEvaluateGrade('scen_3', 'PLA', br, { vp: { PLA: 12, KMT: 2 }, outcome: { winner: 'PLA', reason: 'vp' }, control: { '2310': 'PLA', '2910': 'PLA' } }, { '2310': { town: true }, '2910': { town: true } })
  assert.equal(res.ratingVersion, '1.0.0')
  assert.ok(['S', 'A', 'B', 'C', 'D'].includes(res.grade!))
  // Incomplete legacy branch must not assign a grade
  const leg = entEvaluateGrade('scen_3', 'PLA', { legacy: true, facts: [] }, { vp: { PLA: 5, KMT: 0 } })
  assert.equal(leg.grade, null)
  assert.equal(leg.total, null)
})

test('T.career.stats', () => {
  // lobster-trace: hh.career.stats
  const store = memStore()
  entRegisterEndgame(store, { matchId: 'm1', seat: 'PLA', scenarioId: 'scen_3', difficulty: 'standard', outcome: { winner: 'PLA', reason: 'vp' }, activeMs: 60000 })
  entRegisterEndgame(store, { matchId: 'm2', seat: 'PLA', scenarioId: 'scen_3', difficulty: 'hard', outcome: { winner: 'DRAW', reason: 'vp' } })
  entRegisterEndgame(store, { matchId: 'm3', seat: 'PLA', scenarioId: 'scen_3', difficulty: 'hard', outcome: { winner: 'KMT', reason: 'vp' }, activeMs: 90000 })
  // CPU and external import must NOT be counted
  const cpuSkip = entRegisterEndgame(store, { matchId: 'm4', seat: 'KMT', seatType: 'cpu', outcome: { winner: 'KMT' } })
  assert.equal(cpuSkip.skipped, true)
  const impSkip = entRegisterEndgame(store, { matchId: 'm5', seat: 'PLA', source: 'import', outcome: { winner: 'PLA' } })
  assert.equal(impSkip.skipped, true)

  const sum = entSummarizeCareer(JSON.parse(store.getItem('huaihai.ent.profile.v1')!))
  assert.equal(sum.wins + sum.draws + sum.losses, sum.total)
  assert.equal(sum.total, 3)
  assert.equal(sum.mixedDifficulty, true)
  assert.equal(sum.totalActiveMs, 150000)
  // Empty sample shows 暂无
  const emptySum = entSummarizeCareer(entEmptyProfile())
  assert.equal(emptySum.winRateText, '暂无')
  assert.equal(emptySum.totalActiveMs, null)
})

test('T.career.once', () => {
  // lobster-trace: hh.career.once
  const store = memStore()
  const r1 = entRegisterEndgame(store, { matchId: 'same-m', seat: 'PLA', scenarioId: 'scen_3', outcome: { winner: 'PLA', reason: 'vp' } })
  assert.equal(r1.ok, true)
  assert.equal(r1.duplicate, false)
  // Same matchId + seat duplicate rejected idempotently
  const r2 = entRegisterEndgame(store, { matchId: 'same-m', seat: 'PLA', scenarioId: 'scen_3', outcome: { winner: 'PLA', reason: 'vp' } })
  assert.equal(r2.duplicate, true)
  // Different matchId (even same seed) counts independently
  const r3 = entRegisterEndgame(store, { matchId: 'new-m', seat: 'PLA', scenarioId: 'scen_3', outcome: { winner: 'PLA', reason: 'vp' } })
  assert.equal(r3.duplicate, false)
  assert.equal(Object.keys(r3.profile.records).length, 2)
  // Write failure preserves previous state cleanly
  const failStore = { getItem: (k: string) => store.getItem(k), setItem: () => { throw new Error('IO') } }
  const rFail = entRegisterEndgame(failStore, { matchId: 'fail-m', seat: 'PLA', outcome: { winner: 'PLA' } })
  assert.equal(rFail.ok, false)
  assert.equal(Object.keys(JSON.parse(store.getItem('huaihai.ent.profile.v1')!).records).length, 2)
})

test('T.career.port', () => {
  // lobster-trace: hh.career.port
  const store = memStore()
  const r = entRegisterEndgame(store, { matchId: 'm-exp', seat: 'PLA', scenarioId: 'scen_3', outcome: { winner: 'PLA' } })
  const raw = entExportProfile(r.profile)
  const m1 = entImportProfile(raw, entEmptyProfile())
  assert.equal(m1.ok, true)
  assert.equal(m1.addedRecords, 1)
  // Re-importing same profile does not duplicate
  const m2 = entImportProfile(raw, m1.profile)
  assert.equal(m2.addedRecords, 0)
  // Truncated / unknown version rejected
  assert.equal(entImportProfile('{bad', m1.profile).ok, false)
  assert.equal(entImportProfile(JSON.stringify({ profileSchemaVersion: 99, records: {}, medals: {} }), m1.profile).ok, false)
})

test('T.honours.service', () => {
  // lobster-trace: hh.honours.service
  const br = makeRichBranch()
  // Simulate formation reassignment (中野十一纵 -> 华野十一纵)
  br.facts.push({
    frameIndex: 3, turn: 2, kind: 'rail',
    paths: [{ id: 'u1', side: 'PLA', formation: '华野十一纵', kind: 'rail', path: ['2810', '2710', '2610'], edges: 2 }],
    controlChanges: [], unitLosses: [], ledgerEntries: [], supplyChanges: [],
  })
  const svc = entBuildUnitService(br)
  assert.equal(svc.records.u1.marchEdges, 1)
  assert.equal(svc.records.u1.railEdges, 2)
  assert.equal(svc.records.u1.formationTimeline.length, 2)
  assert.equal(svc.records.u1.formationTimeline[0].formation, '一纵')
  assert.equal(svc.records.u1.formationTimeline[1].formation, '华野十一纵')
})

test('T.honours.credit', () => {
  // lobster-trace: hh.honours.credit
  const br = makeRichBranch()
  const credits = entAggregateBattleCredits(br)
  assert.equal(credits.battles.length, 1)
  assert.equal(credits.battles[0].sharedCredit, true)
  assert.equal(credits.participations.u1, 1)
  assert.equal(credits.participations.u2, 1)
  // Global enemy loss counted ONCE (3 steps), NOT doubled to 6!
  assert.equal(credits.globalTotalLoss, 3)
})

test('T.honours.rank', () => {
  // lobster-trace: hh.honours.rank
  const br = {
    facts: [
      { frameIndex: 1, turn: 1, kind: 'move', paths: [
        { id: 'a', side: 'PLA', formation: '一纵', kind: 'move', path: ['0101', '0102', '0103'], edges: 2 },
        { id: 'b', side: 'PLA', formation: '二纵', kind: 'move', path: ['0201', '0202', '0203'], edges: 2 },
      ], controlChanges: [], unitLosses: [], ledgerEntries: [] },
    ],
    moments: [],
  }
  const boards = entComputeHonourBoards(entBuildUnitService(br), [])
  // Ties preserved for mobility board; zero-sample boards empty
  assert.equal(boards.mobility.length, 2)
  assert.equal(boards.offense.length, 0)
})
