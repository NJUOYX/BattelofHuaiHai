function marchGroup(g,state,cmd){
  // lobster-trace: hh.command.group
  const origin=state.units[cmd.id].hex,team=[cmd.id,...cmd.members]
  const moved=[]
  let next=state
  for(const id of team){
    const unit=next.units[id],goal=cmd.path.at(-1)
    if(!unit||unit.hex!==origin||moved.includes(id))throw Error('请选择同格且未重复的单位')
    const r=g.routes(next,id,cmd.type==='rail',cmd.slow)[goal]
    if(!r||r.path.join(',')!==cmd.path.join(','))throw Error(unit.name+' 无法沿同一路线行军，请拆分编组')
    if(r.dice)throw Error('编组路线含渡河判定，请逐枚移动')
    const prior=next
    next=g.apply(prior,{type:cmd.type,id,path:r.path,slow:cmd.slow,version:prior.rev})
    moved.push(id)
    if(next.cursor!==prior.cursor||next.pending||next.outcome||next.units[id].hex!==goal)break
  }
  return {next,moved}
}

function filterGroupRanges(g,state,id,members,leaderRanges,rail,slow){
  // lobster-trace: hh.command.group
  if(!members?.length)return leaderRanges
  const team=[id,...members]
  const totalSteps=team.reduce((n,k)=>n+(state.units[k]?.steps||0),0)
  const memberRoutes=new Map()
  for(const m of members)memberRoutes.set(m,g.routes(state,m,rail,slow))
  const out={}
  for(const [h,r] of Object.entries(leaderRanges)){
    if(r.dice){
      out[h]={...r,groupOk:false,groupError:'编组路线含渡河判定，请逐枚移动'}
      continue
    }
    if(rail&&state.rail<totalSteps){
      out[h]={...r,groupOk:false,groupError:'铁路额度余 '+state.rail+'，全队需要 '+totalSteps}
      continue
    }
    let err=''
    const pathKey=r.path.join(',')
    for(const m of members){
      const mr=memberRoutes.get(m)?.[h]
      if(!mr||mr.path.join(',')!==pathKey){
        const u=state.units[m]
        err=(u?.name||m)+' 无法沿同一路线到达 '+h
        break
      }
    }
    if(!err){
      try{
        const res=marchGroup(g,state,{type:rail?'rail':'move',id,path:r.path,slow,members})
        if(!res.next.outcome&&(res.moved.length!==team.length||res.next.pending||res.next.cursor!==state.cursor)){
          err='编组移动途中会受阻或触发待决，请逐枚移动'
        }
      }catch(e){
        err=String(e?.message||e)
      }
    }
    out[h]=err?{...r,groupOk:false,groupError:err}:{...r,groupOk:true,groupError:''}
  }
  return out
}

function createCommands({$,map,esc,view,game,state,getRanges,opponent,store,modal,note,restore}){
  // lobster-trace: hh.command.navigate
  // lobster-trace: hh.command.filter
  // lobster-trace: hh.command.drag
  // lobster-trace: hh.command.panel
  // lobster-trace: hh.command.slots
  let lastCardHex=null,lastCardRev=-1,lastCardState=null,lastCardErr='',cardW=220,cardH=60,boardRect=null
  const hover=(h,e)=>{
    const card=$('hoverCard')
    if(!h){
      if(!card.hidden){card.hidden=true;lastCardHex=null;lastCardState=null;boardRect=null}
      return
    }
    const s=state(),ri=getRanges?.()?.[h]
    const err=ri?.groupOk===false?(ri.groupError||'部分棋子无法到达'):''
    if(card.hidden||h!==lastCardHex||s.rev!==lastCardRev||s!==lastCardState||err!==lastCardErr){
      const m=map[h],g=game()
      const features=[m.town?'城镇':m.village?'村庄':'',m.terrain==='mountain'?'山地':m.water?'水域':'',m.river.length?'河流':'',m.road.length?'道路':'',m.rail.length?'铁路':'',s.forts[h]?'工事 '+s.forts[h]:''].filter(Boolean)
      const fmtForm=u=>(!u.formation||u.independent||/^SHEET\d+_/.test(u.formation))?'直属':u.formation
      const units=g.at(s,h).map(u=>u.name+' · '+fmtForm(u)+'　兵 '+u.steps+' 攻 '+g.stat(u,'attack')+' 防 '+g.stat(u,'defense')+' 移 '+u.mp+(u.done?' 已动':'')+(u.isolated?' 孤立':''))
      const lines=[h+' '+(m.name||'')+' · '+(features.join(' / ')||'平地'),...units]
      if(err)lines.push('⚠ 全队不可达：'+err)
      card.textContent=lines.join('\n')
      card.hidden=false
      lastCardHex=h;lastCardRev=s.rev;lastCardState=s;lastCardErr=err
      boardRect=$('board').getBoundingClientRect?.()||null
      if(card.offsetWidth)cardW=card.offsetWidth
      if(card.offsetHeight)cardH=card.offsetHeight
    }
    if(!boardRect||!card.style)return
    const x=e.clientX-boardRect.left,y=e.clientY-boardRect.top
    card.style.left=Math.max(4,x+cardW+18>boardRect.width?x-cardW-14:x+14)+'px'
    card.style.top=Math.max(4,Math.min(boardRect.height-cardH-5,y+17))+'px'
  }
  const free=()=>game().list(state()).filter(u=>u.hex&&u.side===game().side(state())&&!u.done&&!u.walked)
  const strikes=()=>{
    const g=game(),s=state(),enemy=new Set(g.list(s).filter(u=>u.hex&&u.side!==g.side(s)).map(u=>u.hex))
    return free().filter(u=>{
      try{g.eligible(s,u,'attack')}catch{return false}
      return Object.values(map[u.hex].n).some(h=>enemy.has(h))
    })
  }
  const pathPreview=(h,route)=>{
    const html=route?'<polyline points="'+[h,...route.path].map(k=>map[k].x+','+map[k].y).join(' ')+'" fill="none" stroke="#114f45" stroke-width="7" stroke-dasharray="10 6"/>':''
    const el=$('tracePath')
    if(el.innerHTML!==html)el.innerHTML=html
  }
  const resize=()=>{
    const hidden=$('panel').hidden
    const width=Math.min(620,Math.max(320,Number($('panelWidth').value)||390))
    $('layout').style.gridTemplateColumns=hidden?'1fr':'minmax(0,1fr) min('+width+'px, 48vw)'
    $('panelToggle').textContent=hidden?'展开指挥栏':'收起指挥栏'
    $('panelWidth').disabled=hidden
    view()
  }
  $('panelToggle').onclick=()=>{$('panel').hidden=!$('panel').hidden;resize()}
  $('panelWidth').oninput=resize
  const key=n=>'huaihai.archive.'+game().scenarioId+'.'+(opponent.isActive()?'cpu':'local')+'.'+(n<=3?'manual'+n:'turn'+(n-4))
  const snapshot=n=>{
    try{
      const raw=opponent.isActive()?opponent.snapshot():window.campaignApi.exportSave(state())
      store.setItem(key(n),raw)
      return true
    }catch{return false}
  }
  const checkpoint=before=>{
    if((before.turn!==state().turn||before.opening&&!state().opening)&&!state().outcome){
      return snapshot(4+(state().turn-1)%3)
    }
    return true
  }
  $('slots').onclick=()=>{
    const rows=[]
    try{
      for(let n=1;n<=6;n++){
        const raw=store.getItem(key(n))
        let label='空',loaded
        if(raw)try{
          loaded=opponent.isActive()?window.campaignApi.parseCpuEnvelope(raw,game()):{state:window.campaignApi.importSave(raw,game())}
          const st=loaded.state
          label=(st.opening?'部署':'回合 '+st.turn+' · '+game().phases[st.phase])+' · #'+st.rev
        }catch{label='损坏，无法读取'}
        rows.push({n,raw,label,loaded})
      }
    }catch{note('无法访问本地存档，请导出 JSON');return}
    modal('<h2>'+esc(game().spec.shortTitle)+' · '+(opponent.isActive()?'人机':'双人')+'存档</h2><p>三个手动槽。进入新回合时循环保留最近三份快照。读取会替换当前自动存档。</p>'+
      rows.map(({n,raw,label,loaded})=>'<div class="slotRow"><span>'+(n<=3?'手动 '+n:'回合档 '+(n-3))+'　'+esc(label)+'</span>'+(n<=3?'<button id="write'+n+'">'+(raw?'覆盖':'保存')+'</button>':'')+'<button id="read'+n+'" '+(loaded?'':'disabled')+'>读取</button></div>').join(''))
    for(const {n,raw,loaded} of rows){
      if(n<=3)$('write'+n).onclick=()=>{
        $('modal').close()
        const write=()=>note(snapshot(n)?'已写入手动槽 '+n:'存储空间不足或不可用，请导出 JSON')
        if(raw)modal('<h2>覆盖手动槽 '+n+'？</h2>',write);else write()
      }
      $('read'+n).onclick=()=>{
        if(!loaded)return
        $('modal').close()
        modal('<h2>读取存档并替换当前进度？</h2><p>未另存的进度将被覆盖。</p>',()=>restore(loaded))
      }
    }
  }
  return {free,strikes,hover,pathPreview,checkpoint}
}
