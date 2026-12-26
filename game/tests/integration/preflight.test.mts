import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {runInNewContext} from 'node:vm'
import {buildScenario3Data,buildRelease} from '../../tools/release.mts'
import {createCampaign,createCampaignStorage,exportSave} from '../../core/campaign.mts'

const d=buildScenario3Data()
const send=(g:any,s:any,type:string,args={})=>g.apply(s,{type,version:s.rev,...args})
const fixture=(dice=[3])=>{
  const g=createCampaign(d,dice),s=g.start(7)
  s.phase=2;s.options.fullRules=s.options.reinforceCombat=true
  for(const v of g.at(s,'2424'))v.hex=null
  const p=g.list(s).find(u=>u.hex&&u.side==='PLA'&&u.type==='infantry'&&u.maxSteps===2)
  p.hex='2424'
  const ids=s.queue.bengbu.slice(0,4)
  return {s,g,p,ids}
}

test('T.preflight.access',()=>{
  // lobster-trace: hh.preflight.access
  const {s,g,p,ids}=fixture()
  for(const v of g.at(s,'2506'))v.hex=null
  p.hex='2506';p.defense=1
  const raw=exportSave(s)
  assert.throws(()=>send(g,s,'reinforceCombat',{ids:[ids[0]],to:'2506'}),/增援格/)
  assert.equal(exportSave(s),raw)
  p.hex='2424'
  for(const id of [d.ids.div296,s.queue.bengbu.shift()])assert.throws(()=>send(g,s,'reinforceCombat',{ids:[id],to:'2424'}),/待援/)
  const a=createCampaign(d,[],'scen_1'),t=a.start(2)
  t.phase=2;t.options.reinforceCombat=true
  const id=t.queue.bengbu[0]
  assert.throws(()=>send(a,t,'reinforce',{id}),/待援|尚未/)
  const forged=structuredClone(t)
  forged.date.campaignTurn=2
  assert.throws(()=>a.restore(exportSave(forged)),/日期/)
  t.date.campaignTurn=2
  assert.throws(()=>send(a,t,'wave',{key:'bengbu',id,hex:'2506'}),/增援格/)
  t.queue.bengbu=[]
  assert.throws(()=>send(a,t,'wave',{key:'bengbu',id,hex:'2424'}),/待援/)
})

test('T.preflight.resolve',()=>{
  // lobster-trace: hh.preflight.resolve
  const {s,g,p,ids}=fixture([1,6])
  p.defense=3
  const fight=(t:any,team:string[])=>send(g,t,'reinforceCombat',{ids:team,to:'2424'})
  assert.throws(()=>fight(s,ids),/堆叠/)
  const blocked=fight(s,[ids[0]])
  assert.equal(blocked.units[ids[0]].hex,null)
  assert.ok(blocked.queue.bengbu.includes(ids[0]))
  const t=g.restore(exportSave(blocked))
  assert.throws(()=>fight(t,[ids[0]]),/本阶段/)
  t.units[ids[1]].fatigue=1
  const rest=send(g,t,'reserveRest',{id:ids[1]})
  assert.equal(rest.units[ids[1]].fatigue,0)
  assert.throws(()=>fight(rest,[ids[1]]),/本阶段/)
  assert.equal(send(g,rest,'next').reserveUsed.length,0)
  p.steps=p.defense=1
  const win=fight(s,[ids[2],ids[3]])
  for(const id of ids.slice(2)){assert.equal(win.units[id].hex,'2424');assert.ok(!win.queue.bengbu.includes(id))}
  const lost=fixture([1])
  lost.p.defense=3
  lost.s.units[lost.ids[0]].steps=1
  const defeated=send(lost.g,lost.s,'reinforceCombat',{ids:[lost.ids[0]],to:'2424'})
  assert.equal(defeated.units[lost.ids[0]].steps,0)
  assert.ok(!defeated.queue.bengbu.includes(lost.ids[0]))
  const a=createCampaign(d,[6],'scen_5'),v=a.start(2)
  v.phase=2;v.options.reinforceCombat=true
  const w=a.pack.waves.find((x:any)=>x.key==='reserve35')
  v.date.campaignTurn=w.campaignTurn
  const before=v.vp.PLA
  for(const id of w.ids.slice(0,2)){
    const hex=w.hexes.find((h:string)=>!a.at(v,h).length)
    Object.assign(v,send(a,v,'wave',{key:w.key,id,hex}))
  }
  assert.equal(v.vp.PLA,before-2)
})

const boot=(state:any,disabled=false,html=buildRelease())=>{
  let file:Blob|undefined
  const nodes:any={}
  const el=(k:string)=>nodes[k]??={value:k==='scenarioSelect'?state.scenarioId:'',style:{},clientWidth:900,clientHeight:650,classList:{toggle(){}},setAttribute(){},querySelectorAll(){return []},showModal(){},close(){}}
  let raw=exportSave(state)
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1],{window:{},structuredClone,Blob,setTimeout:()=>{},URL:{createObjectURL:(blob:Blob)=>{file=blob;return 'blob:test'}},
    document:{createElement:()=>({click(){}}),getElementById:el,body:el('doc')},localStorage:{getItem:(k:string)=>{if(disabled)throw Error('storage denied');return k==='huaihai.lastScenario'?null:raw},setItem:(_:string,x:string)=>raw=x}})
  return {el,download:()=>file!,raw:()=>raw,click:(action:string)=>{
    assert.ok(el('action').innerHTML.includes('data-action="'+action+'"'),action)
    el('action').onclick({target:{closest:()=>({dataset:{action}})}})
  }}
}

test('T.preflight.attack',()=>{
  // lobster-trace: hh.preflight.attack
  const {s,g,ids}=fixture(),ui=boot(s)
  for(const id of ids.slice(0,2))ui.click('reservePick:2424:'+id)
  ui.click('reserveFight:2424');ui.el('no').onclick()
  assert.equal(ui.raw(),exportSave(s))
  ui.click('reserveFight:2424');ui.el('yes').onclick()
  const t=g.restore(ui.raw())
  assert.equal(t.cursor,1)
  assert.deepEqual(t.reserveUsed,ids.slice(0,2))
})

test('T.preflight.promote',()=>{
  // lobster-trace: hh.preflight.promote
  const {s,g,p}=fixture()
  const m=g.list(s).find(u=>u.type==='militia'&&u.hex)
  const args={militiaId:m.id,targetId:p.id}
  p.steps=1
  assert.throws(()=>send(g,s,'promote',args))
  m.hex=p.hex;s.replacements=0
  assert.throws(()=>send(g,s,'promote',args))
  s.replacements=1
  const ui=boot(s),key='promote:'+m.id+':'+p.id
  ui.click(key);ui.el('no').onclick()
  assert.equal(ui.raw(),exportSave(s))
  ui.click(key);ui.el('yes').onclick()
  const t=g.restore(ui.raw())
  assert.equal(t.replacements,0);assert.equal(t.units[p.id].steps,2);assert.equal(t.units[m.id].hex,null)
})

test('T.preflight.matrix',()=>{
  // lobster-trace: hh.preflight.matrix
  const html=readFileSync(new URL('../../huaihai.html',import.meta.url),'utf8')
  assert.ok(html===buildRelease()&&html.includes('class="version">M12<'))
  for(const full of [false,true]){
    const slots=new Map()
    for(const sid of ['scen_1','scen_2','scen_3','scen_4','scen_5','scen_6']){
      const g=createCampaign(d,[],sid)
      let s=g.spec.hasOpening?g.opening(7):g.start(7)
      if(!full){
        const sample=structuredClone(s)
        if(sid==='scen_5')sample.ledger.push({id:'reserve35',side:'PLA',turn:1,delta:-2,clause:'淮6.51'})
        const ui=boot(sample,false,html)
        ui.el('help').onclick()
        assert.ok(ui.el('body').innerHTML.includes(g.spec.shortTitle))
        ui.el('report').onclick()
        assert.ok(ui.el('body').innerHTML.includes(g.spec.shortTitle))
        if(sid==='scen_5')assert.match(ui.el('body').innerHTML,/35军 -2 VP/)
      }
      const db=createCampaignStorage({getItem:(k:string)=>slots.get(k),setItem:(k:string,x:string)=>slots.set(k,x)},g)
      const act=(type:string,args={})=>{
        const t=send(g,s,type,args)
        s=g.restore(exportSave(t))
        assert.deepEqual([s.rev,s.cursor,s.turn,s.phase,s.vp],[t.rev,t.cursor,t.turn,t.phase,t.vp])
      }
      if(full)act('toggleOption',{key:'fullRules'})
      while(s.opening){
        if(s.opening.stage==='damage')act('assign',{id:g.list(s).find(u=>g.setup.eligible(u,s.opening.due[0])).id})
        else act('seal')
      }
      for(let i=0;i<350&&!s.outcome;i++)act('next')
      assert.ok(s.outcome&&db.save(s),sid)
      assert.equal(db.load().scenarioId,sid)
      assert.throws(()=>send(g,s,'next'),/FINISHED/)
    }
    assert.equal(slots.size,6)
  }
})

test('T.preflight.files',async t=>{
  // lobster-trace: hh.preflight.files
  const dir=mkdtempSync(join(tmpdir(),'淮海验收-'))
  const page=join(dir,'离线游戏.html'),save=join(dir,'增援存档.json')
  t.after(()=>{for(const file of [page,save]){try{unlinkSync(file)}catch{}}rmdirSync(dir)})
  writeFileSync(page,buildRelease())
  const html=readFileSync(page,'utf8')
  const {s,g,ids}=fixture()
  const sender=boot(s,false,html)
  sender.click('reservePick:2424:'+ids[0]);sender.click('reserveFight:2424');sender.el('yes').onclick()
  sender.el('save').onclick()
  writeFileSync(save,await sender.download().text())
  const receiver=boot(g.start(33),false,html)
  await receiver.el('file').onchange({target:{files:[{text:async()=>readFileSync(save,'utf8')}]}})
  const loaded=g.restore(receiver.raw())
  assert.deepEqual(loaded.reserveUsed,[ids[0]])
  assert.equal(loaded.cursor,1)
  const old=receiver.raw()
  await receiver.el('file').onchange({target:{files:[{text:async()=>{throw Error('unreadable')}}]}})
  assert.equal(receiver.raw(),old)
  assert.match(receiver.el('notice').textContent,/导入失败/)
  const offline=boot(s,true,html)
  offline.el('save').onclick()
  assert.equal(g.restore(await offline.download().text()).scenarioId,'scen_3')
})
