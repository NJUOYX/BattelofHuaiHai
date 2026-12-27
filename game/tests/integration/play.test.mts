import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { buildScenario3Data, buildRelease } from '../../tools/release.mts'
import { createCampaign, exportSave } from '../../core/campaign.mts'

import { reviewIndex, reviewFrame } from '../../core/history.mts'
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
  const storage=new Map<string,string>()
  const nodes:any={}
  const el=(id:string)=>nodes[id]??={clientWidth:900,clientHeight:650,style:{},dataset:{},value:'',innerHTML:'',
    classList:{toggle(){}},setAttribute(k:string,v:string){this[k]=v},querySelectorAll(){return []},
    showModal(){this.open=true},close(){this.open=false},click(){},setPointerCapture(){},getScreenCTM(){return {inverse(){}}}}
  const ctx={window:{},structuredClone,Blob,URL:{createObjectURL(b:Blob){download=b;return 'blob:test'}},setTimeout(){},
    document:{body:el('doc'),getElementById:el,createElement:el},
    DOMPoint:class{constructor(publicX:number,publicY:number){Object.assign(this,{x:publicX,y:publicY})}matrixTransform(){return this}},
    localStorage:{getItem:(key:string)=>key==='huaihai.scen3.v2'?raw:storage.get(key)??null,setItem:(key:string,x:string)=>{if(key==='huaihai.scen3.v2')raw=x;else storage.set(key,x)}}}
  runInNewContext(script,ctx)
  const click=(action:string)=>{
    assert.ok(el('action').innerHTML.includes('data-action="'+action+'"'),action)
    el('action').onclick({target:{closest:()=>({dataset:{action}})}})
  }
  const point=(h:string)=>({clientX:d.map[h].x,clientY:d.map[h].y,pointerId:1})
  const board=el('board')
  const tap=(h:string)=>{board.onpointerdown(point(h));board.onpointerup(point(h))}
  const search=(v:string)=>{el('query').value=v;el('finder').onsubmit({preventDefault(){}})}
  const right=(h='2810')=>{
    const p={...point(h),button:2}
    board.onpointerdown(p);board.onpointerup(p)
    let prevented=false
    ;(ctx.document as any).oncontextmenu({...p,preventDefault(){prevented=true}})
    assert.ok(prevented)
  }
  const esc=()=>(ctx.document as any).onkeydown({key:'Escape',preventDefault(){}})
  return {key:(e:any)=>(ctx.document as any).onkeydown(e),storage,el,click,tap,search,board,point,right,esc,raw:()=>raw,download:()=>download,box:()=>board.viewBox.split(' ').map(Number)}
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

test('T.command.navigate',()=>{
  // lobster-trace: hh.command.navigate
  const t=boot(moving()),before=t.raw(),box=t.box()
  const space={key:' ',preventDefault(){}}
  t.key({...space,target:{tagName:'INPUT'}});assert.deepEqual(t.box(),box)
  t.key(space);assert.notDeepEqual(t.box(),box)
  t.board.onpointermove(t.point('2809'))
  assert.match(t.el('hoverCard').textContent,/2809.*一纵/s)
  t.board.ondblclick(t.point('2809'))
  assert.equal(t.raw(),before)
})
test('T.command.filter',()=>{
  // lobster-trace: hh.command.filter
  const t=boot(battle());t.click('strikeList')
  assert.match(t.el('action').innerHTML,/可攻部队 · 2/)
  t.click('next');assert.match(t.el('body').innerHTML,/一纵/)
})
test('T.command.group',()=>{
  // lobster-trace: hh.command.group
  const s=moving();s.units[guard].hex='2310'
  const routes=g.routes(s,ids[0])
  const dest=Object.keys(routes).find(h=>!routes[h].dice&&routes[h].path.length===1)!
  const t=boot(s);t.tap('2809');t.click('group:'+ids[1]);t.tap(dest);t.click('move')
  const after=g.restore(t.raw())
  for(const id of ids)assert.equal(after.units[id].hex,dest,id+":"+t.el("notice").textContent)
  assert.equal(after.rev,s.rev+2)
  assert.equal(s.units[ids[0]].hex,'2809')
  const blocked=structuredClone(s)
  blocked.units[ids[1]].mp=0
  const stopped=boot(blocked)
  stopped.tap('2809');stopped.click('group:'+ids[1])
  // Partially unreachable hexes must NOT be highlighted green.
  assert.doesNotMatch(stopped.el('overlay').innerHTML,/#68b59655/)
  stopped.board.onpointermove(stopped.point(dest))
  assert.match(stopped.el('hoverCard').textContent,/全队不可达/)
  stopped.tap(dest)
  assert.match(stopped.el('action').innerHTML,/全队不可达.*无法沿同一路线/)
  assert.match(stopped.el('action').innerHTML,/data-action="move"[^>]*disabled/)
  stopped.click('move')
  assert.equal(stopped.raw(),exportSave(blocked))
  // Low MP mate limits green highlight strictly to common reachable hexes.
  const lowMp=structuredClone(s)
  lowMp.units[ids[1]].mp=1
  const limitedView=boot(lowMp)
  limitedView.tap('2809');limitedView.click('group:'+ids[1])
  assert.match(limitedView.el('overlay').innerHTML,/#68b59655/)
  assert.match(limitedView.el('action').innerHTML,/全队共同可达/)
  const empty=boot(moving());empty.tap('2809');empty.click('group:'+ids[1]);empty.tap(dest);empty.click('move')
  const result=g.restore(empty.raw())
  assert.equal(result.outcome.reason,'empty_board')
  assert.equal(result.units[ids[1]].hex,'2809')
})
test('T.command.drag',()=>{
  // lobster-trace: hh.command.drag
  const s=moving(),t=boot(s),dest=Object.keys(g.routes(s,ids[0]))[0]
  t.tap('2809')
  t.board.onpointerdown(t.point('2809'));t.board.onpointermove(t.point(dest));t.board.onpointerup(t.point(dest))
  assert.match(t.el('action').innerHTML,/确认移动/)
  t.esc();assert.doesNotMatch(t.el('action').innerHTML,/确认移动/)
  assert.equal(t.raw(),exportSave(s))
})
test('T.command.panel',()=>{
  // lobster-trace: hh.command.panel
  const t=boot(moving());t.el('panelToggle').onclick()
  assert.ok(t.el('panel').hidden);t.el('panelToggle').onclick()
  assert.ok(!t.el('panel').hidden)
  t.el('panelWidth').value='430';t.el('panelWidth').oninput()
  assert.match(t.el('layout').style.gridTemplateColumns,/430px/)
})
test('T.command.slots',()=>{
  // lobster-trace: hh.command.slots
  const s=g.start(5);s.phase=7
  const t=boot(s);t.el('slots').onclick();t.el('write1').onclick()
  t.click('next')
  assert.equal(g.restore(t.raw()).turn,2)
  assert.ok([...t.storage.keys()].some(k=>k.includes('turn')))
  t.el('slots').onclick();t.el('read1').onclick();t.el('yes').onclick()
  assert.equal(g.restore(t.raw()).turn,1)
  const key=[...t.storage.keys()].find(k=>k.includes('manual'))!
  t.storage.set(key,'{');const prev=t.raw()
  t.el('slots').onclick()
  assert.match(t.el('body').innerHTML,/损坏，无法读取.*id="read1" disabled/)
  t.el('read1').onclick()
  assert.equal(t.raw(),prev)
  t.el('close').onclick()
  const mode=t.el('opponentMode');mode.value='cpu_kmt';mode.onchange()
  t.el('slots').onclick();t.el('write2').onclick()
  t.el('slots').onclick();t.el('read2').onclick();t.el('yes').onclick()
  assert.match(t.el('aiStatus').textContent,/暂停/)
  assert.equal(mode.value,'cpu_kmt')
})

test('T.cinema.odds',()=>{
  // lobster-trace: hh.cinema.odds
  for(const tactical of [false,true]){
    const s=battle();s.options.tacticalOptions=tactical
    const t=boot(s),saved=t.raw()
    t.click('target:2810');for(const k of ids)t.click('join:'+k)
    if(tactical)t.el('action').onchange({target:{dataset:{key:'nightRaid'},checked:true}})
    const counts=[...t.el('action').innerHTML.matchAll(/data-count="(\d+)"/g)].map(x=>Number(x[1]))
    assert.equal(counts.reduce((a,b)=>a+b,0),tactical?36:6)
    if(!tactical)assert.match(t.el('action').innerHTML,/守损 50%/)
    assert.match(t.el('action').innerHTML,/class="die-svg"/)
    assert.match(t.el('action').innerHTML,/dice-legend/)
    assert.equal(t.raw(),saved)
  }
})
test('T.cinema.sequence',()=>{
  // lobster-trace: hh.cinema.sequence
  const t=boot({...apply(battle(),'attack',{ids,to:'2810'}),seed:800})
  t.click('defend')
  assert.match(t.el('stages').innerHTML,/data-hit="4".*1\/1_/)
  assert.match(t.el('stages').innerHTML,/class="die-svg"/)
  assert.match(t.el('stages').innerHTML,/攻方损1步.*守方损1步·撤退/)
  assert.equal(g.restore(t.raw()).cursor,1)
  t.click('choose:'+ids[0])
  assert.match(t.el('stages').innerHTML,/2 → 1/)
  assert.match(t.el('trails').innerHTML,/−1/)
})
test('T.cinema.skip',()=>{
  // lobster-trace: hh.cinema.skip
  for(const level of ['brief','normal','detail']){
    const t=boot({...apply(battle(),'attack',{ids,to:'2810'}),seed:800})
    t.el('showLevel').value=level;t.el('showLevel').onchange()
    t.click('defend')
    const raw=t.raw()
    assert.equal(t.el('skipScene').hidden,level==='brief')
    t.el('skipScene').onclick()
    assert.ok(t.el('skipScene').hidden)
    assert.equal(t.raw(),raw)
  }
})

test('T.atlas.layers',()=>{
  // lobster-trace: hh.atlas.layers
  const t=boot(battle()),saved=t.raw()
  for(const k of ['strength','control','threat','supply','command','formation','action','objective','terrain']){
    const button=t.el('layer'+k)
    button.onclick()
    assert.equal(button['aria-pressed'],'true')
    assert.ok(t.el('layerHint').textContent)
    button.onclick()
    assert.equal(button['aria-pressed'],'false')
  }
  assert.equal(t.raw(),saved)
  const u=boot(moving());u.tap('2809');u.el('layerterrain').onclick()
  assert.match(u.el('intel').innerHTML,/耗/)
})
test('T.atlas.status',()=>{
  // lobster-trace: hh.atlas.status
  const s=moving();s.units[ids[0]].isolated=true;s.units[ids[1]].status=1
  const t=boot(s);t.el('layerstrength').onclick();t.el('plus').onclick()
  assert.match(t.el('badges').innerHTML,/兵4/)
  assert.match(t.el('badges').innerHTML,/孤.*疲/)
  t.el('full').onclick();assert.doesNotMatch(t.el('badges').innerHTML,/孤/)
})
test('T.atlas.mini',()=>{
  // lobster-trace: hh.atlas.mini
  const t=boot({...apply(battle(),'attack',{ids,to:'2810'}),seed:800})
  assert.match(buildRelease(),/<div id="mini" hidden><svg/)
  t.el('miniToggle').onclick()
  assert.ok(!t.el('mini').hidden)
  t.click('defend');assert.match(t.el('miniInk').innerHTML,/data-battle="2810"/)
  const box=t.box()
  t.el('mini').getBoundingClientRect=()=>({left:0,top:0,width:200,height:120})
  t.el('mini').onclick({clientX:40,clientY:50})
  assert.notDeepEqual(t.box(),box)
  t.el('reset').onclick();t.el('yes').onclick()
  assert.doesNotMatch(t.el('miniInk').innerHTML,/data-battle/)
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

const moving=()=>{
  const s=battle()
  s.combat=false;s.units[guard].hex=null
  return s
}
test('T.pointer.cursor',()=>{
  // lobster-trace: hh.pointer.cursor
  const s=moving(),t=boot(s),board=t.board
  const hover=(h:string)=>{board.onpointermove(t.point(h));return board.style.cursor}
  assert.equal(hover('2310'),'grab')
  assert.equal(hover('2809'),'pointer')
  t.tap('2809')
  assert.equal(hover(Object.keys(g.routes(s,ids[0]))[0]),'move')
  assert.equal(hover('2310'),'not-allowed')
  board.onpointerdown(t.point('2310'));board.onpointermove(t.point('2309'))
  assert.equal(board.style.cursor,'grabbing')
  board.onpointerup(t.point('2309'))
  const f=boot(battle())
  f.board.onpointermove(f.point('2810'))
  assert.equal(f.board.style.cursor,'crosshair')
  const start=g.opening(5),u=g.list(start).find(v=>v.hex&&v.parentCode==='25'&&g.setup.sites(start,v).length)
  const o=boot(start)
  o.tap(u.hex);o.click('unit:'+u.id)
  const site=g.setup.sites(start,u)[0]
  o.board.onpointermove(o.point(site))
  assert.equal(o.board.style.cursor,'copy')
  o.tap(site);o.right()
  assert.ok(!o.el('action').innerHTML.includes('确认调整至'))
  o.esc();assert.ok(o.el('action').innerHTML.includes('确认蒋军部署'))
})

test('T.pointer.lock',()=>{
  // lobster-trace: hh.pointer.lock
  const s=moving(),t=boot(s),dest=Object.keys(g.routes(s,ids[0]))[0]
  t.tap('2809');t.tap(dest)
  assert.match(t.el('action').innerHTML,/data-action="next"[^>]*disabled/)
  assert.ok(t.el('load').disabled&&t.el('reset').disabled&&t.el('scenarioSelect').disabled)
  t.click('next');assert.ok(!t.el('modal').open)
  t.tap('2310');t.search('徐州')
  assert.match(t.el('action').innerHTML,/确认移动/)
  assert.equal(t.raw(),exportSave(s))
  t.el('cancelAction').onclick()
  assert.doesNotMatch(t.el('action').innerHTML,/确认移动/)
  t.el('cancelAction').onclick()
  assert.ok(!t.el('reset').disabled)
  const march=boot(s)
  march.tap('2809');march.tap(dest);march.click('move')
  assert.match(march.el('trails').innerHTML,/animateMotion/)
  assert.ok(march.el('cueTitle').textContent.includes(dest))
  const r=g.start(2);r.phase=2;r.options.reinforceCombat=true
  for(const v of g.at(r,'2424'))v.hex=null
  r.units[ids[0]].hex='2424'
  const ui=boot(r)
  ui.click('reservePick:2424:'+r.queue.bengbu[0]);ui.click('next')
  assert.equal(ui.raw(),exportSave(r))
  ui.right();assert.ok(!ui.el('scenarioSelect').disabled)
})

test('T.pointer.cancel',()=>{
  // lobster-trace: hh.pointer.cancel
  const s=moving(),t=boot(s),raw=t.raw()
  t.right('2809')
  assert.ok(!t.el('scenarioSelect').disabled)
  t.click('next');assert.ok(t.el('modal').open)
  t.right();assert.ok(!t.el('modal').open)
  t.tap('2809');t.tap(Object.keys(g.routes(s,ids[0]))[0])
  t.el('help').onclick();t.esc()
  assert.match(t.el('action').innerHTML,/确认移动/)
  t.right();assert.doesNotMatch(t.el('action').innerHTML,/确认移动/)
  assert.ok(t.el('scenarioSelect').disabled)
  t.esc();assert.ok(!t.el('scenarioSelect').disabled)
  assert.equal(t.raw(),raw)
  const f=boot(battle())
  f.click('target:2810');f.click('join:'+ids[0]);f.tap('2310')
  assert.match(f.el('action').innerHTML,/已选 1/)
  f.right();assert.match(f.el('action').innerHTML,/data-action="target:2810"/)
})

test('T.pointer.pending',()=>{
  // lobster-trace: hh.pointer.pending
  const attack=apply(battle(),'attack',{ids,to:'2810'})
  const live=boot({...attack,seed:800})
  live.el('opponentMode').value='cpu_kmt'
  live.el('opponentMode').onchange()
  live.el('aiStep').onclick()
  assert.ok(live.el('aiStep').disabled)
  assert.match(live.el('cueText').textContent,/骰 4 → 4.*待分配 1/)
  live.click('choose:'+ids[1])
  assert.match(live.el('trails').innerHTML,/−1/)
  assert.match(live.el('cueText').textContent,/待撤退/)
  assert.ok(!live.el('aiStep').disabled)
  live.el('aiStep').onclick()
  assert.match(live.el('cueTitle').textContent,/撤退/)
  assert.ok(live.el('aiStep').disabled)
  const committed=live.raw()
  live.el('cuePrev').onclick()
  assert.equal(live.raw(),committed)
  const f=boot(attack)
  f.right()
  assert.equal(g.restore(f.raw()).pending,null)
  assert.equal(g.restore(f.raw()).cursor,0)
  const loss=apply(attack,'defend'),t=boot(loss)
  t.right();t.esc()
  assert.equal(t.raw(),exportSave(loss))
  const retreat=apply(loss,'choose',{value:ids[1]}),r=boot(retreat)
  r.tap('2811');assert.match(r.el('action').innerHTML,/confirmHex/)
  r.right();r.right()
  assert.doesNotMatch(r.el('action').innerHTML,/confirmHex/)
  assert.equal(r.raw(),exportSave(retreat))
})

test('T.review.record',()=>{
  // lobster-trace: hh.review.record
  const s=moving();s.units[guard].hex='2310'
  const t=boot(s);t.tap('2809');t.click('group:'+ids[1]);t.tap('2808');t.click('move')
  const after=g.restore(t.raw())
  assert.equal(after.review.frames.length,3)
  const saved=exportSave(after)
  assert.throws(()=>apply(after,'move',{id:ids[0],path:['2424']}))
  assert.equal(exportSave(after),saved)
  const undone=apply(after,'undo')
  assert.equal(undone.review.frames.length,2)
  assert.equal(undone.units[ids[1]].hex,'2809')
  assert.equal(undone.units[ids[0]].hex,'2808')
  assert.equal(after.review.frames.length,3)
})
test('T.review.persist',()=>{
  // lobster-trace: hh.review.persist
  const old=moving();old.rev=39
  const s=apply(old,'move',{id:ids[0],path:['2808']})
  assert.equal(s.review.start,39)
  assert.deepEqual(g.restore(exportSave(s)).review,s.review)
  const bad=structuredClone(s);bad.review.frames[1].units[0][1]='9999'
  assert.throws(()=>g.restore(exportSave(bad)),/复盘/)
  const t=boot(s);t.el('review').onclick()
  assert.match(t.el('revScope').textContent,/接续/)
  t.el('revClose').onclick()
  t.el('slots').onclick();t.el('write1').onclick()
  assert.deepEqual(JSON.parse([...t.storage.values()].find(v=>v.includes('schemaVersion'))!).state.review,s.review)
  const mode=t.el('opponentMode');mode.value='cpu_kmt';mode.onchange()
  assert.deepEqual(JSON.parse(t.storage.get('huaihai.cpu.scen3.v1')!).state.review,s.review)
})
test('T.review.timeline',()=>{
  // lobster-trace: hh.review.timeline
  const s=g.start(12);s.phase=7
  const after=apply(s,'next'),t=boot(after),raw=t.raw()
  t.el('review').onclick();assert.equal(t.el('revDialog').open,true)
  t.el('revTurn').value='1';t.el('revTurn').onchange()
  assert.equal(Number(t.el('revSlider').value),0)
  t.el('revPlay').onclick();assert.equal(t.el('revPlay').textContent,'暂停')
  t.el('revNext').onclick();assert.equal(t.el('revPlay').textContent,'播放')
  assert.match(t.el('revStamp').textContent,/第 2 回合/)
  t.el('revPlay').onclick();t.esc()
  assert.equal(t.el('revDialog').open,false)
  assert.equal(t.raw(),raw)
})
test('T.review.map',()=>{
  // lobster-trace: hh.review.map
  const s=moving();s.units[guard].hex='2310'
  const route=g.routes(s,ids[0])['2807']
  const after=apply(s,'move',{id:ids[0],path:route.path})
  const ix=reviewIndex(after,d.map)
  assert.equal(reviewFrame(ix,0).units[ids[0]].hex,'2809')
  assert.equal(reviewFrame(ix,1).units[ids[0]].hex,'2807')
  assert.deepEqual(ix.paths[0].path,['2809',...route.path])
  const t=boot(after);t.el('review').onclick()
  assert.match(t.el('revInk').innerHTML,/polyline/)
  assert.doesNotMatch(t.el('revInk').innerHTML,/polygon/)
  t.el('revFormation').value='KMT:'+s.units[guard].formation;t.el('revFormation').onchange()
  assert.doesNotMatch(t.el('revInk').innerHTML,/polyline/)
  t.el('revFirst').onclick()
  assert.match(t.el('revInk').innerHTML,/data-hex="2809"/)
  assert.match(t.el('revInk').innerHTML,/polygon/)
})
test('T.review.loss',()=>{
  // lobster-trace: hh.review.loss
  const s=apply(apply(apply(battle(),'attack',{ids,to:'2810'}),'defend'),'choose',{value:ids[0]})
  const ix=reviewIndex(s,d.map)
  assert.deepEqual(ix.turns[0].loss,[1,1])
  const next=structuredClone(s);next.phase=2;next.pending=null;next.battle=null;next.replacements=2
  const healed=apply(next,'repair',{id:ids[0]})
  assert.deepEqual(reviewIndex(healed,d.map).turns[0].loss,[1,1])
  const reserve=g.start(13);reserve.phase=2;reserve.options.fullRules=true;reserve.replacements=1
  const m=g.list(reserve).find(u=>u.type==='militia'&&u.hex)
  const p=g.list(reserve).find(u=>u.hex&&u.side==='PLA'&&u.type==='infantry'&&u.maxSteps===2)
  p.steps=1;m.hex=p.hex
  const promoted=apply(reserve,'promote',{militiaId:m.id,targetId:p.id})
  assert.deepEqual(reviewIndex(promoted,d.map).totals.at(-1),[0,0])
  const border=g.start(14);border.phase=6;border.events.huaiheRetreat=true
  border.units[guard].hex='4610'
  const exited=apply(border,'exitBoard',{id:guard})
  assert.deepEqual(reviewIndex(exited,d.map).totals.at(-1),[0,0])
  const t=boot(s);t.el('review').onclick()
  assert.equal((t.el('revCurve').innerHTML.match(/polyline/g)||[]).length,2)
})
test('T.review.battle',()=>{
  // lobster-trace: hh.review.battle
  const attack=apply(battle(),'attack',{ids,to:'2810'})
  assert.equal(reviewIndex(apply(attack,'cancel'),d.map).battles.length,0)
  const loss=apply(attack,'defend')
  const settled=apply(apply(loss,'choose',{value:ids[0]}),'choose',{value:'2811'})
  const ix=reviewIndex(settled,d.map)
  assert.equal(ix.battles.length,1)
  assert.deepEqual(ix.battles[0].loss,[1,1])
  assert.equal(ix.battles[0].roll,4)
  assert.match(ix.battles[0].follow.join(' '),/2811/)
  const t=boot(settled);t.el('review').onclick()
  t.el('revBattle').value='2';t.el('revBattle').onchange()
  assert.match(t.el('revStamp').textContent,/2810/)
})
test('T.review.report',async()=>{
  // lobster-trace: hh.review.report
  const s=moving();s.units[guard].hex='2310';s.units[ids[0]].hex='2324'
  const after=apply(s,'move',{id:ids[0],path:['2424']})
  const ix=reviewIndex(after,d.map)
  assert.equal(ix.cities.at(-1).hex,'2424')
  const t=boot(after),raw=t.raw()
  t.el('review').onclick();t.el('revExport').onclick()
  const txt=await t.download()!.text()
  t.el('revCity').value='1';t.el('revCity').onchange()
  assert.match(t.el('revStamp').textContent,/2424/)
  assert.match(txt,/解放军占领蚌埠/);assert.match(txt,/第 1 回合.*胜利点/)
  assert.match(txt,/解放军获胜/);assert.match(txt,/蚌埠/);assert.match(txt,/累计损失/)
  assert.equal(t.raw(),raw)
})
const lesson=()=>{
  const t=boot(apply(battle(),'attack',{ids,to:'2810'}))
  const original=t.raw(),store=[...t.storage]
  const action=(...keys:string[])=>{
    for(const key of keys){
      const panel=t.el('lessonBody')
      assert.ok(panel.innerHTML.includes('data-lesson="'+key+'"'),key)
      panel.onclick({target:{closest:()=>({dataset:{lesson:key}})}})
    }
  }
  t.el('tutorial').onclick()
  return {...t,action,original,store,body:()=>t.el('lessonBody').innerHTML}
}
test('T.lesson.sandbox',()=>{
  // lobster-trace: hh.lesson.sandbox
  const t=lesson()
  assert.equal(t.el('lesson').open,true)
  t.action('3009','3007','move')
  t.el('lessonReset').onclick()
  assert.match(t.body(),/选择七纵/)
  t.esc()
  assert.equal(t.el('lesson').open,false)
  assert.equal(t.raw(),t.original)
  assert.deepEqual([...t.storage],t.store)
})
test('T.lesson.march',()=>{
  // lobster-trace: hh.lesson.march
  const t=lesson()
  t.action('2810')
  assert.match(t.el('lessonTip').textContent,/七纵/)
  t.action('3009','3007');t.right()
  assert.doesNotMatch(t.body(),/data-lesson="move"/)
  t.esc();t.action('3009','3007','move')
  assert.match(t.body(),/邳县已占领/)
  assert.match(t.body(),/剩余 2/)
})
test('T.lesson.battle',()=>{
  // lobster-trace: hh.lesson.battle
  const t=lesson()
  t.action('3009','3007','move','combat','2810','a')
  t.esc()
  t.action('2810','b','a')
  assert.match(t.body(),/6 对 3/)
  t.action('attack','defend')
  assert.match(t.body(),/1\/1_/)
  assert.match(t.body(),/各损失 1 步/)
})
test('T.lesson.finish',()=>{
  // lobster-trace: hh.lesson.finish
  for(const [loss,advance] of [['a','b'],['b','a']]){
    const t=lesson()
    t.action('3009','3007','move','combat','2810','a','b','attack','defend',loss,'2811','retreat',advance,'skip','next','wrong')
    assert.match(t.el('lessonTip').textContent,/移动/)
    t.action('right')
    assert.match(t.body(),/演练完成/)
    assert.match(t.body(),/2810/)
    t.el('lessonExit').onclick()
    assert.equal(t.raw(),t.original)
    assert.deepEqual([...t.storage],t.store)
  }
})
const region=(s:any)=>{
  const t=onMap(s)
  const box=(shiftKey=true)=>{
    t.board.onpointerdown({...t.point('2708'),shiftKey})
    t.board.onpointermove(t.point('3110'))
    assert.match(t.el('tracePath').innerHTML,/<rect/)
    t.board.onpointerup(t.point('3110'))
  }
  const toggle=(h:string)=>{
    t.board.onpointerdown({...t.point(h),shiftKey:true})
    t.board.onpointerup(t.point(h))
  }
  return {...t,box,toggle}
}
const split=()=>{
  const s=moving()
  s.units[ids[1]].hex='3009'
  s.units[guard].hex='2910'
  return s
}
test('T.quick.area',()=>{
  // lobster-trace: hh.quick.area
  const s=split(),t=region(s),raw=t.raw()
  t.click('box');t.box(false)
  assert.match(t.card.innerHTML,/区域 · 2 枚/)
  assert.ok(!t.card.innerHTML.includes(guard))
  t.toggle('3009');assert.match(t.card.innerHTML,/区域 · 1 枚/)
  t.toggle('3009');t.press('remove:'+ids[0])
  assert.match(t.card.innerHTML,/领队 3009/)
  t.right();assert.equal(t.raw(),raw)
  t.board.onpointerdown({...t.point('2708'),shiftKey:true})
  t.board.onpointermove(t.point('3110'));t.board.onpointercancel(t.point('3110'))
  assert.equal(t.el('tracePath').innerHTML,'')
  assert.ok(!region(battle()).el('mapPhase').innerHTML.includes('data-action="box"'))
  s.units[ids[1]].done=true
  const one=region(s);one.box();assert.match(one.card.innerHTML,/区域 · 1 枚/)
})
test('T.quick.march',()=>{
  // lobster-trace: hh.quick.march
  const s=split();s.units[guard].hex='2310'
  const t=region(s),raw=t.raw()
  t.search('2809')
  t.box();t.tap('2808');t.tap('2808')
  assert.equal(t.raw(),raw)
  assert.match(t.card.innerHTML,/3009 → 3008/)
  assert.ok(parseFloat(t.card.style.left)+245<450,'浮卡应换到领队左侧，避开东侧队员的路线')
  t.press('move')
  const expected=apply(apply(s,'move',{id:ids[0],path:['2808'],slow:false}),'move',{id:ids[1],path:['3008'],slow:false})
  assert.deepEqual(t.read(),expected)
  const a=region(s);a.box();a.press('rally');a.tap('2909');a.press('move')
  assert.deepEqual(ids.map(k=>a.read().units[k].hex),['2909','2909'])
  s.units[ids[1]].mp=0
  const b=region(s);b.box()
  assert.doesNotMatch(b.el('overlay').innerHTML,/#68b59655/)
  assert.match(b.card.innerHTML,/无共同可达格/)
  b.tap('2808');b.press('move',false)
  assert.match(b.card.innerHTML,/无法/)
  assert.equal(b.raw(),exportSave(s))
  b.right();b.right();assert.ok(b.card.hidden)
  s.units[ids[1]].mp=4;s.options.fullRules=true
  const slow=region(s);slow.box();slow.press('slow');slow.tap('2808');slow.press('move')
  for(const k of ids)assert.equal(slow.read().units[k].mp,1)
  const other='SHEET2_KMT_R04C01'
  s.phase=6;s.units[ids[0]].hex='2310';s.units[ids[1]].hex=null;s.control={}
  for(const key of [guard,other]){s.units[key].steps=1;s.units[key].hex='2810'}
  const train=region(s)
  train.toggle('2810');train.press('rail');train.tap('2910');train.press('move')
  assert.equal(train.read().rail,0)
  for(const key of [guard,other])assert.equal(train.read().units[key].hex,'2910')
  s.rail=1
  const limited=region(s)
  limited.toggle('2810');limited.press('rail')
  assert.doesNotMatch(limited.el('overlay').innerHTML,/#68b59655/)
  limited.tap('2910');limited.press('move',false)
  assert.match(limited.card.innerHTML,/无法/)
  assert.equal(limited.raw(),exportSave(s))
})
const onMap=(s:any)=>{
  const t=boot(s),card=t.el('mapOrders')
  const press=(key:string,verify=true)=>{
    if(verify)assert.ok(card.innerHTML.includes('data-action="'+key+'"'),key+' '+card.innerHTML.slice(0,120))
    card.onclick({target:{closest:()=>({dataset:{action:key}})}})
  }
  return {...t,card,press,read:()=>g.restore(t.raw())}
}
test('T.quick.move',()=>{
  // lobster-trace: hh.quick.move
  const s=moving();s.units[guard].hex='2310'
  const t=onMap(s)
  t.tap('2809');t.press('unit:'+ids[1]);t.press('group:'+ids[0])
  t.tap('2808');t.tap('2808')
  assert.equal(t.read().rev,s.rev)
  assert.match(t.card.innerHTML,/编组 2/)
  t.right();t.tap('2807');t.press('move')
  assert.deepEqual(ids.map(k=>t.read().units[k].hex),['2807','2807'])
  const single=onMap(s)
  single.search('2809');single.tap('2809')
  const sl=parseFloat(single.card.style.left),st=parseFloat(single.card.style.top)
  assert.ok(!single.card.hidden&&sl>=10&&st>=62,'浮卡应在视口安全边距内且可见')
  assert.ok(sl+226<450-30||sl>450+30||st+90<325-30||st>325+30,'浮卡不应遮挡所选算子中心')
  single.tap('2808')
  assert.equal(single.read().rev,s.rev)
  single.tap('2808')
  assert.deepEqual(single.read(),apply(s,'move',{id:ids[0],path:['2808']}))
})
test('T.quick.fight',()=>{
  // lobster-trace: hh.quick.fight
  const t=onMap({...battle(),seed:700}) // First roll is 4, with losses and retreat.
  t.tap('2809');t.tap('2810')
  t.press('join:'+ids[1])
  assert.match(t.card.innerHTML,/6 对防 3/)
  t.press('attack')
  assert.equal(t.read().pending.kind,'defend')
  assert.equal(t.read().cursor,0)
  t.press('defend');t.press('choose:'+ids[0])
  t.tap('2811');t.right();assert.equal(t.read().pending.kind,'retreat')
  t.tap('2811');t.press('confirmHex');t.press('choose:'+ids[1]);t.press('choose:skip')
  assert.equal(t.read().pending,null)
  assert.equal(t.read().units[ids[1]].hex,'2810')
  assert.equal(t.read().cursor,1)
})
test('T.quick.setup',()=>{
  // lobster-trace: hh.quick.setup
  const s=g.opening(5),t=onMap(s),id='SHEET2_KMT_R04C01'
  t.tap('2809');t.press('unit:'+id);t.tap('2910');t.press('place:'+id+':2910')
  assert.equal(t.read().units[id].hex,'2910')
  const supply=g.start(5);supply.phase=1;supply.air=4;supply.supply['第七兵团']=0
  const a=onMap(supply);a.tap('2809');a.press('airdrop:第七兵团')
  assert.ok(a.read().air<4)
  const reserve=g.start(5);reserve.phase=2
  const b=onMap(reserve),unit=reserve.queue.bengbu[0]
  b.tap('2310');assert.ok(!b.card.innerHTML.includes('wave:bengbu:'))
  b.tap('2424');b.press('wave:bengbu:'+unit)
  assert.equal(b.read().units[unit].hex,'2424')
})
test('T.quick.guard',()=>{
  // lobster-trace: hh.quick.guard
  const s=moving(),t=onMap(s)
  const phase=t.el('mapPhase')
  assert.match(phase.innerHTML,/data-action="combat"/)
  t.tap('2809');t.tap('2808')
  assert.ok(phase.hidden)
  phase.onclick({target:{closest:()=>({dataset:{action:'combat'}})}})
  assert.ok(!t.el('modal').open)
  t.el('plus').onclick();t.press('fold')
  assert.doesNotMatch(t.card.innerHTML,/data-action="move"/)
  t.press('move',false);assert.equal(t.read().rev,s.rev)
  t.press('fold');t.press('dismiss')
  t.press('move',false);assert.equal(t.read().rev,s.rev)
  t.right();assert.ok(t.card.hidden)
  assert.equal(phase.hidden,false)
  const cpu=t.el('opponentMode');cpu.value='cpu_pla';cpu.onchange()
  assert.ok(t.card.hidden&&phase.hidden)
  const end=onMap(apply(s,'move',{id:ids[0],path:['2808']}))
  end.tap('2808');assert.ok(end.card.hidden)
  // Avoid visible #layerTray at 900x650 and preserve manual drag offset across fold/unfold.
  const lt=onMap(s)
  lt.el('layerTray').hidden=false
  lt.el('layerTray').offsetWidth=292;lt.el('layerTray').offsetHeight=210
  lt.search('2809');lt.tap('2809')
  const lx=parseFloat(lt.card.style.left),ly=parseFloat(lt.card.style.top)
  assert.ok(lx>=306||ly>=274||lx+226<=14,'浮卡应避开可见图层面板')
  lt.card.onpointerdown({button:0,pointerId:9,clientX:lx+20,clientY:ly+10,target:{closest:(sel:string)=>sel==='.mqTitle'?{}:null}})
  lt.card.onpointermove({pointerId:9,clientX:lx+120,clientY:ly+90})
  lt.card.onpointerup({pointerId:9})
  const dl=lt.card.style.left,dt=lt.card.style.top
  lt.press('fold');lt.press('fold')
  assert.equal(lt.card.style.left,dl);assert.equal(lt.card.style.top,dt)
  // Regression: moving a 1-step status=2 unit under fullRules (fatigue elimination) must not throw.
  const g5=createCampaign(d,[4],'scen_5')
  let s5=g5.start(1);s5.options.fullRules=true;s5.phase=5
  const hq=g5.list(s5).find((u:any)=>u.side==='PLA'&&u.hex&&u.steps===1)
  hq.status=2;hq.fatigue=0;hq.done=false;hq.mp=2
  const r5=g5.routes(s5,hq.id,false,false)
  const stepHex=Object.keys(r5).find((k:string)=>!r5[k].dice&&r5[k].path.length===1)
  if(stepHex){
    const after5=g5.apply(s5,{type:'move',id:hq.id,path:r5[stepHex].path,slow:false,version:s5.rev})
    assert.equal(after5.units[hq.id].hex,null)
  }
})
test('T.training.courses',()=>{
  // lobster-trace: hh.training.courses
  const t=lesson()
  t.action('3009')
  for(const i of [1,2,3,4,0])t.el('course'+i).onclick()
  assert.match(t.body(),/选择七纵/)
  t.el('course1').onclick()
  t.action('2809')
  t.el('lessonReset').onclick()
  t.action('2809');t.right();t.action('2809')
  t.el('lessonExit').onclick()
  assert.equal(t.raw(),t.original)
  assert.deepEqual([...t.storage],t.store)
})
test('T.training.deploy',()=>{
  // lobster-trace: hh.training.deploy
  for(const k of ['loss0','loss1']){
    const t=lesson();t.el('course1').onclick()
    t.action('2809','pick','2910');t.esc()
    t.action('2910','place','seal')
    assert.match(t.body(),/4 · 3 · 3 · 3/)
    t.action(k,'2905')
    assert.match(t.body(),/14 \/ 15/)
    t.action('3007','finishDeploy','correct')
    assert.match(t.body(),/准备阶段/)
    assert.match(t.body(),/15 \/ 15/)
    assert.match(t.body(),/邳县已标记/)
    t.action('continue')
    assert.match(t.body(),/空投/)
  }
})
test('T.training.supply',()=>{
  // lobster-trace: hh.training.supply
  const t=lesson();t.el('course2').onclick()
  t.action('2809','pass')
  assert.match(t.body(),/部队孤立/)
  t.action('retry','drop')
  assert.match(t.body(),/库存 1/)
  t.action('next','wrong')
  assert.ok(t.el('lessonTip').textContent)
  t.action('correct')
  assert.match(t.body(),/库存 0/)
  assert.match(t.body(),/空军 1/)
  assert.match(t.body(),/部队有补给/)
})
test('T.training.ring',()=>{
  // lobster-trace: hh.training.ring
  const t=lesson();t.el('course3').onclick()
  t.action('2809','check')
  assert.match(t.body(),/未被围/)
  t.action('retry','2807','2808','move','settle','correct')
  assert.match(t.body(),/第 2 回合被围/)
  assert.match(t.body(),/指挥部有补给/)
  assert.equal(t.raw(),t.original)
})
test('T.training.reserve',()=>{
  // lobster-trace: hh.training.reserve
  for(const key of ['unit0','unit1']){
    const t=lesson();t.el('course4').onclick()
    t.action('pool',key,'2424','wave')
    assert.match(t.body(),/补员 6/)
    assert.match(t.body(),/蚌埠待援 15 枚.*已入场 2424/)
    assert.match(t.body(),key==='unit0'?/103\/39/:/147\/39/)
    t.action('2305','repair')
    assert.match(t.body(),/补员 4/)
    assert.match(t.body(),/兵力 2 \/ 2/)
    t.action('next','correct')
    assert.match(t.body(),/第一行动/)
    assert.equal(t.raw(),t.original)
    assert.deepEqual([...t.storage],t.store)
  }
})
