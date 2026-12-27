import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  entCreateAmbienceMixer,
  entMeasurePerfStats,
} from '../../ent/ambience.mts'
import {
  entResolveLaunch,
  entHallEntries,
} from '../../ent/hall.mts'
import {
  entChallengeCatalog,
  entEvaluateChallenges,
  entTrackUndoChallenge,
  entCreateCollectionStore,
  entCompareRecords,
  entPrepareRematch,
} from '../../ent/collection.mts'
import { entCreateBranchTracker } from '../../ent/moments.mts'

function memStore(initial: Record<string, string> = {}) {
  const m = new Map<string, string>(Object.entries(initial))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
}

test('T.ambience.sound', () => {
  // lobster-trace: hh.ambience.sound
  const store = memStore()
  let stops = 0, starts = 0, cues = 0
  const mixer = entCreateAmbienceMixer(store, {
    createLoopPlayer: () => ({ start: () => { starts++ }, stop: () => { stops++ } }),
    playBattleCue: () => { cues++ },
  })
  // Silent before first user gesture
  assert.equal(mixer.triggerBattle('attack'), false)
  mixer.unlock()
  mixer.setChannel('ambient', 30)
  mixer.setChannel('music', 20)
  assert.deepEqual(mixer.getActiveChannels().sort(), ['ambient', 'music'])
  assert.equal(mixer.triggerBattle('attack'), true)
  assert.equal(cues, 1)
  // Switching scenes stops old loops without stacking
  mixer.switchScene('hall')
  assert.ok(stops >= 2)
  // Master mute overrides all channels
  mixer.setMasterMuted(true)
  assert.equal(mixer.getActiveChannels().length, 0)
  assert.equal(mixer.triggerBattle('battle'), false)
  // Preferences persist across instances
  const reloaded = entCreateAmbienceMixer(store)
  assert.equal(reloaded.getPref().ambient, 30)
  assert.equal(reloaded.getPref().masterMuted, true)
})

test('T.ambience.scene', () => {
  // lobster-trace: hh.ambience.scene
  const src = readFileSync(new URL('../../ui/ambience.js', import.meta.url), 'utf8')
  assert.ok(src.includes('pointer-events'))
  assert.ok(src.includes('aria-hidden'))
  assert.ok(src.includes('reducedMotion'))
  const html = readFileSync(new URL('../../ui/release.html', import.meta.url), 'utf8')
  assert.ok(html.includes('id="entDecor" pointer-events="none" aria-hidden="true"'))
})

test('T.ambience.offline', () => {
  // lobster-trace: hh.ambience.offline
  const store = memStore()
  const badMixer = entCreateAmbienceMixer(store, {
    createLoopPlayer: () => { throw new Error('AudioDecodeError') },
    playBattleCue: () => { throw new Error('AudioDecodeError') },
  })
  badMixer.unlock()
  badMixer.setChannel('music', 50)
  assert.equal(badMixer.triggerBattle('dice'), false)
  assert.ok(badMixer.getWarnings().length >= 1)

  const perf = entMeasurePerfStats({ bundleBytes: 2000000, coldStartMs: [7, 8, 9], selectMs: [1, 2, 3, 4, 10], exportMs: 5, entStorageBytes: 1234 })
  assert.equal(perf.budgetStatus, 'measured_only')
  assert.equal(perf.coldStartMedianMs, 8)
  assert.equal(perf.selectP95Ms, 10)
})

test('T.hall.launch', () => {
  // lobster-trace: hh.hall.launch
  // Default upgrade keeps direct board launch
  const empty = entResolveLaunch({ enabled: true, hall: true, showHallOnLaunch: false }, memStore())
  assert.equal(empty.initialScreen, 'board')
  assert.equal(empty.autoStartNewGame, false)
  assert.equal(empty.canContinue, false)
  // Broken recent slot does not overwrite valid slot
  const store = memStore({
    'huaihai.scen3.v2': '{broken-json',
    'huaihai.scen_1.v2': JSON.stringify({ state: { turn: 3, rev: 12 } }),
  })
  const res = entResolveLaunch({ enabled: true, hall: true, showHallOnLaunch: true }, store)
  assert.equal(res.initialScreen, 'hall')
  assert.equal(res.validSlots.length, 1)
  assert.equal(res.brokenSlots.length, 1)
  assert.equal(store.getItem('huaihai.scen3.v2'), '{broken-json')
})

test('T.hall.browse', () => {
  // lobster-trace: hh.hall.browse
  const allOn = entHallEntries({ enabled: true })
  assert.ok(allOn.every((e: any) => e.available))
  const allOff = entHallEntries({ enabled: false })
  assert.equal(allOff.find((e: any) => e.id === 'medals')!.available, false)
  // M18 review and settings remain accessible when entertainment is off
  assert.equal(allOff.find((e: any) => e.id === 'review')!.available, true)
  assert.equal(allOff.find((e: any) => e.id === 'settings')!.available, true)
})

test('T.collection.goals', () => {
  // lobster-trace: hh.collection.goals
  const cat = entChallengeCatalog('scen_3', false)
  assert.equal(cat.length, 7)
  assert.equal(cat.find((c: any) => c.id === 'history_match')!.available, false)

  const branch = {
    legacy: false, hadUndo: false,
    facts: [{ frameIndex: 1, unitLosses: [{ side: 'PLA', lostSteps: 5 }], controlChanges: [] }],
  }
  const state = { scenarioId: 'scen_3', turn: 3, outcome: { winner: 'PLA', reason: 'vp' }, ledger: [{ id: 'heavy:七兵团', side: 'PLA' }] }
  const ev = entEvaluateChallenges(['preserve', 'speedrun', 'hold_town', 'annihilate', 'underdog_win', 'no_undo'], branch, state, null, 'PLA')
  assert.equal(ev.results.find((r: any) => r.id === 'preserve')!.status, 'passed')
  assert.equal(ev.results.find((r: any) => r.id === 'speedrun')!.status, 'passed')
  assert.equal(ev.results.find((r: any) => r.id === 'hold_town')!.status, 'passed')
  assert.equal(ev.results.find((r: any) => r.id === 'annihilate')!.status, 'passed')
  assert.equal(ev.results.find((r: any) => r.id === 'underdog_win')!.status, 'failed')
  assert.equal(ev.results.find((r: any) => r.id === 'no_undo')!.status, 'passed')
  assert.ok(ev.results.every((r: any) => r.affectsOutcome === false))
})

test('T.collection.undo', () => {
  // lobster-trace: hh.collection.undo
  const store = memStore()
  const tracker = entCreateBranchTracker(store)
  tracker.startNew('scen_3')
  const mid = tracker.getCurrent().matchId
  // Rejected undo & review step back do NOT disqualify
  assert.equal(entTrackUndoChallenge(tracker, 'undo', false).disqualified, false)
  assert.equal(entTrackUndoChallenge(tracker, 'undo', true, true).disqualified, false)
  // Accepted undo disqualifies permanently even after reloading old pre-undo slot
  assert.equal(entTrackUndoChallenge(tracker, 'undo', true).disqualified, true)
  tracker.attachLoad({ scenarioId: 'scen_3', rev: 1 }, mid)
  assert.equal(tracker.getCurrent().hadUndo, true)
})

test('T.collection.notes', () => {
  // lobster-trace: hh.collection.notes
  const col = entCreateCollectionStore(memStore())
  const b1 = col.bookmarkBattle({ matchId: 'm1', battleId: 'b1', frameIndex: 4, label: '碾庄' })
  const b2 = col.bookmarkBattle({ matchId: 'm1', battleId: 'b1', frameIndex: 4, label: '碾庄' })
  assert.equal(b1.duplicate, false)
  assert.equal(b2.duplicate, true)
  const n = col.addNote('m1', 'br-0', 4, '<img src=x onerror=alert(1)> 关键节点')
  const renderedOk = col.renderNoteItem(n.note, [1, 2, 4])
  assert.ok(!renderedOk.html.includes('<img'))
  assert.match(renderedOk.status, /帧 #4/)
  const renderedMissing = col.renderNoteItem(n.note, [1, 2])
  assert.match(renderedMissing.status, /不可定位/)
  // External import cannot bookmark as official match record
  assert.equal(col.bookmarkMatch({ matchId: 'ext', source: 'import' }).ok, false)
})

test('T.collection.retry', () => {
  // lobster-trace: hh.collection.retry
  const a = { matchId: 'm1', scenarioId: 'scen_3', rules: 'HH-0.1-SCEN3', difficulty: 'standard', vp: { PLA: 10, KMT: 4 }, initialConfig: { scenarioId: 'scen_3', seed: 123, cursor: 9, options: {} } }
  const b = { matchId: 'm2', scenarioId: 'scen_3', rules: 'HH-0.1-SCEN3', difficulty: 'hard', vp: { PLA: 14, KMT: 2 } }
  const cmp = entCompareRecords(a, b)
  assert.equal(cmp.comparable, false)
  assert.match(cmp.summary, /难度不同/)
  // Clean rematch strips seed/cursor and requires confirmation
  const rm = entPrepareRematch(a, 'm-rematch')
  assert.equal(rm.ok, true)
  assert.equal(rm.requiresConfirm, true)
  assert.equal('seed' in rm, false)
  // Missing initialConfig refuses fabricated rematch
  assert.equal(entPrepareRematch(b, 'm-fail').ok, false)
})
