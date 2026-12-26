import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { createCampaign, exportSave } from '../../core/campaign.mts'
import { buildScenario3Data, buildRelease } from '../../tools/release.mts'

const d=buildScenario3Data()
const setup=(phase=3,die=6)=>{
  const g=createCampaign(d,[die,1,2]),s=g.start(12)
  s.phase=phase
  const us=g.list(s)
  const unit=(suffix:string)=>us.find(u=>u.id==='SHEET1_PLA_'+suffix)
  const m=unit('R00C08'),a=unit('R03C03'),b=unit('R08C05')
  const k=g.at(s,'2809').find(u=>u.steps===2)
  const h=g.at(s,'2809').find(u=>u.type==='hq')
  const eng=us.find(u=>u.type==='engineer'&&u.side==='KMT'&&u.hex)
  const act=(st:any,type:string,id?:string,to?:string)=>g.apply(st,{version:st.rev,type,id,to})
  return {s,g,act,m,a,b,k,h,eng}
}

test('T.field.formation',()=>{
  // lobster-trace: hh.field.formation
  const {s,g,a,b}=setup()
  assert.notEqual(a.formation,b.formation)
  s.formations=['一纵'];a.walked=1
  const loaded=g.restore(exportSave(s))
  assert.throws(()=>g.eligible(loaded,loaded.units[a.id],'attack'))
  g.eligible(loaded,loaded.units[b.id],'attack')
})

test('T.field.politics',()=>{
  // lobster-trace: hh.field.politics
  const {s,g,act,a,k,h}=setup()
  a.hex='2909';k.quality=0;delete s.forts[k.hex];k.isolated=false
  assert.throws(()=>act(s,'politics',a.id,k.id))
  k.isolated=h.isolated=true
  assert.throws(()=>act(s,'politics',a.id,h.id))
  const x=act(s,'politics',a.id,k.id)
  assert.equal(x.replacements,7);assert.equal(x.units[k.id].steps,1)
  assert.equal(x.formationLosses[k.formation],1)
  assert.equal(x.cursor,1);assert.equal(x.units[a.id].done,false)
  assert.throws(()=>g.eligible(x,x.units[a.id],'attack'))
  assert.throws(()=>act(g.restore(exportSave(x)),'politics',a.id,k.id))
  assert.throws(()=>act(x,'undo'))
  assert.equal(s.cursor,0)
})

test('T.field.fort',()=>{
  // lobster-trace: hh.field.fort
  const {s,act,g,h,eng}=setup(6)
  s.forts={};eng.hex='2809'
  assert.throws(()=>act(s,'build',h.id,'2310'))
  h.range=0
  assert.throws(()=>act(s,'build',h.id,'2810'))
  const x=act(s,'build',h.id,'2809')
  assert.equal(x.units[h.id].status,1)
  const y=act(x,'build',eng.id,'2809')
  assert.equal(y.forts['2809'],2)
  const u=g.at(y,'2809').find(v=>!v.done)
  const z=act(y,'demolish',u.id)
  assert.equal(z.forts['2809'],undefined);assert.equal(z.units[u.id].status,1)
  z.phase=4
  for(const v of g.at(z,'2810'))v.hex='2809'
  assert.throws(()=>g.eligible(z,g.at(z,'2809').find(v=>!v.done&&v.attack),'attack'),/堆叠/)
})

test('T.field.militia',()=>{
  // lobster-trace: hh.field.militia
  const {s,g,m,k,act}=setup()
  m.hex='2708'
  const x=g.restore(exportSave(act(s,'flip',m.id)))
  const v=x.units[m.id]
  assert.deepEqual([v.mode,v.move,v.defense,v.small,v.done],['M',3,0,false,true])
  assert.throws(()=>act(x,'flip',m.id))
  const bad=structuredClone(x)
  bad.units[m.id].mode='G'
  assert.throws(()=>g.restore(exportSave(bad)),/民兵移动力/)
  assert.equal(act(x,'undo').units[m.id].mode,'G')
  v.done=false
  assert.equal(act(x,'flip',m.id).units[m.id].defense,1)
  s.phase=4;m.hex='2909'
  const y=act(s,'sweep',k.id,m.id)
  assert.equal(y.units[m.id].hex,null);assert.equal(y.vp.KMT,0)
  assert.equal(y.units[k.id].done,true)
  assert.equal(createCampaign(d,[5]).apply(s,{type:'sweep',id:k.id,to:m.id,version:s.rev}).units[m.id].hex,'2909')
})

test('T.field.evade',()=>{
  // lobster-trace: hh.field.evade
  const {s,g,m,k,act}=setup()
  for(const u of g.list(s))if(u.hex&&g.dist(u.hex,'2909')<=2)u.hex=null
  m.hex='2909';k.hex='2809';s.forts={}
  const x=act(act(s,'flip',m.id),'next')
  const p=g.apply(x,{type:'attack',version:x.rev,to:'2909',ids:[k.id]})
  const y=act(p,'defend')
  assert.equal(y.pending.kind,'evade');assert.equal(y.cursor,1)
  const bad=structuredClone(y)
  bad.pending.options=['2908']
  assert.throws(()=>g.restore(exportSave(bad)),/转移/)
  const loaded=g.restore(exportSave(y)),v=loaded.pending.options[0]
  const z=g.apply(loaded,{type:'choose',value:v,version:y.rev})
  assert.equal(z.units[m.id].hex,v);assert.equal(z.pending,null);assert.equal(z.cursor,1)
})

test('T.field.return',()=>{
  // lobster-trace: hh.field.return
  // Actual CRT 3:1, die 1 -> 0/0o. Red status is injected separately to cover both delays.
  for(const delay of [1,2]){
    const t=setup(4,1)
    for(const u of t.g.at(t.s,'2909'))u.hex=null
    t.m.hex='2909';t.k.attack=3;t.s.forts={}
    const data=structuredClone(d)
    if(delay===2)Object.assign(data.tables.KMT[0].cells['3/1'].defender,{fatigue:false,disorganize:true})
    const engine=createCampaign(data,[1])
    const pending=engine.apply(t.s,{type:'attack',ids:[t.k.id],to:'2909',version:t.s.rev})
    const after=engine.apply(pending,{type:'defend',version:pending.rev})
    const loaded=engine.restore(exportSave(after))
    assert.equal(loaded.units[t.m.id].returnTurn,1+delay)
    assert.equal(loaded.units[t.m.id].hex,null)
    assert.equal(loaded.units[t.m.id].steps,1)
    assert.equal(loaded.vp.KMT,0)
    if(loaded.pending)assert.equal(loaded.pending.kind,'advance')
    let next=loaded.pending?t.g.apply(loaded,{type:'choose',value:'skip',version:loaded.rev}):loaded
    for(let i=0;i<15&&(next.turn!==delay+1||next.phase!==2);i++)next=t.act(next,'next')
    assert.equal(next.turn,delay+1)
    assert.equal(t.act(next,'rebuild',t.m.id,'0401').units[t.m.id].hex,'0401')
  }
  const {s,g,m,act}=setup(2)
  m.hex=null;m.returnTurn=3
  const edge='0401'
  assert.throws(()=>act(s,'rebuild',m.id,'4608'))
  assert.throws(()=>act(s,'rebuild',m.id,edge))
  m.returnTurn=1
  assert.equal(act(s,'rebuild',m.id,edge).replacements,6)
  delete m.returnTurn;m.steps=0
  assert.throws(()=>act(s,'rebuild',m.id,'2809'))
  assert.throws(()=>act(s,'rebuild',m.id,'0019'))
  const y=act(s,'rebuild',m.id,edge)
  assert.equal(y.replacements,5);assert.equal(y.units[m.id].steps,1)
  assert.equal(y.units[m.id].hex,edge)
})

test('T.field.panel',()=>{
  // lobster-trace: hh.field.panel
  const {s,m,g}=setup()
  m.hex='2708'
  let raw=exportSave(s)
  const boot=()=>{
    const nodes:any={}
    const get=(k:string)=>nodes[k]??={clientWidth:900,clientHeight:650,style:{},dataset:{},setAttribute(){},classList:{toggle(){}},querySelectorAll(){return []}}
    runInNewContext(buildRelease().match(/<script>([\s\S]*?)<\/script>/)![1],{window:{},structuredClone,document:{getElementById:get,body:get('bodyNode')},localStorage:{getItem:()=>raw,setItem:(_:string,x:string)=>raw=x}})
    return get('action')
  }
  const click=(el:any,action:string)=>{assert.ok(el.innerHTML.includes('data-action="'+action+'"'),action);el.onclick({target:{closest:()=>({dataset:{action}})}})}
  const panel=boot()
  click(panel,'focus:'+m.id)
  click(panel,'flip:'+m.id)
  assert.equal(g.restore(raw).units[m.id].mode,'M')
  assert.match(boot().innerHTML,/地方武装/)
  assert.ok(panel.innerHTML.includes('0-0-3'))
  const pol=setup()
  pol.a.hex='2909';pol.k.isolated=true
  raw=exportSave(pol.s)
  const first=boot()
  click(first,'focus:SHEET1_PLA_R03C02')
  assert.ok(first.innerHTML.includes('politics:SHEET1_PLA_R03C02:'+pol.k.id))
  const fort=setup(4)
  fort.s.forts={}
  raw=exportSave(fort.s)
  const second=boot()
  click(second,'focus:'+fort.h.id)
  click(second,'build:'+fort.h.id+':2809')
  assert.equal(g.restore(raw).forts['2809'],1)
})
