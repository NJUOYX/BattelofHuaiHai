// Store one initial position and one sparse delta per accepted command.
// No random stream, undo states, AI sessions or embedded assets are copied here.
function reviewDelta(before:any, after:any, cmd:any, extra:any){
  // lobster-trace: hh.review.record
  // lobster-trace: hh.review.loss
  // lobster-trace: hh.review.battle
  const kind=cmd.type==='choose'?before.pending?.kind:cmd.type
  const loss=[0,0],units:any[]=[],paths:any[]=[]
  const pending=before?.pending
  const actor=before?.units[cmd.id]?.side??pending?.side??before?.opening?.stage
  const changes=(old:any,current:any)=>[...new Set([...Object.keys(old),...Object.keys(current)])]
    .filter(h=>old[h]!==current[h]).map(h=>[h,current[h]??null])
  const frame:any={turn:after.turn,phase:after.phase,kind,units,loss,
    vp:[after.vp.PLA,after.vp.KMT],control:changes(before?.control??{},after.control),
    forts:changes(before?.forts??{},after.forts)}
  if(cmd.id&&Object.hasOwn(after.units,cmd.id))frame.unit=cmd.id
  if(after.options?.maintainTraffic)frame.traffic=true
  if(after.opening)frame.open=true
  if(actor==='PLA'||actor==='KMT')frame.actor=actor
  else if(kind!=='next'&&before&&[3,4,5,6,8,9].includes(before.phase))frame.actor=[3,5,8].includes(before.phase)?'PLA':'KMT'
  for(const id of Object.keys(after.units)){
    const u=after.units[id],v=before?.units[id]
    if((u.hex||v?.hex)&&(!v||u.hex!==v.hex||u.steps!==v.steps||u.formation!==v.formation)){
      units.push([id,u.hex,u.steps,u.formation])
    }
    if(!v)continue
    const withdrawn=kind==='promote'||kind==='exitBoard'||kind==='seal'&&before.opening?.stage==='KMT'||
      (id==='SHEET2_KMT_R00C07'&&cmd.path?.includes('2424'))
    if(!withdrawn&&v.steps>u.steps&&(v.hex||kind==='reinforceCombat'&&cmd.ids.includes(id))){
      loss[u.side==='PLA'?0:1]+=v.steps-u.steps
    }
    if(v.hex&&u.hex&&v.hex!==u.hex&&!before.opening){
      const end=cmd.id===id&&cmd.path?cmd.path.indexOf(u.hex):-1
      paths.push([id,v.formation,[v.hex,...(end<0?[u.hex]:cmd.path.slice(0,end+1))]])
    }
  }
  if(paths.length)frame.paths=paths
  if(kind==='attack')frame.target=cmd.to
  if(kind==='defend'&&after.pending?.kind!=='evade'&&after.last?.to===pending.to){
    const r=after.last
    frame.fight={hex:r.to,side:r.side,ids:pending.ids.slice(),attack:r.attack,defense:r.defense,
      raw:r.raw,roll:r.roll,column:r.column,result:r.result}
  }
  if(kind==='reinforceCombat'&&extra.reserve){
    const r=extra.reserve
    frame.fight={hex:cmd.to,side:before.units[cmd.ids[0]].side,ids:cmd.ids.slice(),
      raw:r.roll,roll:r.roll,column:r.column,result:r.result,attack:r.attack,defense:r.defense}
  }
  if(frame.fight){
    frame.actor=frame.fight.side
    frame.fight.origins=[...new Set(frame.fight.ids.map((id:string)=>before.units[id].hex).filter(Boolean))]
  }
  return frame
}

export function recordReview(before:any,after:any,cmd:any,extra:any){
  // lobster-trace: hh.review.record
  const prev=before.review
  if(cmd.type==='undo'){
    if(prev?.frames.length>1)after.review={...prev,frames:prev.frames.slice(0,-1)}
    return after
  }
  const start=prev?.start??before.rev
  const frames=prev?.frames??[reviewDelta(null,before,{type:'start'},null)]
  after.review={version:1,start,frames:[...frames,reviewDelta(before,after,cmd,extra)]}
  return after
}

export function validateReview(s:any,map:any){
  // lobster-trace: hh.review.persist
  const r=s.review
  if(r===undefined)return
  const ok=(value:any)=>{if(!value)throw Error('复盘数据无效，未读取存档')}
  const num=(x:any)=>Number.isSafeInteger(x)&&x>=0
  const hex=(h:any)=>typeof h==='string'&&Object.hasOwn(map,h)
  const unit=(id:any)=>typeof id==='string'&&Object.hasOwn(s.units,id)
  const str=(t:any)=>typeof t==='string'&&t.length<160
  const pair=(p:any[],test:any)=>Array.isArray(p)&&p.length===2&&p.every(test)
  const army=(f:any)=>f==='KMT'||f==='PLA'
  ok(r?.version===1&&num(r.start)&&r.start<=s.rev&&Array.isArray(r.frames)&&r.frames.length&&r.frames.length<=s.rev-r.start+1)
  let turn=0
  for(const f of r.frames){
    ok(f&&num(f.turn)&&f.turn>=Math.max(turn,1)&&f.turn<=s.turn&&num(f.phase)&&f.phase<=9&&str(f.kind))
    ok(turn===0?f.kind==='start'&&f.loss?.[0]===0&&f.loss?.[1]===0:f.kind!=='start')
    turn=f.turn
    ok(f.unit===undefined||unit(f.unit))
    ok(pair(f.loss,num)&&pair(f.vp,Number.isSafeInteger)&&(!f.actor||army(f.actor))&&(!f.target||hex(f.target)))
    ok(Array.isArray(f.units)&&f.units.every((v:any)=>Array.isArray(v)&&unit(v[0])&&(v[1]===null||hex(v[1]))&&num(v[2])&&str(v[3])))
    ok(Array.isArray(f.control)&&f.control.every((v:any)=>Array.isArray(v)&&hex(v[0])&&(v[1]===null||army(v[1]))))
    ok(Array.isArray(f.forts)&&f.forts.every((v:any)=>Array.isArray(v)&&hex(v[0])&&(v[1]===null||num(v[1]))))
    if(f.paths!==undefined)ok(Array.isArray(f.paths)&&f.paths.every((p:any)=>Array.isArray(p)&&unit(p[0])&&str(p[1])&&Array.isArray(p[2])&&p[2].length>=2&&p[2].every(hex)))
    const b=f.fight
    if(b!==undefined)ok(b&&hex(b.hex)&&army(b.side)&&Array.isArray(b.ids)&&b.ids.every(unit)&&Array.isArray(b.origins)&&b.origins.every(hex)&&
      num(b.roll)&&num(b.raw)&&str(b.column)&&str(b.result)&&num(b.attack)&&num(b.defense))
  }
  ok(turn===s.turn)
}

export function reviewIndex(state:any,map:any){
  // lobster-trace: hh.review.loss
  // lobster-trace: hh.review.battle
  // lobster-trace: hh.review.map
  const frames=state.review?.frames??[reviewDelta(null,state,{type:'start'},null)]
  const turns:any[]=[],battles:any[]=[],cities:any[]=[],paths:any[]=[],totals:any[]=[]
  const control:any={},loss=[0,0]
  let active:any=null
  frames.forEach((f:any,i:number)=>{
    if(turns.at(-1)?.turn!==f.turn)turns.push({turn:f.turn,first:i,combat:0,changes:0})
    const row=turns.at(-1)
    for(const [h,side] of f.control){
      const from=control[h]??'KMT',to=side??'KMT'
      if(i&&!frames[i-1].open&&from!==to&&map[h].town){
        cities.push({i,turn:f.turn,hex:h,from,to});row.changes++
      }
      control[h]=to
    }
    if(f.fight){
      active={...f.fight,i,turn:f.turn,loss:[0,0],follow:[]}
      battles.push(active);row.combat++
    }else if(!['loss','retreat','advance'].includes(f.kind))active=null
    for(const [id,formation,path] of f.paths??[]){
      paths.push({i,id,formation,side:state.units[id].side,path})
      if(active)active.follow.push((f.kind==='retreat'?'撤退':'挺进')+' '+path.at(-1))
    }
    for(const n of [0,1]){
      loss[n]+=f.loss[n]
      if(active)active.loss[n]+=f.loss[n]
    }
    totals.push([...loss]);row.loss=totals[i];row.vp=f.vp;row.end=i
  })
  return {state,frames,turns,battles,cities,paths,totals,start:state.review?.start??state.rev}
}

export function reviewFrame(index:any,cursor:number){
  // lobster-trace: hh.review.map
  // lobster-trace: hh.review.timeline
  const units:any={},control:any={},forts:any={}
  for(let i=0;i<=cursor;i++){
    const f=index.frames[i]
    for(const [id,hex,steps,formation] of f.units){
      const u=index.state.units[id]
      if(hex)units[id]={id,hex,steps,formation,side:u.side,small:u.small}
      else delete units[id]
    }
    for(const [h,v] of f.control)if(v)control[h]=v;else delete control[h]
    for(const [h,v] of f.forts)if(v)forts[h]=v;else delete forts[h]
  }
  return {units,forts,control}
}
