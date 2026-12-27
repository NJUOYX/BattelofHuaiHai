// Mirror only enabled sidebar actions. This controller owns presentation, never a campaign.
function createMapOrders({$,board,map,esc,label,dispatch,cancel}){
  // lobster-trace: hh.quick.guard
  const card=$('mapOrders'),phase=$('mapPhase')
  let actions=new Map(),allowed=new Set(),folded=false,anchor=null,last='',camera,avoidHexes=[],cw=226,ch=90,lastLeft='',lastTop='',dragOffset=null,dragging=null
  const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
  const bounds=()=>{
    const w=board.clientWidth||900,h=board.clientHeight||650
    const safeL=10,safeR=Math.max(safeL,w-cw-36),safeT=62,safeB=Math.max(safeT,h-ch-64)
    return {w,h,safeL,safeR,safeT,safeB}
  }
  const addAvoid=(bag,hexKey,weight)=>{
    if(!hexKey||!map[hexKey])return
    const prev=bag.get(hexKey)||0
    if(weight>prev)bag.set(hexKey,weight)
  }
  const start=()=>{actions.clear()}
  const register=(key,html,cls)=>actions.set(key,cls.includes(' on')?'✓ '+html:html)
  const applyPos=(ax,ay)=>{
    const nx=Math.round(ax)+'px',ny=Math.round(ay)+'px'
    if(nx!==lastLeft){card.style.left=nx;lastLeft=nx}
    if(ny!==lastTop){card.style.top=ny;lastTop=ny}
  }
  const position=(x,y,scale)=>{
    camera=[x,y,scale]
    if(card.hidden||!map[anchor])return
    if(folded||(!list.length&&!primary)){
      if(lastLeft!==''){card.style.left='';lastLeft=''}
      if(lastTop!==''){card.style.top='';lastTop=''}
      return
    }
    const {w,h,safeL,safeR,safeT,safeB}=bounds()
    const place=([a,b])=>[clamp(a,safeL,safeR),clamp(b,safeT,safeB)]
    if(dragOffset){
      const [px,py]=place([dragOffset.left,dragOffset.top])
      applyPos(px,py)
      return
    }
    const dx=(map[anchor].x-x)*scale+w/2,dy=(map[anchor].y-y)*scale+h/2
    const hexR=Math.max(24,Math.min(74,54*scale))+10
    const hexR2=hexR*hexR
    const gap=Math.max(54,Math.min(180,68*scale+16))
    const pts=avoidHexes.map(({h:hk,w:wt})=>({u:(map[hk].x-x)*scale+w/2,v:(map[hk].y-y)*scale+h/2,w:wt}))
    let minX=dx,maxX=dx,minY=dy,maxY=dy,sumW=0,sumX=0,sumY=0
    for(const pt of pts){
      if(pt.w<5)continue
      if(pt.u<minX)minX=pt.u
      if(pt.u>maxX)maxX=pt.u
      if(pt.v<minY)minY=pt.v
      if(pt.v>maxY)maxY=pt.v
      sumW+=pt.w;sumX+=pt.u*pt.w;sumY+=pt.v*pt.w
    }
    const cx=sumW>0?sumX/sumW:dx,cy=sumW>0?sumY/sumW:dy
    const rawCandidates=[
      // Perimeter & corners keep central battlefield clear.
      [safeL,dy-ch/2],[safeR,dy-ch/2],
      [safeL,safeT],[safeL,safeB],[safeR,safeT],[safeR,safeB],
      [dx-cw/2,safeT],[dx-cw/2,safeB],
      // Just outside the active cluster bounding box.
      [minX-hexR-cw,dy-ch/2],[maxX+hexR,dy-ch/2],
      [dx-cw/2,minY-hexR-ch],[dx-cw/2,maxY+hexR],
      // Anchor-adjacent fallbacks for very wide screens.
      [dx-gap-cw,dy-ch/2],[dx+gap,dy-ch/2],
      [dx-cw/2,dy-gap-ch],[dx-cw/2,dy+gap],
    ]
    const seen=new Set(),candidates=[]
    for(const raw of rawCandidates){
      const p=place(raw)
      const k=Math.round(p[0])+','+Math.round(p[1])
      if(!seen.has(k)){seen.add(k);candidates.push(p)}
    }
    const obstacles=[]
    const mini=$('mini'),layerTray=$('layerTray'),cue=$('cue')
    const topFallback=w<=1060?100:62
    if(mini?.hidden===false){
      const mw=mini.offsetWidth||200,mh=mini.offsetHeight||130
      const ml=Number.isFinite(mini.offsetLeft)&&mini.offsetLeft>0?mini.offsetLeft:w-mw-18
      const mt=Number.isFinite(mini.offsetTop)&&mini.offsetTop>0?mini.offsetTop:(w<=1060?100:74)
      obstacles.push([ml-6,mt-6,mw+12,mh+12])
    }
    if(layerTray?.hidden===false){
      const lw=layerTray.offsetWidth||292,lh=layerTray.offsetHeight||210
      const ll=Number.isFinite(layerTray.offsetLeft)&&layerTray.offsetLeft>0?layerTray.offsetLeft:14
      const lt=Number.isFinite(layerTray.offsetTop)&&layerTray.offsetTop>0?layerTray.offsetTop:topFallback
      obstacles.push([ll-6,lt-6,lw+12,lh+12])
    }
    if(cue?.hidden===false)obstacles.push([w/2-220,h-145,440,82])
    if(phase?.hidden===false)obstacles.push([w/2-140,h-58,280,50])
    const cdx=cx-dx,cdy=cy-dy,cdLen=Math.hypot(cdx,cdy)
    const halfSpan=Math.max(1,(safeR-safeL)/2)
    const diag=Math.max(1,Math.hypot(w,h))
    const score=([ax,ay])=>{
      let pen=0
      for(const pt of pts){
        const ox=Math.max(ax-pt.u,0,pt.u-(ax+cw))
        const oy=Math.max(ay-pt.v,0,pt.v-(ay+ch))
        const d2=ox*ox+oy*oy
        if(d2<hexR2)pen+=pt.w*(1+(1-Math.sqrt(d2)/hexR))
      }
      for(const [rx,ry,rw,rh] of obstacles){
        if(ax<rx+rw&&ax+cw>rx&&ay<ry+rh&&ay+ch>ry)pen+=90
      }
      const mx=ax+cw/2,my=ay+ch/2
      const edgeDist=Math.min(ax-safeL,safeR-ax)/halfSpan
      const centerPen=edgeDist*1.4
      let sideBias=0
      if(cdLen>20){
        const vx=mx-dx,vy=my-dy,vLen=Math.hypot(vx,vy)||1
        sideBias=((vx/vLen)*(cdx/cdLen)+(vy/vLen)*(cdy/cdLen))*0.6
      }
      const proxPen=(Math.hypot(mx-dx,my-dy)/diag)*1.0
      const alignPen=(Math.abs(my-dy)/Math.max(1,h))*0.35
      return pen+centerPen+sideBias+proxPen+alignPen
    }
    let best=candidates[0],bestScore=score(best)
    for(let i=1;i<candidates.length;i++){
      const c=candidates[i],sc=score(c)
      if(sc<bestScore){best=c;bestScore=sc}
    }
    applyPos(best[0],best[1])
  }
  const execute=e=>{
    const b=e.target.closest('[data-action]'),key=b?.dataset.action
    if(!key||b.disabled||!allowed.has(key))return
    if(key==='fold'){folded=!folded;paint();return}
    if(key==='dismiss')return cancel()
    dispatch(key)
  }
  const endDrag=()=>{
    if(!dragging)return
    dragging=null
    card.classList?.toggle?.('dragging',false)
  }
  card.onpointerdown=e=>{
    if(e.button!=null&&e.button!==0)return
    if(folded||(!list.length&&!primary))return
    if(!e.target?.closest?.('.mqTitle')||e.target?.closest?.('button'))return
    e.stopPropagation?.()
    dragging={id:e.pointerId,sx:e.clientX,sy:e.clientY,bx:parseFloat(card.style.left)||0,by:parseFloat(card.style.top)||0}
    card.setPointerCapture?.(e.pointerId)
    card.classList?.toggle?.('dragging',true)
  }
  card.onpointermove=e=>{
    if(!dragging||(e.pointerId!=null&&dragging.id!==e.pointerId))return
    e.stopPropagation?.()
    const {safeL,safeR,safeT,safeB}=bounds()
    const left=clamp(dragging.bx+e.clientX-dragging.sx,safeL,safeR)
    const top=clamp(dragging.by+e.clientY-dragging.sy,safeT,safeB)
    dragOffset={left,top}
    applyPos(left,top)
  }
  card.onpointerup=endDrag
  card.onpointercancel=endDrag
  card.onclick=phase.onclick=execute
  let title,info,list,primary,footer,canCancel,details
  function paint(){
    // lobster-trace: hh.quick.guard
    allowed=new Set(footer)
    const control=(key,html,cls='')=>{
      allowed.add(key)
      return '<button class="'+cls+'" data-action="'+esc(key)+'">'+html+'</button>'
    }
    const cmd=(key,cls='')=>control(key,actions.get(key),cls)
    phase.innerHTML=footer.map(k=>cmd(k)).join('')
    phase.hidden=!footer.length
    card.hidden=!anchor
    card.classList.toggle('folded',folded)
    card.classList.toggle('mqHint',!list.length&&!primary)
    if(!anchor){card.innerHTML='';return}
    const header='<div class="mqTitle"><strong>'+esc(title)+'</strong>'+control('fold',folded?'展开指令':'收起')+(canCancel&&!folded?control('dismiss','取消'):'')+'</div>'
    const scroll=card.querySelector?.('.mqChoices')?.scrollTop||0
    card.innerHTML=header+(folded?'':(info?'<div class="mqInfo">'+esc(info)+'</div>':'')+
      (list.length?'<div class="mqChoices">'+list.map(k=>cmd(k,actions.get(k)?.includes('sprite-thumb')?'mqUnit':'')).join('')+'</div>':'')+
      (details.length?'<div class="mqChoices mqInfo">'+details.map(esc).join('<br>')+'</div>':'')+
      (primary?cmd(primary,'mqPrimary'):''))
    const choices=card.querySelector?.('.mqChoices')
    if(choices)choices.scrollTop=scroll
    if(anchor&&!folded){cw=card.offsetWidth||226;ch=card.offsetHeight||90}
    if(camera)position(...camera)
  }
  function show({s,g,id,hex,to,selection,fortFrom,ids,mode,opt,ranges,rail,slow,areaPlan,cpu,focused,combat,sites,targets}){
    // lobster-trace: hh.quick.move
    // lobster-trace: hh.quick.fight
    // lobster-trace: hh.quick.setup
    // lobster-trace: hh.quick.guard
    anchor=null;list=[];details=[];primary=null;footer=[];info='';title='';canCancel=false
    avoidHexes=[]
    if(cpu||s.outcome){last='';dragOffset=null;paint();return}
    const keys=Array.from(actions.keys())
    const filter=(...types)=>keys.filter(k=>types.includes(k.split(':')[0]))
    const pick=k=>{if(actions.has(k))primary=k}
    const p=s.pending,unit=s.units[id]
    let h=selection||to||p?.to||s.units[p?.id]?.hex||s.battle?.to||(p&&s.last?.to)||fortFrom||unit?.hex||hex
    if(!mode&&!id)footer=filter('box','combat','next','seal')
    if(mode==='box'){
      footer=['box']
    }else if(opt.area){
      title='区域 · '+opt.area.length+' 枚 · 领队 '+hex
      const kind=(rail?'铁路':slow?'缓速':'普通')+' · '+(opt.rally?'同格集结':'保持队形')
      if(areaPlan){
        info=areaPlan.error||kind+' · 撤销仅退最后一枚'
        details=areaPlan.lines
        pick('move')
      }else{
        const validCount=Object.values(ranges).filter(r=>r.groupOk!==false).length
        info=kind+' · '+(validCount?'绿格为全队（'+opt.area.length+' 枚）共同可达位置（共 '+validCount+' 格），点格预览全队。Shift 点格增减':'全队无共同可达格，请切换队形/集结、移动方式或移除受限单位')
        list=filter('rally','rail','slow','remove','box')
      }
    }else if(mode==='route'){
      const r=ranges[to]
      if(r){
        title=(opt.members?.length?'编组 '+(1+opt.members.length)+' 枚':unit.name)+' → '+label(to)
        info=(rail?'铁路运输':r.dice?'渡河 · '+r.dice+'D6 判定':'消耗 '+r.cost+' 移动力')+
          (r.dice||opt.members?.length||rail?' · 请点确认':' · 再点目标格也可确认')
        pick('move')
      }
    }else if(mode==='deploy'){
      title=(unit?.name||'工事')+' · '+label(h)
      if(to)pick(filter('place','fort')[0])
      else{info='选择绿色部署格';list=filter('face','swap')}
    }else if(mode==='destination'){
      title='撤至 '+label(h);pick('confirmHex')
    }else if(mode==='attack'||mode==='defend'){
      const defending=mode==='defend',team=defending?p.ids:ids
      title=(defending?'守方确认':'进攻')+' · '+label(h)
      if(!defending)list=filter('join')
      if(team.length){
        try{
          const r=g.odds(s,team,h,defending?p.off:opt,defending?opt:{})
          info='攻 '+r.attack+' 对防 '+r.defense+'　'+r.column+'　骰点 '+(r.modifier>=0?'+':'')+r.modifier
        }catch(e){info=e.message}
        pick(defending?'defend':'attack')
      }else info='点选参战部队，可多选'
      if(defending)info+=' · 掷骰后不可撤销'
    }else if(mode==='required'){
      const kind=p?.kind
      title=({loss:'分配损失',advance:'选择挺进部队',reroll:'渡河判定',retreat:'选择退路',evade:'提前转移'})[kind]||('第 '+s.opening.due[0]+' 军 · 初损 1 点')
      list=filter('assign','choose')
      if(!p)h=s.units[list[0]?.split(':')[1]]?.hex
      if(kind==='retreat'||kind==='evade'){
        info='点金色格预选，再确认前往'
        list=list.filter(k=>!map[k.split(':')[1]])
      }else info=(g.army[p?.side]||'蒋军')+' · 点击立即执行'
      if(s.last&&['loss','retreat','advance'].includes(kind))info='骰 '+s.last.roll+' · '+s.last.result+' · '+info
    }else if(mode==='reserve'){
      h=opt.reserveHex;title='增援战斗 · '+label(h)
      list=filter('reservePick').filter(k=>k.split(':')[1]===h);pick('reserveFight:'+h)
    }else if(unit&&!s.opening){
      title=unit.name+' · '+unit.hex
      info=combat?'点相邻敌军发起进攻':'剩余 '+unit.mp+' 移动力 · 点亮格预览'
      list=filter('unit','group','rail','slow','rest','flip','build','demolish','politics','sweep','exitBoard').filter(k=>k!=='unit:'+id)
      if(combat)list.push(...filter('target').filter(k=>g.dist(unit.hex,k.split(':')[1])===1))
    }else if(focused){
      title=label(hex)
      const stack=g.at(s,hex)
      if(s.opening)list=filter('unit','pickFort','mark').filter(k=>!k.startsWith('mark:')||k==='mark:'+hex)
      else if(s.phase===1){
        list=filter('transport','airdrop','transferSupply').filter(k=>k==='transport:'+hex||stack.some(u=>u.type==='hq'&&u.formation===k.split(':')[1]))
      }else if(s.phase===2){
        const waves=g.full.reserves(s).filter(w=>w.hexes.includes(hex))
        list=filter('wave','repair','promote','reservePick','rebuild','reorg').filter(k=>{
          const [op,v,dest]=k.split(':')
          if(op==='wave')return waves.some(w=>w.key===v)
          if(op==='reservePick')return v===hex
          if(op==='rebuild')return dest===hex
          if(op==='reorg')return s.units[dest]?.hex===hex
          return s.units[v]?.hex===hex
        })
      }
      if(!list.length)title=''
    }
    canCancel=mode!=='required'&&!!title
    if(title&&map[h])anchor=h
    if(anchor){
      const bag=new Map()
      // Primary hexes (weight 14): anchor, active unit, destination, routes, targets, retreat/evade choices.
      for(const hk of [anchor,unit?.hex,to,selection,fortFrom,s.battle?.to,p?.to,s.units[p?.id]?.hex])addAvoid(bag,hk,14)
      if(mode==='route'&&to&&ranges?.[to]?.path)for(const hk of ranges[to].path)addAvoid(bag,hk,14)
      if(opt.area){
        for(const k of opt.area)addAvoid(bag,s.units[k]?.hex,14)
        for(const path of Object.values(areaPlan?.paths||{}))for(const hk of path)addAvoid(bag,hk,14)
      }
      if(mode==='attack'||mode==='defend'){
        const team=mode==='defend'?(p?.ids||[]):(ids||[])
        for(const k of team)addAvoid(bag,s.units[k]?.hex,14)
      }
      if(mode==='required'&&p?.options)for(const hk of p.options)addAvoid(bag,hk,14)
      if(combat&&targets)for(const hk of targets)addAvoid(bag,hk,g.dist(anchor,hk)<=2?14:5)
      // Secondary hexes (weight 5): green reachable hexes, deploy sites, group members, candidate attackers.
      if(ranges)for(const [hk,r] of Object.entries(ranges))if(r.groupOk!==false)addAvoid(bag,hk,5)
      if(mode==='deploy'&&sites)for(const hk of sites)addAvoid(bag,hk,5)
      if(opt.members)for(const k of opt.members)addAvoid(bag,s.units[k]?.hex,5)
      if(mode==='attack')for(const k of list)if(k.startsWith('join:'))addAvoid(bag,s.units[k.split(':')[1]]?.hex,5)
      // Tertiary hexes (weight 1.5): nearby counters on the frontline (capped at 24).
      let nearby=0
      for(const u of g.list(s)){
        if(nearby>=24)break
        if(!u.hex||!map[u.hex]||bag.has(u.hex))continue
        if(g.dist(anchor,u.hex)<=4){addAvoid(bag,u.hex,1.5);nearby++}
      }
      avoidHexes=[...bag.entries()].map(([hk,wt])=>({h:hk,w:wt}))
    }
    const stamp=[s.rev,anchor,mode,id,p?.kind].join('/')
    if(stamp!==last){folded=false;dragOffset=null;last=stamp;card.innerHTML=''}
    paint()
  }
  return {start,register,position,show,has:key=>actions.has(key)}
}
// The printed grid numbers odd columns half a row higher. Translate in axial coordinates.
function formationGoal(origin,leader,goal){
  // lobster-trace: hh.quick.march
  const col=h=>Number(h.slice(0,2))
  const row=h=>Number(h.slice(2))-Math.ceil(col(h)/2)
  const x=col(origin)+col(goal)-col(leader)
  const y=row(origin)+row(goal)-row(leader)+Math.ceil(x/2)
  return String(x).padStart(2,'0')+String(y).padStart(2,'0')
}

function planAreaMarch(g,state,team,to,rally,rail,slow){
  // lobster-trace: hh.quick.march
  const paths={},lines=[],leader=state.units[team[0]].hex
  let next=state
  for(const key of team){
    const u=next.units[key]
    const goal=rally?to:formationGoal(u.hex,leader,to)
    try{
      const r=g.routes(next,key,rail,slow)[goal]
      if(rail&&next.rail<u.steps)throw Error('铁路额度余 '+next.rail+'，需要 '+u.steps+'，无法运输')
      if(!r)throw Error('无法到达 '+goal+'，请改道或移除此枚')
      if(r.dice)throw Error('渡河须单独判定')
      const after=g.apply(next,{id:key,type:rail?'rail':'move',slow,path:r.path,version:next.rev})
      if(after.cursor!==next.cursor||after.pending||after.units[key].hex!==goal)throw Error('需单独行动')
      if(after.outcome&&key!==team.at(-1))throw Error('结局会中断编组，请单独行动')
      next=after
      paths[key]=r.path
      lines.push(u.name+' · '+u.hex+' → '+goal+'（'+(rail?'铁运 '+u.steps:'移 '+r.cost)+'）')
    }catch(error){
      return {error:u.name+' · '+u.hex+'：'+error.message,lines:[],paths:{}}
    }
  }
  return {next,paths,lines}
}

function filterAreaRanges(g,state,map,team,leaderRanges,rally,rail,slow){
  // lobster-trace: hh.quick.march
  if(!team?.length)return leaderRanges
  const leaderHex=state.units[team[0]]?.hex
  if(!leaderHex)return leaderRanges
  const totalSteps=team.reduce((n,k)=>n+(state.units[k]?.steps||0),0)
  if(team.length===1){
    const out={}
    for(const [h,r] of Object.entries(leaderRanges)){
      if(r.dice)out[h]={...r,groupOk:false,groupError:'渡河须单独判定'}
      else if(rail&&state.rail<totalSteps)out[h]={...r,groupOk:false,groupError:'铁路额度余 '+state.rail+'，需要 '+totalSteps}
      else out[h]={...r,groupOk:true,groupError:''}
    }
    return out
  }
  const memberRoutes=new Map()
  for(const key of team)memberRoutes.set(key,g.routes(state,key,rail,slow))
  const teamOrigins=new Set(team.map(k=>state.units[k]?.hex))
  const out={}
  for(const [h,r] of Object.entries(leaderRanges)){
    if(r.dice){
      out[h]={...r,groupOk:false,groupError:'渡河须单独判定'}
      continue
    }
    if(rail&&state.rail<totalSteps){
      out[h]={...r,groupOk:false,groupError:'铁路额度余 '+state.rail+'，需要 '+totalSteps}
      continue
    }
    let prune='',needSim=false,hasMultiGoal=false
    const goalUsage=new Map(),enteringByGoal=new Map()
    for(const key of team){
      const u=state.units[key]
      const goal=rally?h:formationGoal(u.hex,leaderHex,h)
      if(!map[goal]||map[goal].water){
        prune=(u?.name||key)+' 目标格 '+goal+' 不可通行'
        break
      }
      if(!rail&&(u.mp<=0||g.dist(u.hex,goal)>u.mp)){
        prune=(u?.name||key)+' 移动力不足到达 '+goal
        break
      }
      const mr=memberRoutes.get(key)?.[goal]
      if(!mr){
        if(teamOrigins.has(goal))needSim=true
        else{
          prune=(u?.name||key)+' 无法到达 '+goal
          break
        }
      }else if(mr.dice){
        prune=(u?.name||key)+' 渡河须单独判定'
        break
      }
      const prev=goalUsage.get(goal)||0
      goalUsage.set(goal,prev+1)
      let arr=enteringByGoal.get(goal)
      if(!arr){arr=[];enteringByGoal.set(goal,arr)}
      arr.push(u)
      if(prev>0)hasMultiGoal=true
      if(teamOrigins.has(goal))needSim=true
    }
    if(prune){
      out[h]={...r,groupOk:false,groupError:prune}
      continue
    }
    if(!needSim&&(hasMultiGoal||rail)){
      if(typeof g.capacity==='function'){
        for(const [goal,arr] of enteringByGoal){
          if(!g.capacity(state,goal,arr)){
            prune='目标格 '+goal+' 堆叠超出上限'
            break
          }
        }
        if(prune){
          out[h]={...r,groupOk:false,groupError:prune}
          continue
        }
      }else needSim=true
    }
    if(needSim){
      const plan=planAreaMarch(g,state,team,h,rally,rail,slow)
      out[h]=plan.error?{...r,groupOk:false,groupError:plan.error,areaPlan:plan}:{...r,groupOk:true,groupError:'',areaPlan:plan}
    }else{
      out[h]={...r,groupOk:true,groupError:''}
    }
  }
  return out
}

function areaSelection(g,s,map,team,start,end){
  // lobster-trace: hh.quick.area
  const selected=g.list(s).filter(u=>{
    if(!u.hex||u.done||u.side!==g.side(s))return false
    if(typeof start==='string')return u.hex===start
    const {x,y}=map[u.hex]
    return x>=Math.min(start.x,end.x)&&x<=Math.max(start.x,end.x)&&
      y>=Math.min(start.y,end.y)&&y<=Math.max(start.y,end.y)
  }).map(u=>u.id)
  if(!selected.length)return null
  // Switching the active unit ends its remaining movement in the rules engine.
  if(typeof start!=='string')return selected.includes(s.moving)?[s.moving,...selected.filter(k=>k!==s.moving)]:selected
  return selected.every(k=>team.includes(k))?team.filter(k=>!selected.includes(k)):[...new Set([...team,...selected])]
}
