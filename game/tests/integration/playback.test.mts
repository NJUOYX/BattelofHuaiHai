import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const env:any={window:{}}
for(const name of ['playback','opponent'])runInNewContext(readFileSync(new URL('../../ui/'+name+'.js',import.meta.url),'utf8'),env)
const u=(hex:string|null,steps=2,side='PLA')=>({hex,steps,side,name:'军',status:0})
const start={units:{a:u('A'),b:u('B'),d:u('D',2,'KMT')}}
const moved={units:{...start.units,a:u('C')}}
const cmd={type:'move',id:'a',path:['B','C','D']}
const fixture=()=>{
  const el:any={},$=(key:string)=>el[key]??={setAttribute(){}}
  const map={A:{x:0,y:0},B:{x:100,y:0},C:{x:200,y:0},D:{x:100,y:100}}
  let pauses=0
  const ui=env.createPlayback({$,map,esc:String,color:()=> 'red',thumb:()=>'<use/>',focus(){},pause(){pauses++}})
  return {ui,$,pauses:()=>pauses}
}

test('T.playback.motion',()=>{
  // lobster-trace: hh.playback.motion
  const {ui,$}=fixture()
  ui.show(start,moved,cmd)
  assert.match($('trails').innerHTML,/animateMotion/)
  assert.match($('trails').innerHTML,/100,0/)
  assert.doesNotMatch($('trails').innerHTML,/100,100/)
  env.window.matchMedia=()=>({matches:true})
  ui.show(start,moved,cmd)
  assert.doesNotMatch($('trails').innerHTML,/animateMotion/)
  assert.match($('trails').innerHTML,/polygon/)
  delete env.window.matchMedia
})

test('T.playback.combat',()=>{
  // lobster-trace: hh.playback.combat
  const {ui,$}=fixture()
  const before={...start,pending:{ids:['a','b'],to:'D',kind:'defend'}}
  const after={units:{a:u('A',1),b:u('B'),d:u(null,0,'KMT')},last:{to:'D',attack:7,defense:3,column:'2:1',raw:4,roll:5,result:'X'},pending:{kind:'loss',side:'PLA'},battle:{queue:[{remaining:1}]}}
  ui.show(before,after,{type:'defend'})
  assert.equal(($('trails').innerHTML.match(/>攻</g)||[]).length,2)
  assert.match($('trails').innerHTML,/歼灭/)
  assert.match($('trails').innerHTML,/−1/)
  assert.match($('cueText').textContent,/骰 4 → 5.*待分配 1/)
  ui.show(before,{...after,pending:{kind:'evade'}},{type:'defend'})
  assert.doesNotMatch($('cueText').textContent,/骰/)
})

test('T.playback.pace',()=>{
  // lobster-trace: hh.playback.pace
  const {ui}=fixture()
  ui.show(start,moved,cmd)
  const ms=ui.delay('normal')
  assert.ok(ui.delay('fast')<ms&&ms>=1800&&ui.delay('slow')>ms)
  const timers:any[]=[],el:any={},$=(k:string)=>el[k]??={}
  env.setTimeout=(fn:any,d:number)=>timers.push({fn,d})
  env.clearTimeout=()=>{}
  let rev=0
  const api={resolveOwner:()=> 'KMT',createCpuStorage:()=>({save(){}}),createSessionState:()=>({mode:'cpu',humanSeat:'PLA',speed:'normal'}),makeToken(){},checkToken:()=>true,stateFingerprint:()=>rev,planDecision:()=>({decision:{kind:'command',command:{type:'move'}}})}
  const cpu=env.createOpponentController({$,api,getGame:()=>({scenarioId:'scen_3'}),getState:()=>({rev}),applyCommand(){rev++;return true},onRender(){},onSync(){},delay:ui.delay})
  cpu.bindControls();cpu.setMode('cpu_kmt');el.aiToggle.onclick()
  assert.equal(timers[0].d,ms)
  el.aiSpeed.onclick();timers[0].fn();assert.equal(rev,0)
  cpu.pause();timers[1].fn();assert.equal(rev,0)
  el.aiStep.onclick();assert.equal(rev,1);assert.equal(timers.length,2)
})

test('T.playback.inspect',()=>{
  // lobster-trace: hh.playback.inspect
  const {ui,$,pauses}=fixture()
  const original=JSON.stringify(start)
  ui.show(start,moved,cmd);ui.show(moved,start,{...cmd,path:['A']})
  $('cuePrev').onclick()
  assert.equal(pauses(),1)
  assert.match($('cueTitle').textContent,/回看/)
  assert.equal(JSON.stringify(start),original)
  ui.clear()
  assert.equal($('cue').hidden,true)
  assert.equal($('trails').innerHTML,'')
})
