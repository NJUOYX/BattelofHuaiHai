// Observes committed commands only. History contains presentation data, never live game states.
function actionScene(before,after,c,cell){
  // lobster-trace: hh.playback.motion
  // lobster-trace: hh.playback.combat
  const old=before.units,units=after.units,p=before.pending,next=after.pending
  const kind=c.type==='choose'?p?.kind:c.type
  const names={move:'移动',rail:'铁运',attack:'发起进攻',defend:'战斗结算',loss:'分配损失',retreat:'撤退',advance:'挺进',evade:'提前转移',reroll:'渡河',place:'部署',wave:'增援',reinforce:'增援',rest:'休整',assign:'开局分损',reinforceCombat:'增援作战',sweep:'扫荡',politics:'政治攻势'}
  const army=side=>side==='PLA'?'解放军':'蒋军'
  const paths=[],marks={},detail=[],changes=[]
  const mark=(h,side)=>marks[h]??={side,role:'',lost:0,dead:0,effect:''}
  const battle=kind==='attack'?c:kind==='defend'?p:null
  const moving=kind==='move'||kind==='rail'
  const actor=old[c.id]||old[battle?.ids?.[0]]||old[c.ids?.[0]]||old[c.value]
  let title=names[kind]||'战况变化',side=actor?.side||p?.side
  if(battle){
    const to=battle.to
    mark(to,side==='PLA'?'KMT':'PLA').role='守'
    for(const h of new Set(battle.ids.map(id=>old[id].hex).filter(Boolean))){
      mark(h,side).role='攻'
      paths.push({route:[h,to],side,attack:true})
    }
    title+=' · '+battle.ids.length+' 支部队 → '+to
    if(kind==='defend'&&next?.kind!=='evade'&&after.last?.to===to){
      const r=after.last
      detail.push('攻 '+r.attack+' 对 守 '+r.defense+'（'+r.column+'）','骰 '+r.raw+' → '+r.roll)
      const result=cell?.(r.side,r.column,r.roll)
      if(result)detail.push('表损 攻 '+result.attacker.loss+' / 守 '+result.defender.loss)
      else detail.push(r.result)
    }else if(next?.kind==='evade')title='守军可提前转移 · '+to
  }
  if(kind==='politics'||kind==='sweep'){
    const target=old[c.to]
    mark(actor.hex,side).role='攻'
    mark(target.hex,target.side).role='守'
    paths.push({route:[actor.hex,target.hex],side,attack:true})
    title+=' · '+actor.name+' → '+target.name+' '+target.hex
  }
  if(kind==='reinforceCombat'){
    const cleared=c.ids.some(id=>units[id]?.hex===c.to)
    mark(c.to,cleared?side:(side==='PLA'?'KMT':'PLA')).role=cleared?'进':'守'
    title+=' · 场外 → '+c.to
    for(const id of c.ids){
      if(old[id].steps>units[id].steps)changes.push('待援 '+old[id].name+' '+old[id].steps+' → '+units[id].steps)
    }
  }
  if(moving||kind==='reroll'||kind==='retreat'||kind==='advance'||kind==='evade'){
    const seen=new Set()
    for(const [id,u] of Object.entries(old)){
      const v=units[id]
      if(!u.hex||!v?.hex||u.hex===v.hex)continue
      const key=u.hex+'-'+v.hex
      if(seen.has(key))continue
      seen.add(key)
      const path=c.paths?.[id]||(moving&&id===c.id?c.path:null)
      const end=path?path.indexOf(v.hex):-1
      const route=[u.hex,...(end<0?[v.hex]:path.slice(0,end+1))]
      paths.push({route,side:u.side,unit:{id:u.id||id,type:u.type,mode:u.mode,setup:{formation:u.setup?.formation}}})
      mark(u.hex,u.side).role='起'
      mark(v.hex,u.side).role=kind==='retreat'?'退':kind==='advance'?'进':'至'
      side=u.side
      title+=' · '+u.name+'　'+u.hex+' → '+v.hex
      if(moving)detail.push('行经 '+(route.length-1)+' 格'+(v.mp!=null?' · 剩余移动力 '+v.mp:''))
    }
    if(kind==='reroll'&&!paths.length){const u=old[p.id];mark(u.hex,u.side).role='停';title+=' · '+u.name+' 留在 '+u.hex}
    if(moving&&!paths.length){mark(actor.hex,side).role='停';title+=' · '+actor.name+' 留在 '+actor.hex}
    if(kind==='advance'&&c.value==='skip')return null
  }
  if(c.members?.length)title+=' · 编组 '+(c.members.length+1)+' 枚'
  for(const [id,u] of Object.entries(old)){
    const v=units[id]
    if(!u.hex||!v)continue
    const loss=u.steps-v.steps
    const effect=v.status>u.status?(v.status===2?'失能':'疲惫'):v.fatigue>u.fatigue?'疲劳 +'+(v.fatigue-u.fatigue):''
    if(!(loss>0)&&!effect)continue
    const h=v.hex||u.hex,m=mark(h,u.side)
    if(loss>0){
      m.lost+=loss
      if(!v.steps)m.dead++
      changes.push(army(u.side)+' '+u.name+' '+u.steps+' → '+v.steps)
    }
    if(effect&&v.hex)m.effect=effect
  }
  if(kind==='loss'&&before.battle?.to){
    const b=before.battle
    title+=' · '+b.to
    mark(b.to,b.side==='PLA'?'KMT':'PLA').role='守'
    for(const h of new Set(b.origins)){
      mark(h,b.side).role='攻'
      paths.push({route:[h,b.to],side:b.side,attack:true})
    }
  }
  if(!paths.length&&!battle&&units[c.id]?.hex&&['rest','place','wave','reinforce'].includes(kind)){
    const u=units[c.id]
    mark(u.hex,u.side).role=names[kind]
    title+=' · '+u.name+' '+u.hex
  }
  if(!Object.keys(marks).length)return null
  if(changes.length)detail.push('实损 '+changes.slice(0,2).join('、')+(changes.length>2?' 等 '+changes.length+' 支':''))
  const pending={loss:'待分配 '+(after.battle?.queue?.[0]?.remaining??'')+' 点损失',defend:'待防御',retreat:'待撤退',advance:'可挺进',evade:'待选择去向'}
  if(pending[next?.kind])detail.push(army(next.side)+pending[next.kind])
  return {title:(side?army(side)+' · ':'')+title,detail:detail.join('　'),paths,marks,complex:!!battle||paths.some(p=>p.attack)||kind==='reinforceCombat'||!!changes.length||kind==='retreat'||kind==='advance'}
}

function drawScene(scene,map,color,thumb,esc,duration){
  // lobster-trace: hh.playback.motion
  // lobster-trace: hh.playback.combat
  let svg='',sprites='',labels=''
  for(const {route,side,unit,attack} of scene.paths){
    const points=route.map(h=>map[h])
    const a=points.at(-2),b=points.at(-1),angle=Math.atan2(b.y-a.y,b.x-a.x)
    const d='M'+points.map(p=>p.x+','+p.y).join(' L')
    const ink=color(side)
    const start=points[0],second=points[1],theta=Math.atan2(second.y-start.y,second.x-start.x)
    const clipped=[{x:start.x+38*Math.cos(theta),y:start.y+38*Math.sin(theta)},
      ...points.slice(1,-1),{x:b.x-42*Math.cos(angle),y:b.y-42*Math.sin(angle)}]
    const cut='M'+clipped.map(p=>p.x+','+p.y).join(' L')
    svg+='<path d="'+cut+'" fill="none" stroke="#fff8df" stroke-width="12"/><path d="'+cut+'" fill="none" stroke="'+ink+'" stroke-width="7" '+(attack?'':'stroke-dasharray="12 5"')+'/>'
    svg+='<polygon transform="translate('+b.x+' '+b.y+') rotate('+angle*180/Math.PI+')" points="-34,0 -54,-12 -50,0 -54,12" fill="'+ink+'" stroke="#fff8df" stroke-width="2"/>'
    if(unit&&duration)sprites+='<g visibility="hidden"><set attributeName="visibility" to="visible" begin="indefinite" dur="'+duration+'ms"/><circle r="31" fill="#ffe4a3" stroke="'+ink+'" stroke-width="3"/>'+thumb(unit,true)+'<animateMotion begin="indefinite" path="'+d+'" dur="'+duration+'ms" fill="remove"/></g>'
  }
  for(const [h,m] of Object.entries(scene.marks)){
    const {x,y}=map[h],ink=color(m.side)
    const label=(text,dx,dy,bg)=>{
      const w=18+text.length*15
      return '<g transform="translate('+dx+' '+dy+')"><rect x="'+(-w/2)+'" y="-12" width="'+w+'" height="24" rx="7" fill="'+bg+'" stroke="#fff6dc" stroke-width="1.6"/><text text-anchor="middle" y="5" fill="white" font-size="15" font-weight="bold">'+esc(text)+'</text></g>'
    }
    const loss=m.lost?'−'+m.lost+(m.dead?' 歼灭'+(m.dead>1?'×'+m.dead:''):' 兵'):m.effect
    const above=scene.paths.some(({route})=>
      route[0]===h&&map[route[1]].y>y||route.at(-1)===h&&map[route.at(-2)].y>y)
    labels+='<g transform="translate('+x+' '+y+')">'+
      (m.role?label(m.role,-49,0,ink):'')+(loss?label(loss,0,above?-47:51,m.lost?'#942820':'#67441a'):'')+'</g>'
  }
  return labels+svg+sprites
}

function createPlayback({$,map,esc,color,thumb,focus,pause,cell,cinema}){
  // lobster-trace: hh.playback.inspect
  // lobster-trace: hh.playback.pace
  const history=[]
  let cursor=-1,follow=true,dwell=900
  const delay=speed=>Math.round(dwell*({fast:.32,normal:1,slow:1.8}[speed]||1))
  const setFollow=value=>{
    follow=value
    $('cueFollow').setAttribute('aria-pressed',String(value))
    $('cueFollow').textContent=value?'跟随开':'跟随关'
  }
  const paint=(review,speed)=>{
    review=review||cursor<history.length-1
    const scene=history[cursor]
    if(!scene)return
    const points=[...Object.keys(scene.marks),...scene.paths.flatMap(p=>p.route)].map(h=>map[h]).filter(Boolean)
    if(review||follow)focus(points)
    const duration=cinema?.mode()==='brief'||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?0:Math.min(1450,Math.round(delay(speed)*.52))
    // Halos sit behind the counters so stack counts and hex numbers stay legible.
    $('cueHalos').innerHTML=Object.entries(scene.marks).map(([h,m])=>{
      const {x,y}=map[h]
      return '<g transform="translate('+x+' '+y+')"><circle r="35" fill="#fff5da88" stroke="#fff9df" stroke-width="7"/><circle r="35" fill="none" stroke="'+color(m.side)+'" stroke-width="4"/></g>'
    }).join('')
    $('trails').innerHTML=drawScene(scene,map,color,thumb,esc,duration)
    // Inline SVG time starts at document load. Start each newly inserted motion now.
    for(const anim of $('trails').querySelectorAll?.('animateMotion, set')||[])anim.beginElement?.()
    cinema?.play(scene.presentation,speed,scene.complex)
    $('cueTitle').textContent=(review?'回看 '+(cursor+1)+'/'+history.length+' · ':'')+scene.title
    $('cueText').textContent=(review?'棋盘保持当前局面　':'')+scene.detail
    $('cuePrev').disabled=cursor===0
    $('cueNext').disabled=cursor===history.length-1
    $('cueOpen').hidden=true
    $('cue').hidden=false
  }
  const review=i=>{pause();cursor=i;paint(true,'normal')}
  $('cuePrev').onclick=()=>review(Math.max(0,cursor-1))
  $('cueNext').onclick=()=>review(Math.min(history.length-1,cursor+1))
  $('cueReplay').onclick=()=>review(cursor)
  $('cueFollow').onclick=()=>{setFollow(!follow);if(follow)paint(false,'normal')}
  const hide=()=>{cinema?.clear();$('cueOpen').hidden=!history.length;$('cue').hidden=true;$('cueHalos').innerHTML='';$('trails').innerHTML=''}
  $('cueClose').onclick=hide
  $('cueOpen').onclick=()=>review(history.length-1)
  const clear=()=>{history.length=0;cursor=-1;dwell=900;hide();setFollow(true)}
  clear()
  return {clear,delay,manual:()=>setFollow(false),following:()=>follow,
    show(before,after,c,speed='normal'){
      dwell=900
      if(c.type==='undo'){clear();return}
      const scene=actionScene(before,after,c,cell)
      if(!scene){hide();return}
      scene.presentation=cinema?.describe(before,after,c,cell)
      if(history.length===32)history.shift()
      history.push(scene)
      cursor=history.length-1
      dwell=scene.complex?3600:Math.min(2900,1900+Math.max(0,(scene.paths[0]?.route.length||2)-2)*170)
      paint(false,speed)
    }}
}
