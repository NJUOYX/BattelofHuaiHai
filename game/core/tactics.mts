// Plain TypeScript module, also embedded without imports in the offline build.
export function createGame(data,script=[],hooks={}){
  // lobster-trace: hh.turn.order
  const map=data.map, phases=['准备','后勤','增援','解放军第一行动','蒋军第一行动','解放军第二行动','蒋军第二行动','结束','解放军第三行动','蒋军第三行动']
  const army={PLA:'解放军',KMT:'蒋军'}
  const enemy=f=>f==='PLA'?'KMT':'PLA'
  const side=s=>[3,5,8].includes(s.phase)?'PLA':[4,6,9].includes(s.phase)?'KMT':null
  const list=s=>Object.values(s.units)
  const at=(s,h)=>list(s).filter(u=>u.hex===h && h)
  const dir=(a,b)=>Object.keys(map[a].n).find(k=>map[a].n[k]===b)
  const adjacent=h=>Object.values(map[h].n)
  const dist=(a,b)=>{const x=map[a].q-map[b].q,y=map[a].r-map[b].r;return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))}
  const check=(ok,msg='操作不合法')=>{if(!ok)throw Error(msg)}
  const stat=(u,k)=>u.status>=2?(k==='attack'?0:1):Math.floor(u[k]/(u.status?2:1))
  const add=hooks.add??((s,text)=>{s.log.push('第 '+s.turn+' 回合 · '+phases[s.phase]+' ｜ '+text);if(s.log.length>160)s.log.shift()})
  const armor=u=>['armor','mech_infantry','armored_car'].includes(u.type)
  const road=(a,d)=>map[a].road.includes(d)||map[a].rail.includes(d)
  const group=(s,ids)=>{check(Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.every(k=>Object.hasOwn(s.units,k)&&s.units[k].hex),'单位无效或重复');return ids.map(k=>s.units[k])}

  function start(seed=Date.now()){
    // lobster-trace: hh.turn.order
    // lobster-trace: hh.save.resume
    return {schema:1,rules:'M2.1',turn:1,phase:0,rev:0,units:structuredClone(data.units),seed:seed>>>0,cursor:0,
      air:0,replacements:0,rail:2,combat:false,moving:null,formations:[],log:[],pending:null,battle:null,
      control:{},forts:{},last:null,undo:null,block:null,broken:[]}
  }
  function roll(s){
    // lobster-trace: hh.save.resume
    s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0
    return script[s.cursor++]??(1+Math.floor(s.seed*6/4294967296))
  }
  function next(s){
    // lobster-trace: hh.turn.order
    // lobster-trace: hh.turn.sequence
    if(s.phase===0){
      const a=roll(s),b=roll(s)
      s.air=a+b
      add(s,'11 月空军点重置 · '+a+' + '+b+' = '+s.air)
    }
    if(s.phase===7){
      for(const u of list(s))u.spent=false
      for(const h of Object.keys(s.forts))if(!at(s,h).some(u=>u.side==='KMT'))delete s.forts[h]
      s.turn++
    }
    s.phase=(s.phase+1)%8
    s.rail=2;s.combat=false;s.formations=[];s.moving=null;s.block=null
    for(const u of list(s)){u.done=false;u.mp=stat(u,'move');u.walked=0}
    add(s,'进入'+phases[s.phase]+'阶段')
  }
  function eligible(s,u,mode){
    // lobster-trace: hh.turn.formation
    // lobster-trace: hh.turn.independent
    // lobster-trace: hh.turn.kmt
    // lobster-trace: hh.turn.sequence
    check(u?.hex && u.side===side(s),'非当前行动方')
    check(!u.done,'本阶段已行动')
    if(mode==='move'){
      check(s.phase!==4 && !s.combat,'战斗阶段不能移动')
    }else{
      if(hooks.stackCheck)check(capacity(s,u.hex,[u]),'超堆叠单位不能进攻')
      check(s.phase!==6,'蒋军第二行动只能移动')
      check(!s.formations.includes(u.independent?u.id:u.formation),'该编制已选择移动')
      check(stat(u,'attack')>0 && !s.forts[u.hex],'攻击力为零或处于工事内')
    }
  }
  function zoc(s,faction){
    // lobster-trace: hh.move.zoc
    const set=new Set(),weight={}
    for(const u of list(s))if(u.hex && !u.small && u.side===faction)weight[u.hex]=(weight[u.hex]??0)+u.steps
    for(const [h,total] of Object.entries(weight))if(total>=4 && !s.forts[h]){
      for(const [d,t] of Object.entries(map[h].n))
        if(!map[t].water && !s.forts[t] && (!map[h].river.includes(d)||road(h,d)))set.add(t)
    }
    return set
  }
  function capacity(s,h,us){
    // lobster-trace: hh.move.stack
    const stack=[...at(s,h).filter(u=>!us.includes(u)),...us]
    const multiplier=s.forts[h] && us[0].side==='KMT'?3:1
    return stack.every(u=>u.side===us[0].side) && stack.filter(u=>u.small).length<=3*multiplier &&
      stack.reduce((sum,u)=>sum+(u.small?0:u.steps),0)<=6*multiplier
  }
  function occupy(s,u){
    // lobster-trace: hh.move.town
    if(!u?.hex||!map[u.hex])return
    hooks.onEnter?.(s,u,u.hex)
    if(map[u.hex]?.town && (s.control[u.hex]??'KMT')!==u.side){
      const prev=s.control[u.hex]??'KMT'
      s.control[u.hex]=u.side
      add(s,army[u.side]+'占领'+map[u.hex].name+' '+u.hex)
      hooks.onOccupy?.(s,u,u.hex,prev)
    }
  }
  function step(s,u,from,to,z,rail,occ,engHexes){
    // lobster-trace: hh.move.chain
    // lobster-trace: hh.move.bridge
    // lobster-trace: hh.move.water
    // lobster-trace: hh.move.rail
    // lobster-trace: hh.move.engineer
    // lobster-trace: hh.move.river
    const d=dir(from,to), h=map[to]
    if(!d||h.water||z.has(from)&&z.has(to))return null
    if(occ){
      const o=occ[to]
      if(o){
        if(o.mixed||o.side!==u.side)return null
        const mult=s.forts[to]&&u.side==='KMT'?3:1
        const selfAtTo=u.hex===to
        const small=o.small+(u.small&&!selfAtTo?1:0)
        const normal=o.normal+(!u.small&&!selfAtTo?u.steps:0)
        if(small>3*mult||normal>6*mult)return null
      }
    }else if(!capacity(s,to,[u]))return null
    if(rail){
      if(u.side!=='KMT'||u.walked||armor(u)||u.type==='cavalry'||s.rail<u.steps||
          !map[from].rail.includes(d)||z.has(to)||z.has(from)||[from,to].some(k=>map[k].town&&s.control[k]==='PLA'))return null
      return {cost:0,dice:0}
    }
    const extra=s.block===to&&u.side==='PLA'?1:0
    if(road(from,d)&&!hooks.roadBlocked?.(s,from,to))return {cost:1+extra,dice:0}
    if(h.terrain==='mountain'&&armor(u))return null
    const base=(h.terrain==='mountain'?2:1)+(h.town?1:0)+extra
    if(!map[from].river.includes(d))return {cost:base,dice:0}
    const engineer=engHexes?(engHexes.has(from)||engHexes.has(to)):list(s).some(v=>v.side===u.side && v.type==='engineer' && [from,to].includes(v.hex))
    if(u.type==='engineer'||u.side==='PLA'&&engineer)return {cost:base+1,dice:0}
    const heavy=armor(u)||u.type.startsWith('artillery')||u.type==='cavalry'
    if(u.side==='PLA'&&!heavy)return {cost:base+2,dice:0}
    return {cost:extra,dice:heavy?2:1,retry:engineer}
  }
  const limit=(u,s)=>s?.options?.fullRules?Infinity:(u.side==='KMT'&&!armor(u)&&u.type!=='cavalry'?u.quality:Infinity)

  function routes(s,id,rail=false,slow=false){
    // lobster-trace: hh.move.quality
    // lobster-trace: hh.move.stop
    // lobster-trace: hh.move.chain
    // lobster-trace: hh.move.water
    // lobster-trace: hh.move.rail
    // lobster-trace: hh.fullrules.march
    const u=s.units[id],result={}
    try{eligible(s,u,'move')}catch{return result}
    if(s.pending)return result
    const forceSlow=!!(s.options?.fullRules&&u.isolated)
    const maxMp=(slow||forceSlow)?Math.min(u.mp,2):u.mp
    const occ={},engHexes=new Set()
    for(const v of list(s)){
      if(!v.hex)continue
      if(v.side===u.side&&v.type==='engineer')engHexes.add(v.hex)
      const o=occ[v.hex]
      if(!o)occ[v.hex]={side:v.side,normal:v.small?0:v.steps,small:v.small?1:0,mixed:false}
      else{
        if(o.side!==v.side)o.mixed=true
        if(v.small)o.small++
        else o.normal+=v.steps
      }
    }
    const z=zoc(s,enemy(u.side)),queue=[{h:u.hex,path:[],cost:0}],best=new Map()
    let head=0
    // Keep both spent points and number of cells. They are different constraints.
    while(head<queue.length){
      const item=queue[head++]
      if(!rail && item.path.length+u.walked>=limit(u,s))continue
      for(const h of adjacent(item.h)){
        if(h===u.hex||item.path.includes(h))continue
        const e=step(s,u,item.h,h,z,rail,occ,engHexes)
        if(!e)continue
        const cost=item.cost+e.cost,path=[...item.path,h]
        if(cost>maxMp || (!rail && item.cost>=maxMp))continue
        const record={h,path,cost,dice:e.dice,stop:z.has(h)}
        const old=result[h]
        if(!old || (old.dice&&!e.dice) || old.dice===e.dice && old.cost>cost)result[h]=record
        if(e.dice||z.has(h))continue
        const key=rail?h:h+':'+path.length
        if((best.get(key)??Infinity)<=cost)continue
        best.set(key,cost)
        queue.push(record)
      }
    }
    return result
  }
  function finishCross(s,u,to,cost,retry,dice){
    // lobster-trace: hh.move.river
    // lobster-trace: hh.move.engineer
    const values=Array.from({length:dice},()=>roll(s)), total=values.reduce((a,b)=>a+b,cost)
    add(s,u.name+' 渡河骰 '+values.join('+')+'，需 '+total+' 点')
    if(total>u.mp){
      if(retry){s.pending={kind:'reroll',side:u.side,options:['retry','stop'],id:u.id,to,cost,dice};return}
      u.mp=0;u.done=true;add(s,'渡河失败，留在 '+u.hex)
    }else{
      u.hex=to;u.mp-=total;u.walked++
      u.done=u.mp===0||u.walked>=limit(u,s)||zoc(s,enemy(u.side)).has(to)
      add(s,'渡河成功，进入 '+to)
    }
    if(u.hex)occupy(s,u)
  }
  function march(s,c){
    // lobster-trace: hh.turn.formation
    // lobster-trace: hh.move.stop
    // lobster-trace: hh.move.quality
    // lobster-trace: hh.move.bridge
    // lobster-trace: hh.move.rail
    // lobster-trace: hh.move.town
    // lobster-trace: hh.fullrules.march
    const u=s.units[c.id],rail=c.type==='rail'
    const isSlow=!!(c.slow||(s.options?.fullRules&&u.isolated))
    eligible(s,u,'move')
    check(Array.isArray(c.path)&&c.path.length&&new Set(c.path).size===c.path.length,'路线无效')
    if(isSlow)u.mp=Math.min(u.mp,2)
    const z=zoc(s,enemy(u.side)),origin=u.hex
    if(hooks.stackCheck&&s.forts[origin]&&adjacent(origin).some(h=>at(s,h).some(v=>v.side==='PLA'&&!v.small))){
      delete s.forts[origin];add(s,origin+' 临敌移动，移除工事')
    }
    if(s.moving && s.moving!==u.id)s.units[s.moving].done=true
    s.moving=u.id
    const key=u.independent?u.id:u.formation
    if(!s.formations.includes(key))s.formations.push(key)
    for(const [i,h] of c.path.entries()){
      const fromHex=u.hex, d=dir(fromHex,h)
      const e=step(s,u,fromHex,h,z,rail)
      check(e && !u.done && (rail || u.mp>0&&u.walked<limit(u,s)&&e.cost<=u.mp),'路线、堆叠或行动额度不合法')
      if(e.dice){
        check(i===c.path.length-1,'渡河判定须单独确认')
        finishCross(s,u,h,e.cost,e.retry,e.dice)
        if(!rail&&!isSlow)hooks.addFatigue?.(s,u,1,'move')
        return
      }
      if(s.options?.marchingChaos && u.side==='KMT' && d && road(fromHex,d)){
        const occ=at(s,h).filter(v=>v.side==='KMT'&&v.id!==u.id)
        const normalAfter=occ.reduce((n,v)=>n+(v.small?0:v.steps),0)+(u.small?0:u.steps)
        const smallAfter=occ.filter(v=>v.small).length+(u.small?1:0)
        if(occ.length&&(normalAfter>6||smallAfter>3)){
          hooks.addFatigue?.(s,u,1,'move')
          for(const v of occ)hooks.addFatigue?.(s,v,1,'move')
        }
      }
      u.hex=h
      hooks.onEnter?.(s,u,h)
      if(!rail){
        if(!isSlow && s.options?.fullRules && map[h].terrain==='mountain' && d && !road(fromHex,d)){
          const mr=roll(s)
          if(mr>=4){add(s,u.name+' 非沿路入山地骰 '+mr+'，疲劳 +1');hooks.addFatigue?.(s,u,1,'mountain');if(!u.hex)break}
        }
        u.mp-=e.cost;u.walked++
        u.done=z.has(h)||u.mp===0||u.walked>=limit(u,s)
      }
    }
    if(rail){s.rail-=u.steps;u.done=true;u.mp=0}
    else if(!isSlow)hooks.addFatigue?.(s,u,1,'move')
    add(s,u.name+(rail?' 铁运 ':isSlow?' 缓速 ':' 移动 ')+[origin,...c.path].join(' → ')+'，余力 '+u.mp)
    if(u.hex)occupy(s,u)
  }

  function column(a,d,shift=0,fort=0,breakout=false){
    // lobster-trace: hh.battle.floor
    // lobster-trace: hh.battle.minimum
    // lobster-trace: hh.battle.zero
    // lobster-trace: hh.battle.shift
    check(breakout || (a>0&&2*a>=d),'初始战力比低于 1:2')
    const raw=d===0?6:Math.floor(a/d)
    return ['1/2','1/1','2/1','3/1','4/1','5/1','6/1+'][Math.min(fort===2?1:fort===1?2:6,Math.max(0,Math.min(6,raw)+shift))]
  }
  function cell(faction,col,roll){
    // lobster-trace: hh.battle.faction
    return data[faction][roll-1].cells[col]
  }
  function prisoners(loss,die){
    // lobster-trace: hh.battle.prisoner
    return data.prisoner[die-1].cells[loss>=5?'损5-6':'损'+loss].prisoners
  }
  function supporters(s,ids,to){
    // lobster-trace: hh.battle.support
    const us=group(s,ids)
    return list(s).filter(u=>u.hex && u.side===us[0].side && u.support && !u.spent && !u.isolated && u.status<2 &&
      (u.type==='hq'?dist(u.hex,to)<=u.range && us.some(v=>v.formation===u.formation):
        u.hex===to || u.type==='artillery_heavy'&&dist(u.hex,to)===1))
  }
  function odds(s,ids,to,off={},def={}){
    // lobster-trace: hh.battle.cross
    // lobster-trace: hh.battle.shift
    // lobster-trace: hh.battle.support
    // lobster-trace: hh.battle.armor
    const attackers=group(s,ids), defenders=at(s,to),h=map[to]
    check(attackers.length&&defenders.length&&defenders[0].side===enemy(side(s)),'请选择相邻敌方堆叠')
    const fort=defenders.some(u=>!u.small)?s.forts[to]||0:0
    const eligibleArmor=[],advance=[],directions=new Set(),power={},reasons=[]
    let a=0,d=0
    for(const u of attackers){
      eligible(s,u,'attack')
      const facing=dir(to,u.hex)
      check(facing,'进攻单位不相邻')
      directions.add(['N','NE','SE','S','SW','NW'].indexOf(facing))
      const river=h.river.includes(facing)
      let value=stat(u,'attack')
      if(u.side==='PLA'&&armor(u)&&!attackers.some(v=>v.type==='infantry'))value=Math.max(0,value-1)
      if(river){value=Math.floor(value/2);reasons.push(u.name+' 跨河减半')}
      else{
        advance.push(u.id)
        if(armor(u)&&!u.isolated&&!fort&&!h.town&&h.terrain==='plain')eligibleArmor.push(u.id)
      }
      power[u.id]=value;a+=value
    }
    const town=h.town?(def.town??defenders[0].id):null
    if(town)check(defenders.some(u=>u.id===town),'重镇守军无效')
    for(const u of defenders){
      let value=stat(u,'defense')
      if(u.side==='PLA'&&armor(u)&&!defenders.some(v=>v.type==='infantry'))value=Math.max(0,value-1)
      if(u.id===town){value*=2;reasons.push(u.name+' 重镇加倍')}
      power[u.id]=value;d+=value
    }
    if(h.village){d++;reasons.push('村县防御 +1')}
    const air=off.air||def.air
    if(air){
      check(s.air>=2&&!(off.air&&def.air)&&(off.air?side(s)==='KMT':side(s)==='PLA'),'空军点不足或阵营不符')
      if(off.air)a+=2;else d+=2
      reasons.push('空援 +2')
    }
    let shift=h.terrain==='mountain'?-1:0
    if(shift)reasons.push('山地 −1 列')
    if([...directions].some(i=>directions.has((i+2)%6)&&directions.has((i+4)%6))){shift+=2;reasons.push('三面 +2 列')}
    else if([...directions].some(i=>directions.has((i+3)%6))){shift++;reasons.push('对角 +1 列')}
    if(fort)reasons.push(fort+' 级工事限列')
    const tanks=off.armor??[]
    check(Array.isArray(tanks)&&new Set(tanks).size===tanks.length&&tanks.every(k=>eligibleArmor.includes(k)),'不能装甲突击')
    const sb=hooks.siegeBonus?.(s,side(s),to)??0
    let modifier=tanks.length+sb
    if(sb)reasons.push('迫近作业 +'+sb)
    const supports=[]
    for(const [opts,team,sign] of [[off,ids,1],[def,defenders.map(u=>u.id),-1]]){
      const allowed=supporters(s,team,to)
      for(const u of group(s,opts.support??[])){
        check(allowed.includes(u),'支援不合法或已使用')
        supports.push(u.id);modifier+=sign*u.support
      }
    }
    const breakout=!!hooks.breakout?.(s,attackers)
    if(attackers.some(u=>u.isolated)&&!breakout)check(a>=3*d,'孤立部队只能以 3:1 或更高战力比进攻')
    return {attack:a,defense:d,column:column(a,d,shift,fort,breakout),modifier,advance,eligibleArmor,tanks,
      reasons,supports,air:!!air,fort,town,power,defenders:defenders.map(u=>u.id)}
  }
  function damage(s,u){
    // lobster-trace: hh.turn.command
    // lobster-trace: hh.battle.loss
    if(hooks.damage)return hooks.damage(s,u)
    u.steps--
    add(s,u.name+(u.steps?' 损 1，剩 '+u.steps:' 被移除'))
    if(!u.steps){
      u.hex=null
      if(u.type==='hq'){
        s.broken.push(u.formation)
        for(const v of list(s))if(v.formation===u.formation)v.status=2
        add(s,u.formation+' 指挥部被歼，下属永久失能')
      }
    }
  }
  function suffer(s,u,e){
    // lobster-trace: hh.battle.loss
    if(hooks.delay?.(s,u,e))return
    if(e.disorganize)u.status=2
    else if(e.fatigue){
      if(s.options?.fullRules&&hooks.addFatigue){hooks.addFatigue(s,u,1,'combat');return}
      if(u.status===2)damage(s,u)
      else u.status++
    }
    if((e.disorganize||e.fatigue)&&u.hex)add(s,u.name+(u.status===2?' 失能':' 疲惫'))
  }
  function retreat(s,b,us){
    // lobster-trace: hh.battle.retreat
    const z=zoc(s,b.side)
    return adjacent(b.to).filter(h=>!map[h].water&&!z.has(h)&&capacity(s,h,us)&&
      (!map[b.to].river.includes(dir(b.to,h))||road(b.to,dir(b.to,h))) &&
      !(map[h].terrain==='mountain'&&us.some(armor)) && b.origins.every(a=>dist(a,h)>1))
  }
  function advance(s,u,h){
    // lobster-trace: hh.battle.advance
    u.hex=h;occupy(s,u);add(s,u.name+' 挺进 '+h)
  }
  function settle(s){
    // lobster-trace: hh.battle.loss
    // lobster-trace: hh.battle.retreat
    // lobster-trace: hh.battle.advance
    // lobster-trace: hh.battle.armor
    // lobster-trace: hh.battle.prisoner
    // lobster-trace: hh.save.pending
    const b=s.battle
    const alive=ids=>ids.map(k=>s.units[k]).filter(u=>u.hex)
    while(b.queue.length){
      const job=b.queue[0], us=alive(job.ids)
      if(!us.length){b.queue.shift();continue}
      if(job.remaining){
        if(job.leadId&&s.units[job.leadId]?.hex){
          damage(s,s.units[job.leadId]);job.remaining--;continue
        }
        const rank=u=>u.steps*100+b.power[u.id]
        const max=Math.max(...us.map(rank)), choices=us.filter(u=>rank(u)===max)
        if(choices.length>1){
          s.pending={kind:'loss',side:us[0].side,options:choices.map(u=>u.id)}
          return
        }
        damage(s,choices[0]);job.remaining--;continue
      }
      for(const u of us)suffer(s,u,job.effect)
      b.queue.shift()
    }
    if(!b.retired){
      b.retired=true
      const us=alive(b.defenders).filter(u=>u.id!==b.town)
      if(b.retreat && us.length && !b.fort){
        const options=retreat(s,b,us)
        if(options.length){
          s.pending={kind:'retreat',side:enemy(b.side),options,ids:us.map(u=>u.id)}
          return
        }
        for(const u of us)suffer(s,u,{disorganize:true})
        add(s,'无合法撤退格，撤退单位失能')
      }
    }
    if(!b.after){
      b.after=true
      for(const u of alive(b.attackers))if(u.isolated)u.status=2
      const lost=b.before-b.defenders.reduce((n,id)=>n+s.units[id].steps,0)
      if(b.side==='PLA'&&lost>=3){
        const die=roll(s),n=prisoners(lost,die)
        s.replacements=Math.min(19,s.replacements+n)
        add(s,'俘虏判定 · 损 '+lost+'，骰 '+die+'，补员 +'+n)
      }
      b.empty=!at(s,b.to).length
      if(b.empty){
        delete s.forts[b.to]
        for(const u of alive(b.tanks))if(capacity(s,b.to,[u]))advance(s,u,b.to)
      }
      for(const u of alive(b.tanks))if(u.side==='PLA'){
        if(u.flipped)damage(s,u)
        else u.flipped=true
      }
    }
    if(b.empty){
      const options=alive(b.advance).filter(u=>u.hex!==b.to&&capacity(s,b.to,[u])).map(u=>u.id)
      if(options.length){
        s.pending={kind:'advance',side:b.side,options:[...options,'skip']}
        return
      }
    }
    s.battle=null
  }
  function resolve(s,def){
    // lobster-trace: hh.battle.faction
    // lobster-trace: hh.battle.support
    // lobster-trace: hh.save.resume
    const {ids,to,off}=s.pending
    const p=odds(s,ids,to,off,def),f=side(s)
    if(hooks.evade?.(s,s.pending))return
    s.pending=null
    if(p.air)s.air-=2
    for(const id of p.supports)s.units[id].spent=true
    for(const id of ids)s.units[id].done=true
    const coordMod=hooks.coordination?.(s,ids.map(k=>s.units[k]))??0
    const raw=roll(s)
    const tac=hooks.tacticalOptions?.(s,{...p,attackers:ids},off,raw)??{die:raw,mod:0,minAtkLoss:0,minDefLoss:0,isolatedDefenders:null,leadId:null,clearShifts:false}
    const die=Math.max(1,Math.min(7,tac.die+(tac.clearShifts?0:p.modifier)+coordMod+tac.mod)),r=cell(f,p.column,die)
    const defList=tac.isolatedDefenders??p.defenders
    hooks.onBattleRoll?.(s,f,raw,!!p.fort)
    s.last={...p,raw,roll:die,result:r.raw,to,side:f}
    const participants=hooks.participants?.(s,ids,defList)??''
    add(s,army[f]+'攻 '+to+' · '+p.attack+' 对 '+p.defense+' · '+p.column+' · 骰 '+raw+' → '+die+' · '+r.raw+' '+p.reasons.join('，')+participants)
    s.battle={...p,defenders:defList,to,side:f,attackers:ids,origins:ids.map(k=>s.units[k].hex),retreat:r.defender.retreat,
      before:defList.reduce((n,id)=>n+s.units[id].steps,0),queue:[
        {ids,leadId:tac.leadId,remaining:Math.max(r.attacker.loss,tac.minAtkLoss),effect:r.attacker},
        {ids:defList,remaining:Math.max(r.defender.loss,tac.minDefLoss),effect:r.defender}]}
    if(s.options?.fullRules&&hooks.addFatigue)for(const id of ids)if(s.units[id].hex)hooks.addFatigue(s,s.units[id],1,'combat')
    settle(s)
  }
  function choose(s,value){
    // lobster-trace: hh.save.pending
    // lobster-trace: hh.battle.advance
    // lobster-trace: hh.battle.retreat
    // lobster-trace: hh.move.engineer
    const p=s.pending
    check(p?.options?.includes(value),'无效选择')
    s.pending=null
    if(p.kind==='evade'&&hooks.evade){
      const m=s.units[p.id]
      m.hex=value;occupy(s,m);add(s,m.name+' 提前转移至 '+value);return
    }
    if(p.kind==='reroll'){
      const u=s.units[p.id]
      if(value==='retry')finishCross(s,u,p.to,p.cost,false,p.dice)
      else {u.mp=0;u.done=true;occupy(s,u);add(s,'放弃重掷，停在 '+u.hex)}
      return
    }
    if(p.kind==='loss'){damage(s,s.units[value]);s.battle.queue[0].remaining--}
    if(p.kind==='retreat'){
      for(const id of p.ids){s.units[id].hex=value;occupy(s,s.units[id])}
      add(s,'守军撤至 '+value)
    }
    if(p.kind==='advance'){
      if(value==='skip'){s.battle=null;return}
      advance(s,s.units[value],s.battle.to)
    }
    settle(s)
  }

  function apply(state,c){
    // lobster-trace: hh.save.pending
    // lobster-trace: hh.save.undo
    // lobster-trace: hh.turn.sequence
    // lobster-trace: hh.turn.command
    check(c.version===state.rev,'STALE · 局面已更新')
    if(state.pending)check(c.type==='choose'||state.pending.kind==='defend'&&['defend','cancel'].includes(c.type),'PENDING · 请先完成裁决')
    if(c.type==='undo'){
      check(state.undo,'已掷骰或交接，不能撤回')
      return {...structuredClone(state.undo),rev:state.rev+1}
    }
    const s=structuredClone(state)
    s.rev++;s.undo=null
    switch(c.type){
      case 'next':next(s);break
      case 'move':case 'rail':march(s,c);break
      case 'rest':{
        const u=s.units[c.id]
        if(s.options?.fullRules&&hooks.restFull){
          check(u?.hex && !u.isolated && u.side===side(s)&& !u.done && !u.walked && !s.broken.includes(u.formation),'不能休整')
          hooks.restFull(s,u);break
        }
        check(u?.hex && !u.isolated && u.side===side(s)&& !u.done && !u.walked && u.status>0&&!s.broken.includes(u.formation)&&!zoc(s,enemy(u.side)).has(u.hex),'不能休整')
        u.status--;u.done=true;add(s,u.name+' 休整一级');break
      }
      case 'combat':
        check([3,5,8,9].includes(s.phase)&&!s.combat)
        s.combat=true;add(s,'进入战斗，不能再移动');break
      case 'attack':{
        const {ids,to,armor=[],support=[],air=false,nightRaid=false,nightTarget=null,melee=false,echelon=false,leadId=null}=c
        const off=structuredClone({armor,support,air,nightRaid,nightTarget,melee,echelon,leadId})
        odds(s,ids,to,off)
        s.combat=true
        s.pending={kind:'defend',ids:[...ids],to,off,side:enemy(side(s))}
        add(s,ids.map(k=>s.units[k].name).join('、')+' 宣告进攻 '+to)
        break
      }
      case 'cancel':
        check(s.pending?.kind==='defend')
        s.pending=null;add(s,'双方取消本次交战，仍处战斗阶段');break
      case 'defend':
        check(s.pending?.kind==='defend')
        resolve(s,c);break
      case 'choose':choose(s,c.value);break
      default:throw Error('未知命令')
    }
    if(!state.pending && s.cursor===state.cursor && ['move','rail','rest'].includes(c.type))
      s.undo=structuredClone({...state,undo:null})
    return s
  }
  function restore(raw){
    // lobster-trace: hh.save.invalid
    // lobster-trace: hh.save.resume
    const s=JSON.parse(raw)
    const valid=(x)=>check(x,'存档版本不兼容或内容损坏')
    valid(s?.schema===1&&s.rules==='M2.1'&&Number.isInteger(s.turn)&&s.turn>0&&Number.isInteger(s.phase)&&phases[s.phase])
    valid([s.rev,s.seed,s.cursor,s.air,s.rail,s.replacements].every(n=>Number.isSafeInteger(n)&&n>=0))
    valid(s.seed<=4294967295&&s.air<=12&&s.rail<=2&&s.replacements<=19)
    valid(Array.isArray(s.log)&&s.log.every(x=>typeof x==='string')&&Array.isArray(s.formations)&&Array.isArray(s.broken))
    valid(s.units && list(s).length===Object.keys(data.units).length)
    for(const [k,base] of Object.entries(data.units)){
      const u=s.units[k]
      valid(u && Object.keys(base).every(key=>['hex','steps','status','mp','done','walked','spent'].includes(key)||base[key]===u[key]))
      valid(Number.isInteger(u.steps)&&u.steps>=0&&u.steps<=base.steps && [0,1,2].includes(u.status))
      valid(u.steps>0 ? typeof u.hex==='string'&&map[u.hex]?.water===false : u.hex===null)
      valid(Number.isInteger(u.mp)&&u.mp>=0&&u.mp<=u.move&&Number.isInteger(u.walked)&&u.walked>=0)
      if(u.hex)valid(capacity(s,u.hex,[u]))
    }
    valid(Object.entries(s.control).every(([k,v])=>map[k]?.town&&['PLA','KMT'].includes(v)))
    valid(Object.entries(s.forts).every(([k,v])=>map[k]&&!map[k].water&&[1,2].includes(v)))
    const p=s.pending
    if(p){
      valid(['defend','reroll','advance','loss','retreat'].includes(p.kind)&&['PLA','KMT'].includes(p.side)&&side(s))
      if(p.kind==='defend')odds(s,p.ids,p.to,p.off)
      else {
        valid(Array.isArray(p.options)&&p.options.length>0)
        valid(p.options.every(k=>p.kind==='retreat'?map[k]?.water===false:p.kind==='reroll'?['retry','stop'].includes(k):
          p.kind==='advance'&&k==='skip'||Object.hasOwn(s.units,k)))
        if(p.kind==='reroll')valid(s.units[p.id]?.hex && map[p.to] && [1,2].includes(p.dice))
        else valid(s.battle && map[s.battle.to] && Array.isArray(s.battle.queue))
      }
    }
    if(s.undo){
      valid(!s.pending&&!s.undo.undo&&s.undo.cursor===s.cursor&&s.undo.phase===s.phase&&s.undo.turn===s.turn)
      restore(JSON.stringify(s.undo))
    }
    return s
  }
  return {occupy,start,apply,phases,side,enemy,army,stat,list,at,dist,zoc,routes,column,cell,prisoners,odds,supporters,roll,restore,eligible}
}
