import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { runInNewContext } from 'node:vm'
import {
  createCampaign,
  exportSave,
  importSave,
  safeImportSave,
  createCampaignStorage,
} from '../../core/campaign.mts'
import { buildScenario3Data, buildRelease } from '../../tools/release.mts'

const scenData = buildScenario3Data()

function advanceToPhase(game: any, state: any, targetPhase: number) {
  let s = state
  let guard = 0
  while (s.phase !== targetPhase && !s.outcome && guard++ < 20) {
    s = game.apply(s, { type: 'next', version: s.rev })
  }
  return s
}

function findLegalMove(game: any, state: any, faction: string) {
  for (const u of Object.values(state.units) as any[]) {
    if (!u.hex || u.side !== faction || u.done) continue
    const r = game.routes(state, u.id, false)
    const keys = Object.keys(r)
    if (keys.length) return { id: u.id, path: r[keys[0]].path, dest: keys[0] }
  }
  return null
}

function findLegalAttack(game: any, state: any, faction: string) {
  const enemies = (Object.values(state.units) as any[]).filter(u => u.hex && u.side !== faction)
  const targetHexes = [...new Set(enemies.map(u => u.hex))]
  for (const to of targetHexes) {
    const adj = (Object.values(state.units) as any[]).filter(
      u => u.hex && u.side === faction && !u.done && !state.forts[u.hex] && game.stat(u, 'attack') > 0 && Object.values(scenData.map[to].n).includes(u.hex)
    )
    if (!adj.length) continue
    for (let i = 1; i <= Math.min(adj.length, 6); i++) {
      const ids = adj.slice(0, i).map(u => u.id)
      try {
        game.odds(state, ids, to, {}, {})
        return { ids, to }
      } catch {
        continue
      }
    }
  }
  return null
}

function resolveAnyPending(game: any, state: any) {
  let s = state
  let guard = 0
  while (s.pending && !s.outcome && guard++ < 20) {
    if (s.pending.kind === 'defend') s = game.apply(s, { type: 'defend', version: s.rev })
    else s = game.apply(s, { type: 'choose', value: s.pending.options[0], version: s.rev })
  }
  return s
}

function playTurn(game: any, state: any, didMove: { value: boolean }, didBattle: { value: boolean }) {
  let s = state
  // Phase 0 -> 1 -> 2 -> 3 (PLA Action 1)
  s = advanceToPhase(game, s, 3)
  if (s.outcome) return s

  if (!didMove.value) {
    const mv = findLegalMove(game, s, 'PLA')
    if (mv) {
      s = game.apply(s, { type: 'move', id: mv.id, path: mv.path, version: s.rev })
      s = resolveAnyPending(game, s)
      didMove.value = true
    }
  }
  if (!s.outcome && !didBattle.value) {
    s = game.apply(s, { type: 'combat', version: s.rev })
    const atk = findLegalAttack(game, s, 'PLA')
    if (atk) {
      s = game.apply(s, { type: 'attack', ids: atk.ids, to: atk.to, version: s.rev })
      s = resolveAnyPending(game, s)
      didBattle.value = true
    }
  }
  if (s.outcome) return s

  // Finish remaining phases up to phase 7 (End) and close the turn
  s = advanceToPhase(game, s, 7)
  if (!s.outcome) s = game.apply(s, { type: 'next', version: s.rev })
  return s
}

test('T.release.engage', () => {
  // lobster-trace: hh.release.engage
  const game=createCampaign(scenData)
  let state=advanceToPhase(game,game.start(13),3)
  state=game.apply(state,{type:'combat',version:state.rev})
  const atk=findLegalAttack(game,state,'PLA')!
  assert.ok(atk)
  let raw=exportSave(state)
  const html=buildRelease()
  const boot=()=>{
    const elements:any={}
    const get=(k:string)=>elements[k]??={clientWidth:900,clientHeight:650,style:{},dataset:{},
      setAttribute(){},classList:{toggle(){}},querySelectorAll(){return []}}
    const ctx:any={window:{},structuredClone,localStorage:{getItem:()=>raw,setItem:(_:string,x:string)=>raw=x},
      document:{getElementById:get,body:get('bodyNode')}}
    runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1],ctx)
    assert.ok(get('overlay').innerHTML.includes('<use href="#atlas-'), 'map should show cropped counters')
    assert.ok(!get('action').innerHTML.includes('base64,'), 'do not duplicate sheets in cards')
    return (key:string)=>{
      const sidebar=get('action')
      assert.ok(sidebar.innerHTML.includes('data-action="'+key+'"'),'missing control '+key)
      sidebar.onclick({target:{closest:()=>({dataset:{action:key}})}})
    }
  }
  const click=boot()
  click('target:'+atk.to)
  for(const id of atk.ids)click('join:'+id)
  click('attack')
  assert.equal(importSave(raw,game).pending.to,atk.to)
  boot()('defend')
  const after=importSave(raw,game)
  assert.equal(after.cursor,state.cursor+1)
  assert.equal(after.last.to,atk.to)
})

test('T.release.resolve', () => {
  // lobster-trace: hh.release.resolve
  const game=createCampaign(scenData,[4])
  const start=game.start(7)
  start.phase=3;start.air=4;start.forts={}
  for(const u of game.list(start))u.hex=null
  const ids=['SHEET1_PLA_R03C03','SHEET1_PLA_R03C04']
  for(const k of ids)start.units[k].hex='2809'
  const guard='SHEET2_KMT_R05C09'
  start.units[guard].hex='2810'
  const submit=(s:any,type:string,args:any={})=>game.apply(s,{type,version:s.rev,...args})
  const cmd={ids,to:'2810'}
  assert.throws(()=>submit(start,'attack',{...cmd,air:true}))
  const pending=submit(start,'attack',cmd)
  const air=submit(pending,'defend',{air:true})
  assert.equal(air.air,2)
  assert.equal(air.last.defense,5)
  let s=submit(pending,'defend')
  assert.equal(s.pending.kind,'loss')
  s=submit(s,'choose',{value:ids[1]})
  assert.equal(s.formationLosses['第七兵团'],1)
  assert.equal(s.pending.kind,'retreat')
  s=importSave(exportSave(s),game)
  s=submit(s,'choose',{value:'2811'})
  assert.equal(s.pending.kind,'advance')
  s=submit(s,'choose',{value:ids[0]})
  assert.equal(s.units[guard].hex,'2811')
  assert.equal(s.units[ids[0]].hex,'2810')
  assert.equal(s.cursor,1)
})

test('T.release.offline', () => {
  // lobster-trace: hh.release.offline
  const html = buildRelease()
  const disk = readFileSync(new URL('../../huaihai.html', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  assert.equal(disk, html)
  assert.doesNotMatch(html, /<(?:script|link)[^>]*(?:src|href)=|<image[^>]*href="(?!data:)/i)
  assert.ok(html.includes('data:image/svg+xml;base64,'))
  assert.ok(!html.includes('data:image/webp;base64,'))
  assert.equal(html.match(/<symbol id="atlas-/g)?.length, 234)

  const tempDir = mkdtempSync(join(tmpdir(), '离线测试 淮海战役 '))
  try {
    const target = join(tempDir, 'huaihai.html')
    cpSync(new URL('../../huaihai.html', import.meta.url), target)
    const copied = readFileSync(target, 'utf8')
    const match = copied.match(/<script>([\s\S]*?)<\/script>/)
    assert.ok(match, 'inline script missing')
    const ctx: any = {
      window: {},
      structuredClone,
      localStorage: { getItem: () => null, setItem: () => {} },
      document: {
        getElementById: () => null,
        body: { classList: { toggle: () => {} } },
        querySelector: () => null,
      },
      DOMPoint: class { x: number; y: number; constructor(x: number, y: number) { this.x = x; this.y = y } },
      URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
      Blob: class {},
      setTimeout: () => 0,
      alert: () => {},
    }
    ctx.window = ctx
    runInNewContext(match[1], ctx, { filename: 'huaihai.offline.js' })
    assert.ok(ctx.campaignApi, 'campaignApi not exposed')
    const g = ctx.campaignApi.createCampaign(ctx.campaignData, [2, 3])
    const s = g.start(42)
    const info = g.selectHex(s, '2310')
    assert.equal(info.hex.id, '2310')
    assert.equal(info.hex.name, '徐州')
    assert.ok(info.units.length > 0)
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
})

test('T.release.reject', () => {
  // lobster-trace: hh.release.reject
  const game = createCampaign(scenData, [2, 3, 4, 5])
  const s0 = game.start(11)
  const current = game.apply(s0, { type: 'next', version: s0.rev })
  const backing = new Map<string, string>()
  const store = createCampaignStorage(
    { getItem: (k: string) => backing.get(k) ?? null, setItem: (k: string, v: string) => { backing.set(k, v) } },
    game
  )
  assert.equal(store.save(current), true)
  const savedBefore = backing.get('huaihai.scen3.v2')
  const stateBefore = structuredClone(current)

  const truncated = safeImportSave('{"schemaVersion":2,"state":{', current, store, game)
  assert.equal(truncated.ok, false)
  assert.match(truncated.error, /JSON|解析/)

  const badVer = safeImportSave(
    JSON.stringify({ schemaVersion: 999, rulesVersion: 'HH-0.1-SCEN3', dataVersion: '1.0.0', scenarioId: 'scen_3', state: current }),
    current,
    store,
    game
  )
  assert.equal(badVer.ok, false)
  assert.match(badVer.error, /版本/)

  const badUnitState = structuredClone(current)
  badUnitState.units.FAKE_UNIT_999 = { id: 'FAKE_UNIT_999', hex: '2310', side: 'KMT', steps: 2 }
  const badUnit = safeImportSave(exportSave(badUnitState), current, store, game)
  assert.equal(badUnit.ok, false)
  assert.match(badUnit.error, /单位|FAKE_UNIT_999/)

  assert.deepEqual(current, stateBefore)
  assert.equal(backing.get('huaihai.scen3.v2'), savedBefore)
})

test('T.release.export', () => {
  // lobster-trace: hh.release.export
  const gameA = createCampaign(scenData, [2, 3, 4, 6, 1, 2, 3, 4])
  let s = gameA.start(7)
  s = advanceToPhase(gameA, s, 3)
  const atk = findLegalAttack(gameA, s, 'PLA')
  assert.ok(atk, 'expected legal opening attack')
  // Move a unit from a different formation so both movement and attack succeed in Phase 3
  const atkFormations = new Set(atk.ids.map(k => s.units[k].independent ? k : s.units[k].formation))
  let mv: any = null
  for (const u of Object.values(s.units) as any[]) {
    if (!u.hex || u.side !== 'PLA' || u.done || atkFormations.has(u.independent ? u.id : u.formation)) continue
    const r = gameA.routes(s, u.id, false)
    const keys = Object.keys(r)
    if (keys.length) { mv = { id: u.id, path: r[keys[0]].path, dest: keys[0] }; break }
  }
  assert.ok(mv, 'expected legal opening move')
  s = gameA.apply(s, { type: 'move', id: mv.id, path: mv.path, version: s.rev })
  s = gameA.apply(s, { type: 'combat', version: s.rev })
  s = gameA.apply(s, { type: 'attack', ids: atk.ids, to: atk.to, version: s.rev })
  assert.ok(s.pending, 'expected pending defend decision')

  const exported = exportSave(s)
  const gameB = createCampaign(scenData, [2, 3, 4, 6, 1, 2, 3, 4])
  const loaded = importSave(exported, gameB)
  assert.equal(loaded.turn, s.turn)
  assert.deepEqual(loaded.date, s.date)
  assert.equal(loaded.phase, s.phase)
  assert.deepEqual(loaded.vp, s.vp)
  assert.equal(loaded.air, s.air)
  assert.equal(loaded.replacements, s.replacements)
  assert.deepEqual(loaded.supply, s.supply)
  assert.equal(loaded.cursor, s.cursor)
  assert.deepEqual(loaded.pending, s.pending)
  assert.equal(loaded.units[mv.id].hex, s.units[mv.id].hex)

  const resumed = resolveAnyPending(gameB, loaded)
  assert.equal(resumed.pending, null)
  assert.ok(resumed.rev > loaded.rev)
})

test('T.release.game', () => {
  // lobster-trace: hh.release.game
  const begin=(game:any,seed:number)=>{
    let state=game.opening(seed)
    const seal=()=>game.apply(state,{type:'seal',version:state.rev})
    state=seal()
    while(state.opening.stage==='damage'){
      const unit=game.list(state).find((u:any)=>game.setup.eligible(u,state.opening.due[0]))
      state=game.apply(state,{type:'assign',id:unit.id,version:state.rev})
    }
    return seal()
  }
  // Game 1: continuous Turns 1..4 (11-12日 -> 17-18日)
  const g1 = createCampaign(scenData, Array(240).fill(3))
  let s1 = begin(g1,101)
  const moved1 = { value: false }
  const fought1 = { value: false }
  assert.equal(s1.date.days, '11-12日')
  for (let t = 1; t <= 4; t++) {
    s1 = playTurn(g1, s1, moved1, fought1)
    if (s1.outcome) break
  }
  assert.equal(moved1.value, true)
  assert.equal(fought1.value, true)
  assert.equal(s1.turn, 4)
  assert.equal(s1.date.days, '17-18日')
  assert.ok(s1.outcome, 'expected Turn 4 outcome')
  assert.ok(s1.outcome.breakdown, 'expected auditable score breakdown')
  assert.throws(() => g1.apply(s1, { type: 'next', version: s1.rev }), /FINISHED/)

  // Game 2: cross-session export after Turn 2, resume into fresh engine instance through Turn 4
  const g2a = createCampaign(scenData, Array(240).fill(4))
  let s2 = begin(g2a,202)
  const moved2 = { value: false }
  const fought2 = { value: false }
  s2 = playTurn(g2a, s2, moved2, fought2)
  s2 = playTurn(g2a, s2, moved2, fought2)
  assert.equal(s2.turn, 3)
  assert.equal(s2.date.days, '15-16日')
  const raw = exportSave(s2)

  const g2b = createCampaign(scenData, Array(240).fill(4))
  let s2Resumed = importSave(raw, g2b)
  assert.deepEqual(s2Resumed.date, s2.date)
  assert.equal(s2Resumed.rev, s2.rev)
  for (let t = 3; t <= 4; t++) {
    s2Resumed = playTurn(g2b, s2Resumed, moved2, fought2)
    if (s2Resumed.outcome) break
  }
  assert.equal(s2Resumed.turn, 4)
  assert.equal(s2Resumed.date.days, '17-18日')
  assert.ok(s2Resumed.outcome)
  assert.ok(s2Resumed.outcome.breakdown)
  assert.throws(() => g2b.apply(s2Resumed, { type: 'next', version: s2Resumed.rev }), /FINISHED/)
})

test('T.release.viewer', () => {
  // lobster-trace: hh.release.viewer
  const game = createCampaign(scenData, [2, 3])
  const state = game.start(5)
  const backing = new Map<string, string>()
  const store = createCampaignStorage(
    { getItem: (k: string) => backing.get(k) ?? null, setItem: (k: string, v: string) => { backing.set(k, v) } },
    game
  )
  assert.equal(store.save(state), true)
  const snapshot = backing.get('huaihai.scen3.v2')

  assert.equal(existsSync(new URL('../../../viewer/index.html', import.meta.url)), true)
  assert.equal(existsSync(new URL('../../../viewer/bundle_data.js', import.meta.url)), true)
  const viewerHtml = readFileSync(new URL('../../../viewer/index.html', import.meta.url), 'utf8')
  assert.match(viewerHtml, /value="scen_3"/)
  assert.match(viewerHtml, /toggleEditMode/)
  assert.match(viewerHtml, /e\.key === 'e' \|\| e\.key === 'E'/)
  assert.doesNotMatch(viewerHtml, /huaihai\.scen3\.v2/)
  assert.equal(backing.get('huaihai.scen3.v2'), snapshot)
})
