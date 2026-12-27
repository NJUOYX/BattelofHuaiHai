import {evaluateAttackDist,compareStable} from './evaluate.mts'

export function searchProfile(level:string){
  // lobster-trace: hh.strategy.levels
  if(level==='hard')return {width:10,teams:14,reply:true}
  if(level==='easy')return {width:2,teams:2,reply:false}
  return {width:5,teams:7,reply:false}
}

// Plans are reconstructed from visible forces after each command. No hidden history or RNG.
export function campaignPlan(g:any,s:any,side:string){
  // lobster-trace: hh.strategy.plan
  const troops=g.list(s).filter((u:any)=>u.hex)
  const red=troops.filter((u:any)=>u.side==='PLA'),blue=troops.filter((u:any)=>u.side==='KMT')
  const danger=red.some((u:any)=>g.dist(u.hex,'2424')<=3)
  const last=s.turn>=(s.maxTurns??g.spec.turns)
  const surrounded=(u:any)=>u.isolated||s.surroundedSince?.[u.formation]!=null
  const pockets=blue.map((u:any)=>{
    const near=red.filter((v:any)=>g.dist(v.hex,u.hex)<=3).length
    return {u,weight:(surrounded(u)?80:0)+(u.type==='hq'?18:0)+Math.min(near,12)*3-g.dist(u.hex,'2910')}
  }).sort((a:any,b:any)=>b.weight-a.weight||a.u.id.localeCompare(b.u.id))
  const focus=pockets[0]?.u
  const pocket=focus&&surrounded(focus)
  const direction=focus?.hex||'2910'
  const corridor=['2310','2016','2424']
  const road=blue.filter((u:any)=>!surrounded(u)&&u.hex!==direction).map((u:any)=>u.hex).concat(corridor)
    .filter((h:string)=>h!==direction).sort((a:string,b:string)=>g.dist(direction,a)-g.dist(direction,b))[0]
  const block=Object.values(g.selectHex(s,direction).hex.n).filter((h:any)=>!g.selectHex(s,h).hex.water)
    .sort((a:any,b:any)=>g.dist(a,road)-g.dist(b,road))[0] as string||road
  const own=side==='PLA'
  let goal=own?'集中兵力，合围敌军':'保卫徐蚌交通线',target=own?direction:'2310'
  if(own&&pocket)goal='围歼孤立部队，阻断增援'
  if(own&&s.events?.mainForcePhobia){goal='迫近徐州';target='2310'}
  else if(own&&last){goal='终局抢分，争夺重镇';target=s.control['2310']==='PLA'?'2424':'2310'}
  if(!own&&pocket){goal='接应被围兵团，打通解围通道';target=direction}
  if(!own&&s.events?.mainForcePhobia&&!pocket){goal='屏护徐州，封锁接近路';target='2310'}
  if(!own&&danger){goal='保卫蚌埠，阻止突入';target='2424'}
  return {goal,target,block,road,direction,danger,last,pocket:!!pocket}
}

export function defenseReply(g:any,s:any,p:any){
  // lobster-trace: hh.strategy.response
  const guards=g.at(s,p.to),town=g.selectHex(s,p.to).hex.town
  const strongest=[...guards].sort((a,b)=>g.stat(b,'defense')-g.stat(a,'defense'))[0]
  const supports=g.supporters(s,guards.map((u:any)=>u.id),p.to)
    .sort((a:any,b:any)=>b.support-a.support||a.id.localeCompare(b.id))
  let best:any={},cost=Infinity
  for(const air of p.side==='KMT'&&s.air>=2?[false,true]:[false]){
    for(let n=0;n<=Math.min(3,supports.length);n++){
      const def:any={support:supports.slice(0,n).map((u:any)=>u.id),air}
      if(town)def.town=strongest.id
      let result
      try{result=evaluateAttackDist(g,s,p.ids,p.to,p.off,def)}catch{continue}
      const value=result.ev+n*.025+(air ? 0.12:0)
      if(value<cost){best=def;cost=value}
    }
  }
  return best
}

export function rankEngagement(g:any,s:any,a:any,plan:any,hard:boolean){
  // lobster-trace: hh.strategy.response
  const guards=g.at(s,a.to),side=guards[0].side
  const off={armor:a.armor,support:a.support,air:false}
  const reply=hard?defenseReply(g,s,{side,to:a.to,ids:a.ids,off}):{}
  let dist=evaluateAttackDist(g,s,a.ids,a.to,off,reply)
  if(a.canAir){
    const alt=evaluateAttackDist(g,s,a.ids,a.to,{...off,air:true},reply)
    if(alt.ev>dist.ev+.15){off.air=true;dist=alt}
  }
  // Save artillery if the last modifier has no marginal value.
  if(hard)while(off.support.length){
    const less={...off,support:off.support.slice(0,-1)}
    const alt=evaluateAttackDist(g,s,a.ids,a.to,less,reply)
    if(alt.ev<dist.ev-.01)break
    off.support=less.support;dist=alt
  }
  const priority=(a.to===plan.target ? 0.20:0)+(guards.some((v:any)=>v.isolated) ? 0.19:0)
    +(guards.some((v:any)=>v.type==='hq') ? 0.17:0)+(a.to==='2424'?.45:0)
  const risk=s.options.coordination&&a.formations.length>1 ? 0.12:0
  const score=dist.ev+priority*Math.min(1,dist.avgDefLoss+dist.retreatMarks)-risk
  return {cmd:{type:'attack',ids:a.ids,to:a.to,...off,version:s.rev},formations:a.formations,ev:dist.ev,dist,score}
}

export function chooseManeuver(g:any,s:any,actor:string,plan:any,level:string,reserved:Set<string>){
  // lobster-trace: hh.strategy.maneuver
  const profile=searchProfile(level),red=actor==='PLA'
  const units=g.list(s).filter((u:any)=>u.hex)
  const mine=units.filter((u:any)=>u.side===actor),foes=units.filter((u:any)=>u.side!==actor)
  const z=g.zoc(s,g.enemy(actor))
  const info=new Map<string,any>()
  const cell=(h:string)=>{
    if(!info.has(h)){
      const site=g.selectHex(s,h)
      const friends=mine.filter((u:any)=>g.dist(h,u.hex)<=1)
      const adjacent=foes.filter((u:any)=>g.dist(h,u.hex)===1)
      const threat=adjacent.reduce((n:number,u:any)=>n+g.stat(u,'attack'),0)
      const cover=friends.reduce((n:number,u:any)=>n+g.stat(u,'defense'),0)
      info.set(h,{...site,threat,cover,contact:adjacent.length})
    }
    return info.get(h)
  }
  const hqs=mine.filter((u:any)=>u.type==='hq')
  const formation=(u:any)=>u.independent?u.id:u.formation
  const canWin=(u:any)=>red&&(g.dist(u.hex,'2424')<=u.mp||s.events.mainForcePhobia&&g.dist(u.hex,'2310')<=u.mp+1)
  const urgent=(u:any)=>canWin(u)||!red&&plan.danger&&g.dist(u.hex,'2424')<=u.mp
  const mission=(u:any)=>{
    if(level==='easy')return plan.target
    if(red){
      if(plan.last||s.events.mainForcePhobia)return plan.target
      if(g.dist(u.hex,'2424')<=6)return '2424'
      return g.dist(u.hex,plan.block)<g.dist(u.hex,plan.direction)?plan.block:plan.target
    }
    if(plan.danger)return '2424'
    if(u.isolated||s.surroundedSince?.[u.formation]!=null)return plan.road
    if(plan.pocket)return plan.block
    if(s.events.mainForcePhobia)return '2310'
    return ['2310','2016','2424'].sort((a,b)=>g.dist(u.hex,a)-g.dist(u.hex,b))[0]
  }
  const priority=(u:any)=>Number(urgent(u))*1000+Number(u.isolated)*24+g.stat(u,'attack')*3-g.dist(u.hex,mission(u))
  // As the main axis fills up, demand more than a marginal improvement from reserves.
  const moved=mine.filter((u:any)=>u.walked>0).length
  const threshold=7+Math.floor(moved*100/Math.max(1,mine.length))
  const available=mine.filter((u:any)=>!u.done&&!u.walked&&u.mp>0&&(!reserved.has(formation(u))||urgent(u)))
    .map((u:any)=>({u,value:priority(u)})).sort((a:any,b:any)=>b.value-a.value||a.u.id.localeCompare(b.u.id))
  let best:any=null,examined=0
  const probe={...s,units:Object.fromEntries(units.map((u:any)=>[u.id,u]))}
  for(const {u} of available){
    if(!urgent(u)&&examined>=profile.width&&(best||examined>=profile.width*3))break
    const aim=mission(u),base=cell(u.hex),hq=hqs.find((v:any)=>v.formation===u.formation&&v.id!==u.id)
    const slow=!!(s.options.fullRules&&(u.isolated||!u.perpetual&&u.fatigue>=u.quality))
    const routes=Object.values(g.routes(probe,u.id,false,slow)) as any[]
    if(!red&&profile.reply&&s.phase===6&&u.steps<=s.rail&&cell(u.hex).hex.rail.length){
      for(const r of Object.values(g.routes(probe,u.id,true)) as any[]){
        if(g.dist(u.hex,r.h)>2)routes.push({...r,rail:true})
      }
    }
    if(!routes.length)continue
    examined++
    for(const r of routes){
      const h=r.h,site=cell(h),toward=(goal:string)=>g.dist(u.hex,goal)-g.dist(h,goal)
      const win=red&&(h==='2424'||s.events.mainForcePhobia&&g.dist(h,'2310')===1)
      const save=!red&&plan.danger&&h==='2424'&&!site.units.some((v:any)=>!v.small)
      if(reserved.has(formation(u))&&!win&&!save)continue
      const progress=toward(aim)
      let score=progress*11-r.dice*16-r.cost
      if(!red&&s.events.mainForcePhobia&&g.dist(h,'2310')===1&&!site.units.length)score+=32
      if(!red&&s.events.mainForcePhobia&&g.dist(u.hex,'2310')===1&&base.units.length===1)score-=60
      if(site.hex.town&&site.control!==actor)score+=h==='2310'?170:plan.last?95:48
      if(base.units.length===1&&(s.forts[u.hex]||!red&&['2310','2424'].includes(u.hex)))score-=190
      if(level!=='easy'){
        const vulnerable=u.type==='hq'||u.type.startsWith('artillery')
        if(hq&&g.dist(h,hq.hex)>(hq.range??3))score-=16
        if(z.has(h))score-=vulnerable?95:7
        if(site.contact&&vulnerable)score-=65
        if(!vulnerable&&red&&g.dist(h,plan.direction)===1&&!site.units.length)score+=17
        if(h===plan.block&&!site.units.length)score+=15
        if(!red&&(site.hex.rail.length||site.hex.road.length))score+=5
        if(!red&&u.isolated)score+=toward(plan.road)*11
        if(u.type==='hq'){
          const count=(at:string)=>mine.filter((v:any)=>v.formation===u.formation&&g.dist(at,v.hex)<=(u.range??3)).length
          score+=(count(h)-count(u.hex))*10
        }
        if(profile.reply){
          const defense=site.cover+(g.dist(h,u.hex)>1?g.stat(u,'defense'):0)
          score-=Math.max(0,site.threat-defense)*6
          if(site.contact&&defense>site.threat)score+=6
          if(base.threat>base.cover&&site.threat<base.threat)score+=14
          if(base.units.length===1&&base.hex.town&&base.threat)score-=34
        }
      }
      if(s.options.assembly&&!red&&s.queue.bengbu.length&&['第六兵团','第八兵团'].includes(u.formation)&&r.path.some((k:string)=>g.dist('2424',k)>2))score-=250
      if(r.rail)score-=6*u.steps
      if(win||save)score=(win?2000:1200)-r.dice*50-r.cost
      if(score<=threshold)continue
      const cmd={type:r.rail?'rail':'move',id:u.id,path:r.path,slow:!r.rail&&slow,version:s.rev}
      const role=r.rail?'铁路调防':win?'抢占胜利目标':save?'增防蚌埠':u.isolated&&!red?'撤向友军':aim===plan.block?(red?'阻援封口':'打通走廊'):red?'集中兵力':'维持防线'
      const candidate={cmd,dest:h,score,role,aim:win||save?h:aim}
      if(!best||compareStable(candidate,best)<0)best=candidate
    }
  }
  return best
}

// Two independent attacks can outscore one large attack. Do not spend a support twice.
export function attackOrder(attacks:any[],air:number,deep:boolean){
  // lobster-trace: hh.strategy.response
  const feasible=attacks.filter(a=>a.score>=-.05&&a.ev>=-.28)
  if(!deep||feasible.length<2)return feasible
  const shortlist=feasible.slice(0,24)
  return shortlist.map(a=>{
    const used=new Set([...a.cmd.ids,...a.cmd.support])
    const second=shortlist.find(b=>b.score>0&&a.cmd.to!==b.cmd.to&&
      !(a.cmd.air&&b.cmd.air&&air<4)&&![...b.cmd.ids,...b.cmd.support].some(id=>used.has(id)))
    return {a,total:a.score+.85*(second?.score??0)}
  }).sort((x,y)=>y.total-x.total||compareStable(x.a,y.a)).map(x=>x.a)
}
