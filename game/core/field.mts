import { resolvePoliticalOffensive, toggleMilitiaMode, resolveSweepMilitia } from './actions.mts'

// Campaign functions mutate only an already cloned transaction.
export function createField(ctx:any) {
  // lobster-trace: hh.field.panel
  const {data,list,at,side,adjacent,zoc,capacity,hasSupplyLine,check,add,roll,damage,addFatigue}=ctx
  const map=data.map
  const on=(s:any)=>list(s).filter((u:any)=>u.hex)
  const model=(u:any)=>({...u,faction:u.side,unitType:u.type})
  const mode=(u:any,m:string)=>{
    check(m==='G'||m==='M','民兵面无效')
    Object.assign(u,{mode:m,small:m==='G',move:m==='G'?0:3,defense:m==='G'?1:0,attack:0,status:0,isolated:false})
  }

  function migrate(s:any){
    // lobster-trace: hh.field.formation
    // lobster-trace: hh.field.militia
    // lobster-trace: hh.field.return
    const groups=new Set(list(s).map((u:any)=>u.formation))
    for(const key of ['formations','broken']){
      s[key]=[...new Set(s[key].flatMap((name:string)=>{
        if(groups.has(name))return [name]
        const matches=list(s).filter((u:any)=>u.side==='PLA'&&u.formation.slice(2)===name)
        const used=matches.filter((u:any)=>key==='broken'?u.type==='hq'&&!u.steps:u.walked||u.id===s.moving)
        return (used.length?used:matches).map((u:any)=>u.formation)
      }))]
    }
    for(const u of list(s))if(u.type==='militia'){
      mode(u,u.mode??'G')
      check(Number.isFinite(u.mp)&&u.mp>=0&&u.mp<=u.move,'民兵移动力无效')
      check(u.returnTurn===undefined||(!u.hex&&u.steps===1&&Number.isInteger(u.returnTurn)&&u.returnTurn>=1&&u.returnTurn<=s.turn+2),'民兵增援日期无效')
    }
  }

  function targets(s:any,u:any){
    // lobster-trace: hh.field.politics
    if(u.side!=='PLA'||u.independent||s.combat||s.formations.includes(u.formation))return []
    const members=on(s).filter((v:any)=>v.formation===u.formation)
    if(!members.some((v:any)=>v.type==='hq'))return []
    const reach=new Set(members.flatMap((v:any)=>adjacent(v.hex)))
    return on(s).filter((v:any)=>v.side==='KMT'&&v.isolated&&reach.has(v.hex)&&
      (v.type!=='hq'||at(s,v.hex).length===1))
  }

  function fortSites(s:any,u:any){
    // lobster-trace: hh.field.fort
    if(u.side!=='KMT')return []
    if(u.type==='engineer')return !map[u.hex].town&&!(s.forts[u.hex]>=2)?[u.hex]:[]
    if(u.type!=='hq')return []
    const blocked=zoc(s,'PLA')
    for(const v of on(s))if(v.side==='PLA')blocked.add(v.hex)
    const sites=new Set<string>(on(s).filter((v:any)=>v.side==='KMT').map((v:any)=>v.hex))
    return [...sites].filter(h=>!map[h].town&&!s.forts[h]&&hasSupplyLine(u.hex,h,blocked,u.range))
  }

  function options(s:any,u:any){
    // lobster-trace: hh.field.panel
    // lobster-trace: hh.field.militia
    const out:{type:string,to:string,label:string}[]=[]
    if(!side(s)||!u?.hex||u.side!==side(s)||u.done||u.walked||s.pending||s.outcome)return out
    const put=(type:string,to:string,label:string)=>out.push({type,to,label})
    if(u.type==='militia'){
      if(fitsFlip(s,u))
        put('flip','',u.small?'转为地方武装 · 移 3 防 0':'转为民团 · 移 0 防 1')
    }
    if(s.forts[u.hex])put('demolish','','拆除本格工事 · 疲惫')
    for(const h of fortSites(s,u))put('build',h,(s.forts[h]?'升级':'修建')+'工事 · '+h+' · 疲惫')
    for(const v of targets(s,u))put('politics',v.id,'政攻 · '+v.hex+' '+v.name+' · 编制转移动')
    if(u.side==='KMT'&&u.steps===2)for(const h of adjacent(u.hex))
      for(const v of at(s,h))if(v.type==='militia')put('sweep',v.id,'扫荡 · '+h+' '+v.name+' · 骰 6 消灭')
    return out
  }

  function fitsFlip(s:any,u:any){
    // lobster-trace: hh.field.militia
    const others=at(s,u.hex).filter((v:any)=>v!==u)
    return u.small?others.reduce((n:number,v:any)=>n+(v.small?0:v.steps),0)<6:others.filter((v:any)=>v.small).length<3
  }

  function canReturn(s:any,u:any,h:string){
    // lobster-trace: hh.field.return
    const t=map[h]
    if(s.phase!==2||u?.type!=='militia'||u.hex||!t||t.water)return false
    if(u.returnTurn?u.returnTurn>s.turn:u.steps!==0||s.replacements<1)return false
    return t.source&&capacity(s,h,[{...u,steps:1}])
  }

  function execute(s:any,c:any){
    // lobster-trace: hh.field.politics
    // lobster-trace: hh.field.fort
    // lobster-trace: hh.field.militia
    // lobster-trace: hh.field.return
    const u=s.units[c.id],v=s.units[c.to]
    if(c.type==='rebuild'){
      check(canReturn(s,u,c.to),'需要合法补给源边界格及可用民兵')
      if(!u.returnTurn)s.replacements--
      delete u.returnTurn
      u.steps=1;u.hex=c.to;u.done=false;u.mp=u.move
      add(s,u.name+' 入场 '+c.to)
      return
    }
    const choice=options(s,u).find(o=>o.type===c.type&&o.to===(c.to??''))
    check(choice,'该单位或目标不满足专项行动条件')
    if(c.type==='politics'){
      const raw=roll(s)
      const units=Object.fromEntries(on(s).map((w:any)=>[w.id,model(w)]))
      const catalog={hexes:{[v.hex]:{neighbors:map[v.hex].n}},tables:{prisonerTable:{rows:data.tables.prisoner}}}
      const r=resolvePoliticalOffensive({units,events:s.events,forts:s.forts,replacements:s.replacements},catalog,u.formation,v.id,raw)
      s.formations.push(u.formation)
      const next=r.state.units[v.id]
      s.replacements=r.state.replacements
      v.status=next.status
      while(v.steps>next.steps)damage(s,v)
      if(r.surrendered)add(s,u.formation+' 政攻 '+v.name+' · 骰 '+raw+' → '+r.die+' · 投诚 '+r.surrendered)
      else if(r.cell.fatigue){
        if(s.options?.fullRules&&addFatigue)addFatigue(s,v,1,'combat')
        add(s,u.formation+' 政攻 '+v.name+' · 骰 '+raw+' → '+r.die+' · 疲惫')
      }else add(s,u.formation+' 政攻 '+v.name+' · 骰 '+raw+' → '+r.die+' · 无效果')
      return
    }
    if(s.moving&&s.moving!==u.id)s.units[s.moving].done=true
    s.moving=null
    u.done=true
    if(c.type==='flip'){
      const next=toggleMilitiaMode({units:{[u.id]:{...model(u),done:false}}},u.id)
      mode(u,next.units[u.id].mode);u.mp=u.move
    }else if(c.type==='sweep'){
      const raw=roll(s)
      const r=resolveSweepMilitia({units:{[u.id]:{...model(u),done:false},[v.id]:model(v)}},
        {[u.hex]:{neighbors:map[u.hex].n}},u.id,v.id,raw)
      if(r.eliminated)damage(s,v)
      add(s,u.name+' 扫荡 '+v.name+' · 骰 '+raw+(r.eliminated?' 消灭':' 未命中'))
      return
    }else{
      if(c.type==='build')s.forts[c.to]=(s.forts[c.to]??0)+1
      else delete s.forts[u.hex]
      if(u.type!=='militia'){
        if(s.options?.fullRules&&addFatigue)addFatigue(s,u,1,'fort')
        else if(u.status===2)damage(s,u)
        else u.status++
      }
    }
    add(s,u.name+' '+choice!.label)
  }

  function escapeSites(s:any,m:any){
    // lobster-trace: hh.field.evade
    const z=zoc(s,'KMT'),h=map[m.hex]
    return Object.keys(h.n).filter(d=>!h.river.includes(d)).map(d=>h.n[d])
      .filter(t=>!map[t].water&&!z.has(t)&&capacity(s,t,[m]))
  }
  function evade(s:any,p:any){
    // lobster-trace: hh.field.evade
    const ms=at(s,p.to).filter((u:any)=>u.type==='militia'&&u.mode==='M')
    if(!ms.length)return false
    const options=escapeSites(s,ms[0])
    if(!options.length)return false
    const raw=roll(s),limit=Math.max(...p.ids.map((id:string)=>s.units[id].move))
    add(s,'地方武装提前转移 · 骰 '+raw+'，需要 '+limit+' 或以上')
    if(raw<limit)return false
    for(const id of p.ids)s.units[id].done=true
    s.pending={kind:'evade',side:'PLA',id:ms[0].id,options}
    add(s,'本次交战无效，请选择转移格')
    return true
  }
  function delay(s:any,u:any,e:any){
    // lobster-trace: hh.field.return
    if(u.type!=='militia'||!(e.disorganize||e.fatigue))return false
    u.returnTurn=s.turn+(e.disorganize?2:1);u.hex=null
    add(s,u.name+' 暂离，第 '+u.returnTurn+' 回合可增援')
    return true
  }
  return {migrate,options,canReturn,execute,evade,escapeSites,delay}
}
