import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {createCampaign,exportSave} from '../../core/campaign.mts'
import {buildScenario3Data,buildRelease} from '../../tools/release.mts'

const d=buildScenario3Data()
const engine=(rolls:number[]=[])=>createCampaign(d,[...rolls,...Array(200).fill(3)])
const send=(g:any,s:any,type:string,args:any={})=>g.apply(s,{type,version:s.rev,...args})
const startPla=(g:any)=>send(g,g.opening(7),'seal')
const corps=(g:any,s:any,n:string)=>g.list(s).filter((u:any)=>u.hex&&u.side==='KMT'&&u.parentCode===n)
const resume=(g:any,s:any)=>g.restore(exportSave(s))

test('T.opening.preset',()=>{
  // lobster-trace: hh.opening.preset
  const g=engine(),s=startPla(g)
  assert.equal(g.list(s).filter(u=>u.hex).length,191)
  for(const [h,level] of Object.entries(s.forts)){
    assert.ok([1,2].includes(Number(level)))
    assert.equal(g.at(s,h)[0]?.side,'KMT',h)
  }
  for(const [h,count] of [['2310',4],['2910',3]] as const){
    const lv=Object.keys(s.forts).filter(t=>g.dist(h,t)<=1).map(t=>s.forts[t])
    assert.equal(lv.filter(x=>x===1).length,count)
    assert.equal(lv.filter(x=>x===2).length,1)
  }
  assert.equal(s.forts['2310'],undefined)
  const yx=g.list(s).filter(u=>u.parentCode==='YX'&&u.type==='militia')
  assert.equal(yx.filter(u=>g.dist('1008',u.hex)<=4).length,1)
  assert.ok(yx.some(u=>g.list(s).some(v=>v.hex&&v.formation==='十二兵团'&&g.dist(v.hex,u.hex)<=2)))
  for(const h of new Set(g.list(s).map(u=>u.hex).filter(Boolean)))assert.equal(new Set(g.at(s,h).map(u=>u.side)).size,1)
})

test('T.opening.deploy',()=>{
  // lobster-trace: hh.opening.deploy
  const g=engine(),s=g.opening(1),before=exportSave(s)
  assert.throws(()=>send(g,s,'next'))
  assert.throws(()=>send(g,s,'place',{id:d.ids.liuZhi,to:'2309'}))
  assert.throws(()=>send(g,s,'place',{id:'SHEET1_PLA_R00C08',to:'3009'}))
  assert.throws(()=>send(g,s,'fort',{from:'2910',to:'2310'}))
  const u=corps(g,s,'25')[0]
  assert.throws(()=>send(g,s,'place',{id:u.id,to:'3009'}))
  assert.equal(exportSave(s),before)
  const changed=send(g,s,'place',{id:u.id,to:'2910'})
  assert.equal(changed.units[u.id].hex,'2910')
  const swapped=send(g,changed,'fort',{from:'2910',to:'2810'})
  assert.equal(swapped.forts['2810'],2);assert.equal(swapped.forts['2910'],1)
  const pla=send(g,swapped,'seal')
  assert.throws(()=>send(g,pla,'place',{id:u.id,to:'2809'}))
  const p=g.list(pla).find(v=>v.type==='militia'&&v.hex)
  for(const to of ['2910','1701'])assert.throws(()=>send(g,pla,'place',{id:p.id,to}))
})

test('T.opening.roster',()=>{
  // lobster-trace: hh.opening.roster
  const g=engine()
  let s=g.opening(5)
  for(const f of ['第六兵团','第八兵团']){
    const a=g.list(s).find(u=>u.hex&&u.formation===f&&u.type==='infantry')
    const b=s.queue.bengbu.find((id:string)=>s.units[id].formation===f&&s.units[id].steps===2)
    assert.throws(()=>send(g,s,'swap',{id:a.id,with:d.ids.div181}))
    s=resume(g,send(g,s,'swap',{id:a.id,with:b}))
    assert.equal(s.units[b].hex,a.hex)
    assert.ok(s.queue.bengbu.includes(a.id)&&!s.queue.bengbu.includes(b))
    assert.equal(g.list(s).filter(u=>u.formation===f&&u.hex&&u.type!=='hq').reduce((n,u)=>n+u.steps,0),4)
  }
  assert.equal(s.units.SHEET2_KMT_R03C00.hex,'2424')
})

test('T.opening.damage',()=>{
  // lobster-trace: hh.opening.damage
  const g=engine([3,4,5,1])
  let s=startPla(g)
  assert.equal(s.cursor,4)
  assert.deepEqual(s.opening.due,['64','100'])
  assert.throws(()=>send(g,s,'assign',{id:d.ids.div148}))
  assert.throws(()=>send(g,s,'assign',{id:corps(g,s,'44')[0].id}))
  for(const code of ['64','100']){
    const u=corps(g,s,code)[1]
    s=resume(g,send(g,s,'assign',{id:u.id}))
    assert.equal(s.units[u.id].steps,1)
    assert.equal(s.cursor,4)
  }
  assert.equal(s.opening.stage,'PLA');assert.equal(s.formationLosses['第七兵团'],2)
  assert.throws(()=>send(g,s,'undo'))
  const hit=startPla(engine([4,2,2,2]))
  assert.throws(()=>send(g,hit,'assign',{id:d.ids.div148}))
})

test('T.opening.markers',()=>{
  // lobster-trace: hh.opening.markers
  const g=engine(),s=startPla(g)
  const m=g.at(s,'3802').find(u=>u.type==='militia')
  const t=send(g,s,'face',{id:m.id})
  assert.equal(t.units[m.id].mode,'M');assert.equal(t.units[m.id].done,false)
  const less=send(g,t,'mark',{to:'0002'})
  assert.throws(()=>send(g,less,'seal'))
  for(const to of ['2424','2310','2709'])assert.throws(()=>send(g,less,'mark',{to}))
  const final=send(g,send(g,less,'mark',{to:'0002'}),'seal')
  assert.equal(Object.keys(final.control).length,15)
  assert.equal(final.units[m.id].move,3)
})

test('T.opening.attrition',()=>{
  // lobster-trace: hh.opening.attrition
  const g=engine([2,2,2,2,1,1,1,1,1]),s=startPla(g)
  const before=g.list(s).filter(u=>u.side==='PLA'&&u.hex)
  const t=send(g,s,'seal')
  const losses=before.filter(u=>t.units[u.id].steps<u.steps)
  assert.equal(losses.length,4)
  assert.ok(losses.every(u=>g.list(s).some(v=>v.side==='KMT'&&v.hex&&g.dist(u.hex,v.hex)===1)))
  assert.equal(t.cursor,8);assert.equal(t.phase,0);assert.ok(!t.opening)
  assert.throws(()=>send(g,t,'seal'))
  const all=engine(),zero=send(all,startPla(all),'seal')
  assert.equal(zero.cursor,before.length+4)
  assert.equal(send(g,resume(g,t),'next').cursor,10)
})

test('T.opening.score',()=>{
  // lobster-trace: hh.opening.score
  const g=engine(),s=send(g,startPla(g),'seal')
  for(const id of d.removedIds)assert.equal(s.units[id].steps,0)
  assert.equal(s.formationLosses['第八兵团'],2)
  assert.equal(s.vp.PLA,7)
  assert.equal(s.ledger.reduce((n:number,e:any)=>n+e.delta,0),7)
  for(const [id,delta] of [
    ['annih:第三绥区',3],
    ['elim:SHEET2_KMT_R08C00',1],
    ['elim:SHEET2_KMT_R11C00',1],
    ['elim:SHEET2_KMT_R11C04',1],
    ['elim:SHEET2_KMT_R11C06',1],
  ] as const){
    const entry=s.ledger.find((e:any)=>e.id===id)
    assert.ok(entry,'missing ledger entry '+id)
    assert.equal(entry.side,'PLA')
    assert.equal(entry.delta,delta)
  }
  assert.equal(s.vp.KMT,0)
  assert.equal(send(g,resume(g,s),'next').vp.PLA,7)
  const gm=engine([2,2,2,2,2,2,2,2,1])
  const sm=send(gm,startPla(gm),'seal')
  assert.equal(sm.units.SHEET1_PLA_R00C08.steps,0)
  assert.equal(sm.vp.KMT,0)
  const gh=engine([2,2,2,2,1])
  const sh=send(gh,startPla(gh),'seal')
  assert.equal(sh.units.SHEET1_PLA_R00C04.steps,0)
  assert.equal(sh.vp.KMT,2)
  const hqEntry=sh.ledger.find((e:any)=>e.id==='elim:SHEET1_PLA_R00C04')
  assert.ok(hqEntry)
  assert.equal(hqEntry.side,'KMT')
  assert.equal(hqEntry.delta,2)
  assert.equal(hqEntry.clause,'淮1.23')
})

test('T.opening.assembly',()=>{
  // lobster-trace: hh.opening.assembly
  const g=engine(),start=g.opening(1)
  for(const on of [true,false]){
    let s=on?send(g,start,'assembly'):start
    s=send(g,send(g,s,'seal'),'seal')
    assert.throws(()=>send(g,s,'assembly'))
    s.phase=6
    const u=g.list(s).find(v=>v.formation==='第六兵团'&&v.hex&&v.type==='infantry')
    const dest=Object.keys(g.routes(s,u.id)).find(h=>g.dist('2424',h)===3&&g.dist(u.hex,h)===1)!
    assert.ok(dest)
    const after=send(g,s,'move',{id:u.id,path:[dest]})
    assert.equal(after.queue.bengbu.length,on?0:s.queue.bengbu.length)
    assert.ok(s.queue.bengbu.length>0)
    assert.deepEqual(after.queue.reinforcement296,[d.ids.div296])
    assert.equal(resume(g,after).queue.bengbu.length,after.queue.bengbu.length)
    if(on){
      const routes=g.routes(s,u.id)
      const stay=Object.keys(routes).find(h=>g.dist('2424',h)===2&&routes[h].path.every((p:string)=>g.dist('2424',p)<=2))!
      assert.ok(stay)
      const near=send(g,s,'move',{id:u.id,path:routes[stay].path})
      assert.equal(near.queue.bengbu.length,s.queue.bengbu.length)
      const other=g.list(s).find(v=>v.side==='KMT'&&v.hex&&!['第六兵团','第八兵团'].includes(v.formation)&&!d.queue.bengbu.includes(v.id)&&Object.keys(g.routes(s,v.id)).some(h=>g.dist('2424',h)>2))
      assert.ok(other)
      const otherDest=Object.keys(g.routes(s,other.id)).find(h=>g.dist('2424',h)>2)!
      const unrelated=send(g,s,'move',{id:other.id,path:g.routes(s,other.id)[otherDest].path})
      assert.equal(unrelated.queue.bengbu.length,s.queue.bengbu.length)
    }
  }
})

test('T.opening.handoff',()=>{
  // lobster-trace: hh.opening.handoff
  const g=engine(),old=g.start(3)
  assert.ok(!resume(g,old).opening)
  const bad=g.opening(1);bad.phase=1
  assert.throws(()=>resume(g,bad))
  for(const change of [
    (t:any)=>t.vp.PLA++,
    (t:any)=>t.units[d.ids.div148].steps--,
    (t:any)=>t.opening.dice.pop(),
    (t:any)=>delete t.opening
  ]){
    const t=startPla(g)
    change(t)
    assert.throws(()=>resume(g,t))
  }
  let raw=''
  const boot=()=>{
    const nodes:any={}
    const el=(k:string)=>nodes[k]??={clientWidth:900,clientHeight:650,style:{},dataset:{},classList:{toggle(){}},setAttribute(){},querySelectorAll(){return []},showModal(){},close(){}}
    runInNewContext(buildRelease().match(/<script>([\s\S]*?)<\/script>/)![1],{Date:{now:()=>7},window:{},structuredClone,localStorage:{getItem:()=>raw||null,setItem:(_:string,x:string)=>raw=x},document:{getElementById:el,body:el('doc')}})
    return {
      guide:()=>el('guide').innerHTML,
      click:(action:string)=>{
        const panel=el('action')
        assert.ok(panel.innerHTML.includes('data-action="'+action+'"'),action)
        panel.onclick({target:{closest:()=>({dataset:{action}})}})
        if(action==='seal')el('yes').onclick()
      },
    }
  }
  const kmt=boot()
  assert.ok(kmt.guide().includes('蒋军部署'))
  kmt.click('assembly')
  kmt.click('order')
  kmt.click('seal')
  assert.equal(g.restore(raw).opening.stage,'damage')
  assert.ok(kmt.guide().includes('第七兵团初损'))
  while(g.restore(raw).opening.stage==='damage'){
    const s=g.restore(raw),code=s.opening.due[0]
    const dmg=boot()
    assert.ok(dmg.guide().includes('第七兵团初损'))
    dmg.click('assign:'+corps(g,s,code)[0].id)
  }
  const pla=boot()
  assert.ok(pla.guide().includes('解放军部署'))
  pla.click('seal')
  assert.ok(pla.guide().includes('准备'))
  let s=g.restore(raw)
  assert.ok(s.options.assembly&&s.options.airdroppedOrder)
  assert.equal(s.phase,0);assert.ok(!s.opening)
  while(!s.outcome&&s.rev<60)s=resume(g,send(g,s,'next'))
  assert.equal(s.turn,4);assert.ok(s.outcome)
})
