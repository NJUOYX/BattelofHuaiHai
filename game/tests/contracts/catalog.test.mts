import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { loadCatalog, readInputs } from '../../data/loadCatalog.mts'

const source = readInputs()
const baseline = loadCatalog(source)
const copy = () => structuredClone(source)

test('T.data.refs', () => {
  // lobster-trace: hh.data.refs
  assert.deepEqual(baseline.scenarios.map(s => s.references.length), [169,169,170,180,169,169])
  for (const [i, scenario] of baseline.scenarios.entries()) {
    assert.ok(scenario.references.every(r => r.resolved))
    const fixture = copy()
    fixture.scenarios.scenarios[i].deployments[0].counterId = 'missing'
    const result = loadCatalog(fixture)
    assert.ok(result.scenarios[i].errors.some(e => e.includes('deployments[0]') && e.includes('missing') && e.includes(scenario.id)))
    assert.equal(result.scenarios[i].allowed, false)
    assert.equal(result.scenarios[i === 0 ? 1 : 0].allowed, true)
  }
  assert.ok(Object.isFrozen(baseline.catalog?.units.SHEET1_PLA_R00C00))
  assert.ok(!Object.isFrozen(source.counters.counters[0]))
})

test('T.data.unique', () => {
  // lobster-trace: hh.data.unique
  const f = copy()
  const d = f.scenarios.scenarios[2].deployments
  d.push({...d[0], hex:'0824'})
  const s = loadCatalog(f).scenarios[2]
  assert.ok(s.errors.some(e => e.includes('2310') && e.includes('0824') && e.includes(d[0].counterId)))
  assert.equal(s.allowed, false)
})

test('T.data.grid', () => {
  // lobster-trace: hh.data.grid
  assert.equal(baseline.catalog?.hexes['0824'].id, '0824')
  const f = copy()
  delete f.map_data.hexes.find(h => h.id === '0823')!.neighbors.S
  const out = loadCatalog(f)
  assert.ok(out.errors.some(e => e.includes('0823') && e.includes('0824')))
  assert.equal(out.catalog, null)
  assert.ok(out.scenarios.every(s => !s.allowed))
})

test('T.data.tables', () => {
  // lobster-trace: hh.data.tables
  // Independent transcription from the board, including the PLA retreat mark.
  const t = baseline.catalog!.tables
  assert.equal(t.crtPLA.rows[0].cells['2/1'].raw,'1/0')
  assert.equal(t.crtPLA.rows[5].cells['2/1'].raw,'0/1_')
  assert.equal(t.crtKMT.rows[5].cells['2/1'].raw,'1/2')
  assert.equal(t.prisonerTable.rows[3].cells['损3'].prisoners,1)
  const f = copy()
  delete f.game_tables.crtKMT.rows[5].cells['2/1']
  f.game_tables.crtPLA.rows[0].cells['2/1'].attacker.loss = 0
  delete f.game_tables.prisonerTable.rows[6].cells['政攻']
  const out = loadCatalog(f)
  assert.ok(out.errors.some(e => /crtKMT.*6.*2\/1/.test(e)))
  assert.ok(out.errors.some(e => /crtPLA.*1.*2\/1/.test(e)))
  assert.ok(out.errors.some(e => /prisonerTable.*7.*政攻/.test(e)))
  assert.equal(out.catalog, null)
})

test('T.data.edges', () => {
  // lobster-trace: hh.data.edges
  const f = copy()
  f.map_data.hexes.find(h => h.id === '0003')!.rivers = []
  const out = loadCatalog(f)
  assert.ok(out.errors.some(e => /rivers.*0003.*0004/.test(e)))
  assert.equal(out.catalog, null)
})

test('T.data.units', () => {
  // lobster-trace: hh.data.units
  const wrong = copy()
  wrong.counters.counters[0].formation='第六兵团'
  assert.equal(loadCatalog(wrong).catalog,null)
  const f = copy()
  f.counters.counters[0].formation = ''
  const out = loadCatalog(f)
  assert.ok(out.errors.some(e => e.includes('SHEET1_PLA_R00C00')))
  assert.equal(out.catalog, null)
  assert.deepEqual(baseline.roster.backRequired, ['SHEET2_KMT_R04C04','SHEET2_KMT_R04C05'])
})

test('T.data.placement', () => {
  // lobster-trace: hh.data.placement
  assert.equal(baseline.scenarios[2].errors.filter(e => /3011.*禁入/.test(e)).length, 4)
  const f = copy()
  const d = f.scenarios.scenarios[0].deployments
  d.find(v => v.counterId.includes('PLA'))!.hex = d[0].hex
  const out = loadCatalog(f)
  assert.ok(out.scenarios[0].errors.some(e => e.includes('敌我') && e.includes(d[0].hex)))
  assert.deepEqual(out.scenarios.map(s => s.allowed), [false,true,false,true,true,true])
})

test('T.data.roster', () => {
  // lobster-trace: hh.data.roster
  const r = baseline.roster
  assert.deepEqual(r.shortfall, {'第六兵团':4,'第八兵团':4})
  assert.ok(r.removed.includes('SHEET2_KMT_R07C03'))
  assert.equal(r.removed.length,9)
  assert.equal(r.armor.length,5)
  assert.deepEqual(r.reinforcement296,['SHEET2_KMT_R00C05'])
  assert.equal(r.missing.filter(x => x.includes('PLA')).length,17)
  const partition=[...r.initial,...r.candidates,...r.armor,...r.removed,...r.reserve,...r.reinforcement296]
  assert.equal(partition.length,234)
  assert.equal(new Set(partition).size,234)
  assert.equal(baseline.scenarios[2].allowed,false)
  const f = copy()
  f.scenarios.scenarios[2].deployments.push({counterId:r.armor[0],hex:'2424'})
  assert.ok(loadCatalog(f).scenarios[2].errors.some(e=>e.includes(r.armor[0]) && e.includes('待援')))
})

test('T.data.input', () => {
  // lobster-trace: hh.data.input
  const f = copy()
  f.scenarios.scenarios.pop()
  assert.ok(loadCatalog(f).errors.some(e=>e.includes('scen_6')))
  assert.throws(()=>readInputs(name=>name==='map_data.json' ? '{' : '{}'), /map_data.json/)
  assert.equal(baseline.errors.length,0,baseline.errors.slice(0,4).join('\n'))
  assert.equal(Object.keys(baseline.catalog!.units).length,390)
  assert.equal(Object.keys(baseline.catalog!.hexes).length,1128)
  const invalid=copy()
  invalid.map_data.edges.rivers[0]=null
  assert.throws(()=>loadCatalog(invalid),/map_data.json.*rivers/)
})

test('T.data.zones', () => {
  // lobster-trace: hh.data.zones
  assert.ok(baseline.scenarios[2].errors.some(e=>e.includes('1413') && e.includes('越界')))
  assert.ok(baseline.scenarios[2].warnings.some(e=>e.includes('2310') && e.includes('堆叠')))
  const f = copy()
  const id='SHEET2_KMT_R02C01'
  assert.ok(!baseline.scenarios[2].errors.some(e=>e.includes(id)))
  f.scenarios.scenarios[2].deployments.find(d=>d.counterId===id)!.hex='2618'
  assert.ok(loadCatalog(f).scenarios[2].errors.some(e=>e.includes(id) && e.includes('越界')))
})

test('T.data.report', async () => {
  // lobster-trace: hh.data.report
  const run=spawnSync(process.execPath,['game/data/audit.mts'],{encoding:'utf8'})
  assert.equal(run.status,1)
  const output=JSON.parse(run.stdout)
  assert.equal(output.scenarios.length,6)
  assert.equal(output.scenarios[2].references.length,170)
  assert.equal(output.scenarios[2].allowed,false)
  const { exitCode } = await import('../../data/audit.mts')
  assert.equal(exitCode({errors:['broken'],scenarios:[]}),2)
  assert.equal(exitCode({errors:[],scenarios:[{allowed:true}]}),0)
})
