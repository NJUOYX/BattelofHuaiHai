import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../core/tactics.mts'
import {scenario} from '../tools/tactics.mts'
import {storage} from '../core/storage.mts'
const data=scenario(), g=createGame(data,[4,6,1,3,5])
const start=(phase=3)=>({...g.start(77),phase})
const run=(s,type,args={})=>g.apply(s,{type,...args,version:s.rev})
const move=(s,id,...path)=>run(s,'move',{id,path})
const next=s=>run(s,'next')
const battle=(s,ids=['C','D'],to='2810',opts={})=>run(s,'attack',{ids,to,...opts})
const defend=(s,opts={})=>run(s,'defend',opts)
const choose=(s,value)=>run(s,'choose',{value})
const clean=(...ids)=>{
  let s=start()
  for(const u of Object.values(s.units)) if(!ids.includes(u.id))u.hex=null
  return s
}
const red=()=>clean('C','D','E','A','B')
const pending=()=>defend(battle(start()))
const change=(s,id,patch)=>Object.assign(s.units[id],patch)
const kmt=()=>{let s=clean('E');s.phase=6;change(s,'E',{hex:'2908',mp:3,quality:3});return s}

test('T.turn.order',()=>{
  // lobster-trace: hh.turn.order
  let s=g.start(77)
  for(let i=0;i<8;i++){assert.equal(s.phase,i);s=next(s)}
  assert.deepEqual([s.turn,s.phase],[2,0])
})
test('T.turn.formation',()=>{
  // lobster-trace: hh.turn.formation
  let s=move(red(),'C','2709')
  assert.throws(()=>battle(s,['D']),/编制/)
  change(s,'A',{hex:'2811'})
  assert.equal(battle(s,['A']).pending.kind,'defend')
})
test('T.turn.independent',()=>{
  // lobster-trace: hh.turn.independent
  let s=move(red(),'C','2709')
  s.units.D.independent=true
  assert.equal(battle(s,['D']).pending.kind,'defend')
})
test('T.turn.sequence',()=>{
  // lobster-trace: hh.turn.sequence
  let s=choose(pending(),'C')
  while(s.pending)s=choose(s,s.pending.options[0])
  assert.throws(()=>move(s,'A','2911'),/战斗/)
})
test('T.turn.kmt',()=>{
  // lobster-trace: hh.turn.kmt
  let s=clean('C','E');s.phase=4
  assert.throws(()=>move(s,'E','2811'))
  assert.equal(battle(s,['E'],'2809').pending.kind,'defend')
  s.phase=6
  assert.throws(()=>battle(s,['E'],'2809'))
  assert.equal(move(s,'E','2811').units.E.hex,'2811')
})
test('T.turn.command',()=>{
  // lobster-trace: hh.turn.command
  let s=clean('C','D','E','HQ')
  change(s,'HQ',{hex:'2810',steps:1});s.units.E.hex=null
  s.units.C.attack=3;s.units.D.attack=3
  s=defend(battle(s))
  assert.equal(s.units.HQ.hex,null)
  assert.equal(s.units.E.status,2)
  s.units.E.hex='2811';s.phase=6;s.pending=null
  assert.throws(()=>run(s,'rest',{id:'E'}))
})
test('T.move.zoc',()=>{
  // lobster-trace: hh.move.zoc
  let s=clean('C','D','A');change(s,'D',{steps:1});change(s,'A',{hex:'2809',small:true,steps:1})
  assert.ok(!g.zoc(s,'PLA').has('2810'))
  s.units.D.steps++
  assert.ok(g.zoc(s,'PLA').has('2810'))
})
const contact=()=>{
  let s=clean('C','E','F');s.units.F.hex='2810';s.units.C.hex='2808';return s
}
test('T.move.stop',()=>{
  // lobster-trace: hh.move.stop
  let s=move(contact(),'C','2809')
  assert.equal(s.units.C.done,true)
  assert.throws(()=>move(s,'C','2808'))
})
test('T.move.chain',()=>{
  // lobster-trace: hh.move.chain
  let s=contact();s.units.C.hex='2809'
  assert.throws(()=>move(s,'C','2710'))
  assert.equal(move(s,'C','2709','2710').units.C.hex,'2710')
})
test('T.move.stack',()=>{
  // lobster-trace: hh.move.stack
  let s=clean('C','D');change(s,'C',{steps:1});change(s,'D',{hex:'2709',steps:5})
  assert.ok(move(s,'C','2709'))
  s.units.D.steps++
  assert.throws(()=>move(s,'C','2709'))
})
test('T.move.river',()=>{
  // lobster-trace: hh.move.river
  const s=move(kmt(),'E','2909')
  assert.deepEqual([s.units.E.hex,s.units.E.mp,s.cursor],['2908',0,1])
})
test('T.move.bridge',()=>{
  // lobster-trace: hh.move.bridge
  let s=kmt();s.units.E.hex='0013'
  s=move(s,'E','0014')
  assert.deepEqual([s.units.E.mp,s.cursor],[2,0])
})
test('T.move.quality',()=>{
  // lobster-trace: hh.move.quality
  let s=kmt();change(s,'E',{hex:'2909',quality:2,mp:4})
  assert.ok(move(s,'E','2910','2911'))
  assert.throws(()=>move(s,'E','2910','2911','2912'))
})
test('T.move.water',()=>{
  // lobster-trace: hh.move.water
  let s=clean('A')
  assert.ok(!g.routes(s,'A')['3011'])
  assert.throws(()=>move(s,'A','3011'))
})
test('T.move.rail',()=>{
  // lobster-trace: hh.move.rail
  let s=kmt();s.units.E.hex='2810';change(s,'G',{hex:'2910',steps:1})
  s=run(s,'rail',{id:'E',path:['2910','3009']})
  assert.equal(s.rail,0)
  assert.throws(()=>run(s,'rail',{id:'G',path:['2810']}))
})
test('T.move.town',()=>{
  // lobster-trace: hh.move.town
  let s=clean('A');s.units.A.hex='3012'
  assert.equal(move(s,'A','3013').control['3013'],'PLA')
  assert.notEqual(move(s,'A','3013','3014').control['3013'],'PLA')
})
test('T.move.engineer',()=>{
  // lobster-trace: hh.move.engineer
  let s=kmt();s.units.KE.hex='2908'
  s=move(s,'E','2909')
  assert.equal(s.pending.kind,'reroll')
  s=choose(s,'retry')
  assert.equal(s.cursor,2);assert.equal(s.pending,null)
})
test('T.battle.floor',()=>{
  // lobster-trace: hh.battle.floor
  assert.equal(g.column(8,3),'2/1')
})
test('T.battle.minimum',()=>{
  // lobster-trace: hh.battle.minimum
  assert.throws(()=>g.column(2,5))
  assert.equal(g.column(2,4),'1/2')
})
test('T.battle.zero',()=>{
  // lobster-trace: hh.battle.zero
  assert.equal(g.column(1,0),'6/1+')
})
test('T.battle.cross',()=>{
  // lobster-trace: hh.battle.cross
  let s=red();change(s,'C',{hex:'0013',attack:5});s.units.E.hex='0014'
  const p=g.odds(s,['C'],'0014')
  assert.equal(p.attack,2);assert.deepEqual(p.advance,[])
})
test('T.battle.faction',()=>{
  // lobster-trace: hh.battle.faction
  assert.deepEqual(['PLA','KMT'].map(f=>g.cell(f,'2/1',6).raw),['0/1_','1/2'])
})
test('T.battle.loss',()=>{
  // lobster-trace: hh.battle.loss
  let s=red();s.units.C.steps=3
  s=defend(battle(s))
  assert.equal(s.units.C.steps,2);assert.equal(s.units.D.steps,2)
  assert.throws(()=>choose(s,'D'))
})
test('T.battle.prisoner',()=>{
  // lobster-trace: hh.battle.prisoner
  assert.deepEqual([3,4].map(n=>g.prisoners(3,n)),[0,1])
})
test('T.battle.retreat',()=>{
  // lobster-trace: hh.battle.retreat
  let s=red();s.units.A.hex='2811';s.units.B.hex='2811'
  s=choose(defend(battle(s)),'C')
  assert.equal(s.units.E.hex,'2810');assert.equal(s.units.E.status,2)
})
test('T.battle.shift',()=>{
  // lobster-trace: hh.battle.shift
  const s=red();s.units.D.hex='2811';s.units.E.defense=2
  assert.equal(g.odds(s,['C','D'],'2810').column,'4/1')
  s.forts['2810']=2
  assert.equal(g.odds(s,['C','D'],'2810').column,'1/1')
  assert.equal(g.column(6,2,1-1),'3/1')
})
test('T.battle.support',()=>{
  // lobster-trace: hh.battle.support
  let s=red();s.units.KP.hex='2811';s.air=3
  s=defend(battle(s),{air:true,support:['KP']})
  assert.equal(s.last.defense,5);assert.equal(s.last.roll,2)
  assert.equal(s.air,1);assert.equal(s.units.KP.spent,true)
})
test('T.battle.advance',()=>{
  // lobster-trace: hh.battle.advance
  let s=choose(pending(),'C')
  assert.deepEqual(s.pending.options,['2711'])
  s=choose(s,'2711')
  assert.equal(s.pending.kind,'advance')
  assert.throws(()=>choose(s,'A'))
  assert.equal(choose(s,'D').units.D.hex,'2810')
})
test('T.battle.armor',()=>{
  // lobster-trace: hh.battle.armor
  let s=red();s.units.T.hex='2809';s.units.D.hex=null
  s=defend(battle(s,['C','T'],'2810',{armor:['T']}))
  assert.equal(s.last.roll,5)
  if(s.pending?.kind==='retreat')s=choose(s,'2711')
  assert.equal(s.units.T.hex,'2810')
})
test('T.save.pending',()=>{
  // lobster-trace: hh.save.pending
  let s=pending();assert.equal(s.pending.kind,'loss')
  assert.throws(()=>next(s),/PENDING/)
})
test('T.save.resume',()=>{
  // lobster-trace: hh.save.resume
  const s=pending(), t=g.restore(JSON.stringify(s))
  assert.equal(t.last.roll,4)
  const finish=x=>choose(choose(x,'C'),'2711')
  assert.deepEqual(finish(t),finish(s))
  assert.equal(g.roll(t),6)
})
test('T.save.undo',()=>{
  // lobster-trace: hh.save.undo
  assert.throws(()=>run(move(kmt(),'E','2909'),'undo'))
  let s=move(red(),'A','2911')
  assert.equal(run(s,'undo').units.A.hex,'2912')
})
test('T.save.failure',()=>{
  // lobster-trace: hh.save.failure
  let old='',failed=false
  const db=storage({getItem:()=>old,setItem:(k,v)=>{if(failed)throw Error();old=v}},g)
  assert.ok(db.save(start()));failed=true
  const s=next(start());assert.equal(db.save(s),false)
  assert.equal(db.load().phase,3);assert.equal(s.phase,4)
  failed=false;assert.ok(db.save(s))
})
test('T.save.invalid',()=>{
  // lobster-trace: hh.save.invalid
  const s=start();assert.throws(()=>g.restore(JSON.stringify({...s,schema:99})))
  s.units.A.hex='3011';assert.throws(()=>g.restore(JSON.stringify(s)))
})
