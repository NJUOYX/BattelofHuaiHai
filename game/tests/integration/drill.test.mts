import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {loadCatalog} from '../../data/loadCatalog.mts'
import {buildDrill, standalone} from '../../tools/build.mts'
import {createDrill} from '../../core/drill.mts'

const catalog=loadCatalog().catalog!
const data=buildDrill(catalog)
const game=createDrill(data)
const start=game.start()
const move={type:'move',ids:['A'],to:'2911',side:'PLA',revision:0}
const attack={type:'attack',ids:['C','D'],to:'2810',side:'PLA',revision:1}
const moved=game.dispatch(start,move).state
const fought=game.dispatch(moved,attack,()=>1).state
const blue=game.dispatch(fought,{type:'handoff',side:'PLA',revision:2}).state
const reply={type:'attack',ids:['F','G'],to:'2911',side:'KMT',revision:3}

test('T.play.select',()=>{
  // lobster-trace: hh.play.select
  const before=structuredClone(start)
  const p=game.preview(start,{...move,ids:['B']})
  assert.deepEqual(p.ids,['B'])
  assert.equal(p.cost,1)
  assert.deepEqual(start,before)
})

test('T.play.move',()=>{
  // lobster-trace: hh.play.move
  assert.equal(start.units.A.mp,3)
  assert.equal(moved.units.A.hex,'2911')
  assert.equal(moved.units.A.mp,2)
  assert.equal(moved.units.B.hex,'2912')
  assert.equal(moved.cursor,0)
})

test('T.play.combat',()=>{
  // lobster-trace: hh.play.combat
  assert.equal(fought.units.C.steps,1)
  assert.equal(fought.units.D.steps,2)
  assert.equal(fought.units.E.steps,2)
  assert.equal(fought.cursor,1)
  assert.match(fought.log.at(-1),/6.*3.*2\/1.*骰 1.*1\/0/)
})

test('T.play.handoff',()=>{
  // lobster-trace: hh.play.handoff
  assert.equal(blue.side,'KMT')
  for(const side of ['PLA','KMT']){
    const rejected=game.dispatch(blue,{...move,side,revision:3})
    assert.equal(rejected.error,'SIDE')
    assert.equal(rejected.state,blue)
  }
})

test('T.play.stale',()=>{
  // lobster-trace: hh.play.stale
  const r=game.dispatch(moved,move)
  assert.equal(r.error,'STALE')
  assert.equal(r.state,moved)
  assert.equal(moved.units.A.mp,2)
})

test('T.play.guard',()=>{
  // lobster-trace: hh.play.guard
  for(const patch of [{to:'2410'},{ids:['C','C']},{to:undefined},{type:'move'},{ids:[]},{ids:['A']}]){
    const r=game.dispatch(moved,{...attack,...patch},()=>assert.fail('unexpected roll'))
    assert.equal(r.error,'RULE')
    assert.equal(r.state,moved)
  }
  assert.equal(game.dispatch(start,{...attack,revision:0}).error,'RULE')
  assert.equal(game.dispatch(start,{...move,to:'3011'}).error,'RULE')
})

test('T.play.effects',()=>{
  // lobster-trace: hh.play.effects
  const s=game.dispatch(moved,{...attack,ids:['D','C']},()=>3).state
  assert.equal(s.units.D.steps,1)
  assert.equal(s.units.C.steps,2)
  assert.equal(s.units.E.fatigue,true)
  assert.equal(s.units.E.hex,'2811')
  assert.match(s.log.at(-1),/2811/)
})

test('T.play.reply',()=>{
  // lobster-trace: hh.play.reply
  const done=game.dispatch(blue,reply,()=>6).state
  assert.equal(done.phase,'done')
  assert.equal(done.units.A.hex,null)
  assert.equal(done.units.F.steps,1)
  assert.match(done.log.at(-1),/8.*4.*1\/2/)
  assert.equal(game.dispatch(done,{...reply,revision:4}).error,'FINISHED')
  for(const a of [['C'],['C','D']]) for(const b of [['F'],['F','G']])
    for(let x=1;x<=6;x++) for(let y=1;y<=6;y++){
      const red=game.dispatch(moved,{...attack,ids:a},()=>x).state
      const next=game.dispatch(red,{type:'handoff',side:'PLA',revision:2}).state
      const end=game.dispatch(next,{...reply,ids:b},()=>y).state
      assert.equal(end.phase,'done')
      assert.equal(end.cursor,2)
      assert.ok(Object.values(end.units).every(u=>u.steps>=0 && !!u.hex===(u.steps>0)))
    }
})

test('T.play.bundle',()=>{
  // lobster-trace: hh.play.bundle
  const html=standalone(data)
  assert.ok(readFileSync(new URL('../../index.html',import.meta.url),'utf8').replaceAll('\r\n','\n')===html)
  assert.doesNotMatch(html,/<(?:script|link) [^>]*(?:src|href)=|<image href="(?!data:)/)
  assert.equal(html.split('data:image/svg+xml;base64,').length-1,8)
  const js=html.match(/<script>([\s\S]*?)<\/script>/)![1]
  const context={window:{},structuredClone}
  runInNewContext(js,context)
  assert.equal(context.window.drill.start().units.A.hex,'2912')
  const broken=structuredClone(catalog)
  broken.hexes['2912'].roads=[]
  assert.throws(()=>buildDrill(broken),/2912/)
  assert.throws(()=>buildDrill(null))
  const bad=structuredClone(catalog)
  delete bad.tables.crtPLA.rows[0].cells['2/1']
  assert.throws(()=>buildDrill(bad))
})
