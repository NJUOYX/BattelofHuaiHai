import { validateUnitZone } from '../scenarios/scen_3.mts'

// Opening is a separate, versioned transaction before the first preparation phase.
export function createOpening(ctx:any) {
  // lobster-trace: hh.opening.handoff
  const {data,start,list,at,capacity,dist,zoc,roll,damage,check,add}=ctx
  const map=data.map
  const corps=['25','64','100','44']
  const deployed=new Set(data.initialDeployments.map((p:any)=>p.counterId))
  const pool=(u:any)=>['第六兵团','第八兵团'].includes(u.formation)&&u.id!=='SHEET2_KMT_R03C00'&&u.id!==data.ids.div181
  const eligible=(u:any,code:string)=>u?.hex&&u.formation==='第七兵团'&&u.parentCode===code&&u.id!==data.ids.div148
  const members=(s:any)=>list(s).filter((u:any)=>u.hex&&u.formation==='十二兵团').map((u:any)=>u.hex)
  const sources=Object.keys(map).filter(h=>map[h].source)
  const towns=Object.keys(map).filter(h=>map[h].town&&sources.some(t=>dist(h,t)<=10))
  const fortZone=(h:string)=>dist('2310',h)===1?'徐州':dist('2910',h)<=1?'碾庄集':null

  function opening(seed?:number){
    // lobster-trace: hh.opening.preset
    const s=start(seed)
    for(const u of list(s))if(u.side==='PLA')u.hex=null
    s.control={}
    s.options.assembly=false
    s.opening={stage:'KMT',due:[],dice:[]}
    validate(s)
    return s
  }

  function zone(s:any,u:any,h:string,twelfth=members(s)){
    // lobster-trace: hh.opening.deploy
    if(!Object.hasOwn(map,h)||map[h].water)return false
    if(u.id==='SHEET1_PLA_R11C06')return dist(h,'1008')<=4
    if(u.id==='SHEET1_PLA_R11C07')return twelfth.some((t:string)=>dist(t,h)<=2)
    if(u.parentCode==='GB'&&u.side==='KMT'&&dist(h,'2310')>1){
      return at(s,h).some((v:any)=>['第七兵团','十三兵团'].includes(v.formation))
    }
    return !validateUnitZone(data.units[u.id].setup,h,twelfth)
  }

  function validate(s:any){
    // lobster-trace: hh.opening.handoff
    // lobster-trace: hh.opening.preset
    // lobster-trace: hh.opening.roster
    const o=s.opening,pla=o.stage==='PLA'
    check(s.turn===1&&s.phase===0&&!s.outcome&&!s.pending&&!s.battle&&!s.undo&&['KMT','damage','PLA'].includes(o.stage),'开局阶段无效')
    check(Array.isArray(o.due)&&Array.isArray(o.dice)&&typeof s.options.assembly==='boolean','开局记录损坏')
    const fresh=o.stage==='KMT'
    check(o.dice.length===(fresh?0:4)&&s.cursor===o.dice.length&&o.dice.every((n:number)=>Number.isInteger(n)&&n>=1&&n<=6),'开局骰序无效')
    const hits=corps.filter((_,i)=>o.dice[i]>=4)
    check(o.due.length<=hits.length&&o.due.every((c:string,i:number)=>c===hits[hits.length-o.due.length+i])&&(o.stage==='damage')===!!o.due.length,'初损顺序无效')
    const twelfth=members(s),us=list(s)
    const expectedLosses=new Map<string,number>()
    for(const id of fresh?[]:data.removedIds){
      const u=data.units[id]
      expectedLosses.set(u.formation,(expectedLosses.get(u.formation)||0)+u.steps)
    }
    const applied=hits.length-o.due.length
    if(applied)expectedLosses.set('第七兵团',applied)
    check(Object.keys(s.formationLosses).length===expectedLosses.size&&[...expectedLosses].every(([k,n])=>s.formationLosses[k]===n),'开局损失账不符')
    check(s.vp.KMT===0&&s.vp.PLA===(fresh?0:7)&&s.ledger.every((e:any)=>e.side==='PLA'&&Number.isInteger(e.delta))&&s.ledger.reduce((n:number,e:any)=>n+e.delta,0)===s.vp.PLA,'开局计分不符')
    for(const u of us){
      if(!eligible(u,u.parentCode)||!corps.includes(u.parentCode)){
        check(u.steps===(!fresh&&data.removedIds.includes(u.id)?0:data.units[u.id].steps),'开局兵力不符')
      }
      if(pool(u))check(!!u.hex!==s.queue.bengbu.includes(u.id),'初设与待援名单冲突')
      else check(!!u.hex===(deployed.has(u.id)&&(u.side==='KMT'||pla)),u.name+' 部署名单不完整')
      if(u.hex){
        check(zone(s,u,u.hex,twelfth),u.name+' 超出部署区域')
        check(capacity(s,u.hex,[u]),u.hex+' 堆叠超限或敌我同格')
      }
    }
    for(const code of corps){
      const loss=us.filter((u:any)=>eligible(u,code)).reduce((n:number,u:any)=>n+u.maxSteps-u.steps,0)
      check(loss===Number(hits.includes(code)&&!o.due.includes(code)),'初损分配记录不符')
    }
    for(const f of ['第六兵团','第八兵团']){
      check(us.filter((u:any)=>u.hex&&u.formation===f&&pool(u)).reduce((n:number,u:any)=>n+u.steps,0)===4,f+' 初设须为四点')
    }
    const expected=us.filter((u:any)=>pool(u)&&!u.hex||u.parentCode==='ZJ'&&data.queue.bengbu.includes(u.id)).map((u:any)=>u.id)
    check(expected.length===s.queue.bengbu.length&&expected.every((k:string)=>s.queue.bengbu.includes(k))&&s.queue.reinforcement296.length===1&&s.queue.reinforcement296[0]===data.ids.div296,'开局增援名单无效')
    const forts=Object.keys(s.forts)
    check(forts.length===9&&forts.every(h=>map[h]&&fortZone(h)&&[1,2].includes(s.forts[h])&&at(s,h).some((v:any)=>v.side==='KMT')),'每个工事必须有蒋军驻守')
    for(const name of ['徐州','碾庄集']){
      const group=forts.filter(h=>fortZone(h)===name)
      check(group.length===(name==='徐州'?5:4)&&group.filter(h=>s.forts[h]===2).length===1,name+' 工事数量或等级无效')
    }
    const engineers=us.filter((u:any)=>u.hex&&u.side==='KMT'&&u.parentCode==='GB'&&dist(u.hex,'2310')>1)
    check(engineers.length<=2&&(!engineers.length||engineers.length===1||['第七兵团','十三兵团'].every(f=>engineers.some((u:any)=>at(s,u.hex).some((v:any)=>v.formation===f)))),'两枚转移工兵须分别跟随第七、十三兵团')
    check(Object.keys(s.control).length<=(pla?15:0)&&Object.keys(s.control).every(h=>s.control[h]==='PLA'&&towns.includes(h)),'占领标记无效')
  }

  function legalTowns(s:any){
    // lobster-trace: hh.opening.markers
    const enemy=zoc(s,'KMT')
    return towns.filter(h=>!at(s,h).some((v:any)=>v.side==='KMT')&&(!enemy.has(h)||at(s,h).some((v:any)=>v.side==='PLA')))
  }

  function deployPla(s:any){
    // lobster-trace: hh.opening.preset
    const twelfth=members(s)
    for(const p of data.initialDeployments){
      const u=s.units[p.counterId]
      if(u.side!=='PLA')continue
      const fits=(h:string)=>zone(s,u,h,twelfth)&&capacity(s,h,[u])
      u.hex=fits(p.hex)?p.hex:Object.keys(map).find(fits)
      check(u.hex,'找不到合法的解放军部署格，请调整蒋军位置')
    }
    const allowed=legalTowns(s)
    const chosen=[...new Set([...Object.keys(data.control),...allowed])].filter(h=>allowed.includes(h)).slice(0,15)
    s.control=Object.fromEntries(chosen.map(h=>[h,'PLA']))
    s.opening.stage='PLA'
    add(s,'交给解放军调整部署和占领标记')
  }

  function confirmKmt(s:any){
    // lobster-trace: hh.opening.damage
    // lobster-trace: hh.opening.score
    const o=s.opening
    for(const k of data.removedIds){
      const u=s.units[k]
      while(u.steps>0)damage(s,u)
    }
    o.dice=corps.map(()=>roll(s))
    o.due=corps.filter((_,i)=>o.dice[i]>=4)
    add(s,'第七兵团初损 · '+corps.map((n,i)=>n+' 军骰 '+o.dice[i]).join('、'))
    if(o.due.length)o.stage='damage'
    else deployPla(s)
  }

  function confirmPla(s:any){
    // lobster-trace: hh.opening.attrition
    // lobster-trace: hh.opening.markers
    const allowed=legalTowns(s)
    check(Object.keys(s.control).length===15&&Object.keys(s.control).every(h=>allowed.includes(h)),'请在合法重镇放满 15 枚占领标记')
    const front=new Set(list(s).filter((u:any)=>u.side==='KMT'&&u.hex).flatMap((u:any)=>Object.values(map[u.hex].n)))
    const us=list(s).filter((u:any)=>u.side==='PLA'&&u.hex)
    us.sort((a:any,b:any)=>Number(front.has(b.hex))-Number(front.has(a.hex))||a.id.localeCompare(b.id))
    let losses=0,count=0
    for(const u of us){
      const die=roll(s)
      count++
      add(s,'解放军初损 · '+(front.has(u.hex)?'邻敌 ':'')+u.name+' '+u.hex+' 骰 '+die)
      if(die===1){damage(s,u);if(++losses===4)break}
    }
    add(s,'初设完成 · 解放军判定 '+count+' 枚，损 '+losses+' 点 · 第七兵团损 '+s.opening.dice.filter((n:number)=>n>=4).length+' 点')
    delete s.opening
  }

  function apply(state:any,c:any){
    // lobster-trace: hh.opening.deploy
    // lobster-trace: hh.opening.damage
    // lobster-trace: hh.opening.roster
    // lobster-trace: hh.opening.markers
    const s=structuredClone(state),o=s.opening,u=s.units[c.id],h=c.to
    s.rev++
    if(o.stage==='damage'){
      check(c.type==='assign'&&eligible(u,o.due[0]),'请为当前军选择受损部队，148 师除外')
      damage(s,u);o.due.shift()
      if(!o.due.length)deployPla(s)
    }else if(c.type==='seal'){
      validate(s)
      if(o.stage==='KMT')confirmKmt(s)
      else confirmPla(s)
    }else if(c.type==='assembly'||c.type==='order'){
      check(o.stage==='KMT','开局选项已锁定')
      const key=c.type==='assembly'?'assembly':'airdroppedOrder'
      s.options[key]=!s.options[key]
      add(s,(key==='assembly'?'组建完毕':'空投手谕')+(s.options[key]?'开启':'关闭'))
    }else if(c.type==='fort'){
      check(o.stage==='KMT'&&map[h]&&s.forts[c.from]&&fortZone(h)===fortZone(c.from),'只能在同区调整工事')
      const level=s.forts[c.from]
      if(s.forts[h])s.forts[c.from]=s.forts[h]
      else delete s.forts[c.from]
      s.forts[h]=level
    }else if(c.type==='mark'){
      check(o.stage==='PLA'&&towns.includes(h),'不在补给源十格内的重镇')
      if(s.control[h])delete s.control[h]
      else{
        check(legalTowns(s).includes(h)&&Object.keys(s.control).length<15,'请先移除一枚标记或选择合法重镇')
        s.control[h]='PLA'
      }
    }else{
      check(u?.hex&&u.side===o.stage,'请选择当前部署方的在场单位')
      if(c.type==='place'){
        check(zone(s,u,h),'超出部署范围')
        u.hex=h
        add(s,u.name+' 调整至 '+h)
      }else if(c.type==='face'){
        check(u.type==='militia','只能翻转民兵')
        u.mode=u.small?'M':'G';u.small=u.mode==='G';u.move=u.mp=u.small?0:3;u.defense=u.small?1:0
      }else if(c.type==='swap'){
        const v=s.units[c.with]
        check(pool(u)&&s.queue.bengbu.includes(c.with)&&v.formation===u.formation&&v.steps===u.steps,'请选择同兵团等兵力待援单位')
        s.queue.bengbu[s.queue.bengbu.indexOf(c.with)]=u.id
        v.hex=u.hex;u.hex=null
        add(s,v.name+' 换入 '+v.hex+'，'+u.name+' 转入待援')
      }else throw Error('请先完成部署和初损')
    }
    if(s.opening)validate(s)
    return s
  }

  function checkAssembly(s:any,u:any,h:string){
    // lobster-trace: hh.opening.assembly
    if(!h||!map[h]||!s.options?.assembly||!s.queue.bengbu.length||dist('2424',h)<=2)return
    if(!['第六兵团','第八兵团'].includes(u.formation)&&!data.queue.bengbu.includes(u.id))return
    const removed=s.queue.bengbu.splice(0)
    s.assemblyRemoved=removed
    add(s,u.name+' 进入 '+h+'，距蚌埠超过两格 · 组建完毕，移除剩余 '+removed.length+' 枚待援')
  }
  function sites(s:any,u:any){
    // lobster-trace: hh.opening.deploy
    if(s.forts[u.hex]&&at(s,u.hex).length===1)return []
    const twelfth=members(s)
    return Object.keys(map).filter(h=>h!==u.hex&&zone(s,u,h,twelfth)&&capacity(s,h,[u]))
  }
  return {opening,apply,validate,zone,sites,pool,legalTowns,eligible,checkAssembly}
}
