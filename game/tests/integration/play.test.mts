import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { buildScenario3Data, buildRelease } from '../../tools/release.mts'
import { createCampaign, exportSave } from '../../core/campaign.mts'

const d=buildScenario3Data(),g=createCampaign(d,[4])
const script=buildRelease().match(/<script>([\s\S]*?)<\/script>/)![1]
const apply=(s:any,type:string,args:any={})=>g.apply(s,{...args,type,version:s.rev})
const ids=['SHEET1_PLA_R03C03','SHEET1_PLA_R03C04'],guard='SHEET2_KMT_R05C09'
const battle=()=>{
  const s=g.start(7)
  s.phase=3;s.combat=true;s.air=4;s.forts={}
  for(const u of g.list(s))u.hex=null
  for(const id of ids)s.units[id].hex='2809'
  s.units[guard].hex='2810'
  return s
}
const boot=(s:any)=>{
  let raw=exportSave(s),download:Blob|undefined
  const nodes:any={}
  const el=(id:string)=>nodes[id]??={clientWidth:900,clientHeight:650,style:{},dataset:{},value:'',innerHTML:'',
    classList:{toggle(){}},setAttribute(k:string,v:string){this[k]=v},querySelectorAll(){return []},
    showModal(){this.open=true},close(){this.open=false},click(){},setPointerCapture(){},getScreenCTM(){return {inverse(){}}}}
  const ctx={window:{},structuredClone,Blob,URL:{createObjectURL(b:Blob){download=b;return 'blob:test'}},setTimeout(){},
    document:{body:el('doc'),getElementById:el,createElement:el},
    DOMPoint:class{constructor(publicX:number,publicY:number){Object.assign(this,{x:publicX,y:publicY})}matrixTransform(){return this}},
    localStorage:{getItem:()=>raw,setItem:(_:string,x:string)=>raw=x}}
  runInNewContext(script,ctx)
  const click=(action:string)=>{
    assert.ok(el('action').innerHTML.includes('data-action="'+action+'"'),action)
    el('action').onclick({target:{closest:()=>({dataset:{action}})}})
  }
  const point=(h:string)=>({clientX:d.map[h].x,clientY:d.map[h].y,pointerId:1})
  const board=el('board')
  const tap=(h:string)=>{board.onpointerdown(point(h));board.onpointerup(point(h))}
  const search=(v:string)=>{el('query').value=v;el('finder').onsubmit({preventDefault(){}})}
  return {el,click,tap,search,board,raw:()=>raw,download:()=>download,box:()=>board.viewBox.split(' ').map(Number)}
}

test('T.session.locate',()=>{
  // lobster-trace: hh.session.locate
  const initial=boot(g.start(5))
  initial.search('碾庄集')
  assert.match(initial.el('action').innerHTML,/2910 碾庄集/)
  const t=boot(battle()),raw=t.raw()
  t.click('target:2810');t.click('join:'+ids[0])
  for(const [q,id] of [[' 碾庄集 ','2910'],['0002','0002']]){
    t.search(q)
    const [x,y,w,h]=t.box()
    assert.equal(x+w/2,d.map[id].x);assert.equal(y+h/2,d.map[id].y)
    assert.match(t.el('overlay').innerHTML,/pin-ring/)
  }
  const prev=t.board.viewBox
  t.search('不存在的地名')
  assert.match(t.el('findStatus').textContent,/未找到/)
  assert.equal(t.board.viewBox,prev)
  assert.match(t.el('action').innerHTML,/已选 1/)
  assert.equal(t.raw(),raw)
})

test('T.session.zoom',()=>{
  // lobster-trace: hh.session.zoom
  const t=boot(g.start(1))
  t.el('full').onclick()
  const [x,y,w,h]=t.box()
  assert.ok(x<=0&&y<=0&&x+w>=4380&&y+h>=2642)
  t.el('fit').onclick()
  const fraction=()=>{const [x,y,w,h]=t.box();return [(2500-x)/w,(1100-y)/h]}
  const before=fraction()
  t.board.onwheel({preventDefault(){},clientX:2500,clientY:1100,deltaY:-1})
  assert.ok(fraction().every((n:number,i:number)=>Math.abs(n-before[i])<1e-8))
  t.board.onpointerdown({clientX:2,clientY:5,pointerId:7})
  t.board.onpointercancel({pointerId:7})
  const prev=t.board.viewBox
  t.board.onpointermove({clientX:200,clientY:250})
  assert.equal(t.board.viewBox,prev)
})

test('T.session.guide',()=>{
  // lobster-trace: hh.session.guide
  const s=g.start(11)
  for(let phase=0;phase<8;phase++){
    s.phase=phase
    const ui=boot(s)
    assert.ok(ui.el('guide').innerHTML.includes(g.phases[phase]))
  }
  const t=boot(battle()),raw=t.raw()
  t.click('next')
  assert.match(t.el('body').innerHTML,/未行动.*2 枚/)
  t.el('no').onclick()
  assert.equal(t.raw(),raw)
  t.click('target:2810');for(const id of ids)t.click('join:'+id)
  t.click('attack')
  assert.match(t.el('guide').innerHTML,/蒋军.*应战/)
  s.turn=4;s.date=d.calendar[3]
  assert.match(boot(apply(s,'next')).el('guide').innerHTML,/终局/)
})

test('T.session.preview',()=>{
  // lobster-trace: hh.session.preview
  const t=boot(battle())
  t.click('target:2810');for(const id of ids)t.click('join:'+id)
  assert.match(t.el('action').innerHTML,/battle-strip/)
  t.el('panel').scrollTop=400
  const results=()=>[...t.el('action').innerHTML.matchAll(/data-crt="([^"]+)"/g)].map(m=>m[1])
  assert.deepEqual(results(),['1/0','0/0o','1/0o_','1/1_','1o/1o_','0/1_'])
  t.click('attack')
  assert.equal(t.el('panel').scrollTop,0)
  t.el('action').onchange({target:{dataset:{key:'air'},checked:true}})
  assert.deepEqual(results(),['1o/0','1/0','0o/0o','1/0_','1/1','1o/1o_'])
  assert.equal(g.restore(t.raw()).cursor,0)
  // Armor and heavy artillery together shift dice 5 and 6 to the last row.
  const boosted=battle(),tank='SHEET1_PLA_R07C04'
  boosted.units[tank].hex='2809'
  const artillery=g.list(boosted).find(u=>u.side==='PLA'&&u.type==='artillery_heavy')
  artillery.hex='2710'
  const boost=boot(boosted)
  boost.click('target:2810')
  for(const k of [...ids,tank])boost.click('join:'+k)
  for(const [key,value] of [['armor',tank],['support',artillery.id]]){
    boost.el('action').querySelectorAll=()=>[{value}]
    boost.el('action').onchange({target:{dataset:{key}}})
  }
  assert.match(boost.el('action').innerHTML,/5→7[\s\S]*6→7/)
  const s=battle()
  const hq=s.units.SHEET2_KMT_R04C00
  hq.hex='2710'
  const pending=apply(s,'attack',{ids,to:'2810'})
  const ui=boot(pending)
  ui.el('action').querySelectorAll=()=>[{value:hq.id}]
  ui.el('action').onchange({target:{dataset:{key:'support'}}})
  assert.match(ui.el('action').innerHTML,/data-crt="1\/0"[\s\S]*data-crt="1\/0"/)
})

test('T.session.retreat',()=>{
  // lobster-trace: hh.session.retreat
  const s=apply(apply(apply(battle(),'attack',{ids,to:'2810'}),'defend'),'choose',{value:ids[1]})
  const t=boot(s),raw=t.raw()
  t.search('徐州');t.tap('2310')
  assert.ok(!t.el('action').innerHTML.includes('confirmHex'))
  t.tap('2811');t.click('cancelHex')
  assert.equal(t.raw(),raw)
  t.tap('2811');t.click('confirmHex')
  const after=g.restore(t.raw())
  assert.equal(after.units[guard].hex,'2811');assert.equal(after.cursor,1)
})

test('T.session.report',async()=>{
  // lobster-trace: hh.session.report
  const s=g.start(2)
  s.log=['第 1 回合 · 准备 ｜ <b>旧档</b>','第 2 回合 · 后勤 ｜ 补给']
  s.ledger=[{turn:2,id:'heavy:第二兵团',delta:2,side:'PLA',clause:'淮1.22'}]
  s.vp.PLA=2
  s.turn=4;s.date=d.calendar[3];s.phase=7
  const t=boot(apply(s,'next')),raw=t.raw()
  t.el('history').onclick()
  const body=t.el('body')
  assert.ok(body.innerHTML.includes('&lt;b&gt;旧档'))
  assert.match(body.innerHTML,/第二兵团.*2.*淮1.22/)
  assert.match(body.innerHTML,/解放军获胜/)
  t.el('filterTurn').value='2';t.el('filterTurn').onchange()
  assert.doesNotMatch(t.el('reportLines').innerHTML,/旧档|重镇奖励/)
  assert.match(t.el('reportLines').innerHTML,/补给/)
  t.el('downloadReport').onclick()
  const txt=await t.download()!.text()
  assert.match(txt,/第二兵团.*2.*淮1.22/)
  assert.doesNotMatch(txt,/旧档/)
  assert.equal(t.raw(),raw)
})

test('T.session.journal',()=>{
  // lobster-trace: hh.session.journal
  const s=battle()
  s.log=Array.from({length:250},(_,i)=>'第 1 回合 · 记录 '+i)
  const p=apply(s,'attack',{ids,to:'2810'})
  const after=apply(p,'defend')
  const logs=g.restore(exportSave(after)).log
  assert.deepEqual(logs.slice(0,250),s.log)
  assert.ok(logs.some((line:string)=>line.includes(s.units[guard].name)&&line.includes(s.units[ids[0]].name)&&line.includes('1/1_')))
})

test('T.session.order',()=>{
  // lobster-trace: hh.session.order
  const t=boot(g.start(1))
  assert.equal(g.restore(t.raw()).options.airdroppedOrder,false)
  t.click('order')
  const s=g.restore(t.raw())
  assert.equal(s.options.airdroppedOrder,true)
  assert.throws(()=>apply(apply(s,'next'),'order'))
  s.turn=4;s.date=d.calendar[3];s.phase=7;s.liquidation=3
  g.list(s).find(u=>u.side==='PLA'&&u.hex).hex='2114'
  for(const name of ['第二兵团','十三兵团'])g.list(s).find(u=>u.formation===name&&u.hex).hex='2809'
  const end=apply(s,'next')
  assert.equal(end.vp.KMT,2);assert.equal(end.vp.PLA,g.breakdown(s).townBonus+3)
  assert.equal(end.cursor,0)
  const bad=g.start()
  bad.options.airdroppedOrder='false'
  assert.throws(()=>g.restore(exportSave(bad)),/手谕/)
  const normal=g.start(2)
  normal.turn=4;normal.date=d.calendar[3];normal.phase=7;normal.liquidation=3
  assert.equal(apply(normal,'next').cursor>=3,true)
})
