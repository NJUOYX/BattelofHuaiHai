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
  stopped.tap('2809');stopped.click('group:'+ids[1]);stopped.tap(dest);stopped.click('move')
  assert.equal(stopped.raw(),exportSave(blocked))
  assert.match(stopped.el('notice').textContent,/同一路线/)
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
    assert.equal(t.raw(),saved)
  }
})
test('T.cinema.sequence',()=>{
  // lobster-trace: hh.cinema.sequence
  const t=boot({...apply(battle(),'attack',{ids,to:'2810'}),seed:800})
  t.click('defend')
  assert.match(t.el('stages').innerHTML,/data-hit="4".*1\/1_/)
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
