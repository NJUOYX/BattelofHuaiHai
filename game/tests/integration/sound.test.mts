import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {buildRelease} from '../../tools/release.mts'

const html=buildRelease(),script=html.match(/<script>([\s\S]*?)<\/script>/)![1]
const boot=(storage=new Map(),fail=false)=>{
  const nodes:any={},played:any[]=[]
  const el=(k:string)=>nodes[k]??={value:'',clientWidth:900,clientHeight:650,style:{},classList:{toggle(){}},setAttribute(){},querySelectorAll(){return []},showModal(){},close(){}}
  class Audio{
    src:string
    constructor(src:string){this.src=src}
    play(){played.push(this);if(fail)return Promise.reject(Error('blocked'))}
    pause(){this.paused=true}
    paused=false
  }
  const ctx:any={window:{Audio},structuredClone,document:{getElementById:el,body:el('doc')},
    localStorage:{getItem:(k:string)=>storage.get(k),setItem:(k:string,x:string)=>storage.set(k,x)}}
  runInNewContext(script,ctx)
  const click=(action:string)=>el('action').onclick({target:{closest:()=>({dataset:{action}})}})
  return {el,played,click,ctx}
}

test('T.sound.offline',()=>{
  // lobster-trace: hh.sound.offline
  const {played,el}=boot()
  assert.equal(played.length,0)
  const files=[...html.matchAll(/data:audio\/mpeg;base64,([A-Za-z0-9+/=]+)/g)]
  assert.equal(files.length,13)
  assert.equal(new Set(files.map(m=>m[1])).size,13)
  el('sound').onclick()
  assert.equal(played.length,0)
  for(const key of ['dice','battle','move','turn']){
    const bytes=readFileSync(new URL('../../audio/'+key+'.mp3',import.meta.url))
    assert.ok(bytes.length>500&&html.includes(bytes.toString('base64')))
    el('preview-'+key).onclick()
    assert.ok(played.at(-1).src.endsWith(bytes.toString('base64')))
  }
})

test('T.sound.cues',()=>{
  // lobster-trace: hh.sound.cues
  const {ctx,played,click,el}=boot()
  const cue=ctx.soundCue
  const s={phase:3,turn:1,cursor:1}
  for(const [cmd,key] of Object.entries({move:'move',place:'place',defend:'battle',attack:'attack',repair:'supply',undo:'undo',assign:'loss'}))
    assert.equal(cue(cmd,s,s),key)
  assert.equal(cue('next',s,{...s,cursor:2}),'dice')
  assert.equal(cue('next',s,{...s,phase:4}),'phase')
  assert.equal(cue('next',s,{...s,turn:2,cursor:2}),'turn')
  assert.equal(cue('defend',s,{...s,outcome:{}}),'end')
  assert.equal(cue('choose',{...s,pending:{kind:'loss'}},s),'loss')
  click('seal');el('no').onclick();assert.equal(played.length,0)
  click('seal');el('yes').onclick();assert.equal(played.length,1)
  assert.ok(played[0].src.includes(readFileSync(new URL('../../audio/dice.mp3',import.meta.url)).toString('base64')))
})

test('T.sound.settings',()=>{
  // lobster-trace: hh.sound.settings
  const store=new Map(),a=boot(store)
  a.el('sound').onclick()
  a.el('volume').value='28';a.el('volume').oninput()
  a.el('preview-move').onclick()
  assert.equal(a.played.at(-1).volume,.28)
  a.el('mute').onclick()
  assert.equal(a.played.at(-1).paused,true)
  assert.equal(store.size,1)
  const b=boot(store,true)
  b.el('sound').onclick()
  b.el('preview-dice').onclick();assert.equal(b.played.length,0)
  b.el('mute').onclick();b.el('preview-dice').onclick()
  assert.equal(b.played.at(-1).volume,.28)
  b.click('seal');b.el('yes').onclick()
  assert.ok(store.has('huaihai.scen3.v2'))
  assert.ok(!store.get('huaihai.scen3.v2').includes('huaihai.sound'))
})
