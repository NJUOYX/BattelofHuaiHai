function bootRelease(){
  // lobster-trace: hh.release.offline
  // lobster-trace: hh.scenarios.switcher
  const $=id=>document.getElementById(id)
  if(!$('board'))return
  const playSound=createSounds($,modal,soundBank)
  let sid='scen_3'
  const picker=$('scenarioSelect')
  let lastSid
  try{lastSid=localStorage.getItem('huaihai.lastScenario')}catch{}
  if(lastSid&&window.campaignApi.SCENARIO_SPECS?.[lastSid])sid=lastSid
  else if(picker?.value&&window.campaignApi.SCENARIO_SPECS?.[picker.value])sid=picker.value
  if(picker)picker.value=sid
  let g=window.campaignApi.createCampaign(campaignData,[],sid)
  const rawStore={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)}
  let db=window.campaignApi.createCampaignStorage(rawStore,g,sid)
  const board=$('board'),map=campaignData.map
  const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const formName=u=>(!u?.formation||u.independent||/^SHEET\d+_/.test(u.formation))?'直属':u.formation
  const color=f=>f==='PLA'?'#a33326':'#235989'
  const phaseLabels=['准备','后勤','增援','解放军第一行动','蒋军第一行动','解放军第二行动','蒋军第二行动','结束']
  const freshState=()=>g.spec.hasOpening?g.opening():g.start()
  const note=t=>$('notice').textContent=t
  let s=freshState(),saved='新局 · 行动后自动保存',warn=false
  let opponent=null
  opponent=createOpponentController({
    delay:speed=>Math.max(playback.delay(speed),cinema.delay()+500),
    $,api:window.campaignApi,rawStore,getGame:()=>g,getState:()=>s,
    applyCommand:(type,args,quiet)=>{
      try{
        const before=s
        s=g.apply(s,{...args,type,version:s.rev})
        if(!quiet)playSound(soundCue(type,before,s))
        fortFrom=selection=null
        if(type==='place'||type==='fort'||type==='mark')hex=args.to
        if(type==='seal'||type==='assign'){hex=s.opening?'2910':'2310';center=[map[hex].x,map[hex].y];fitAll=false;zoom=.85}
        if(s.pending&&playback.following())focusDecision()
        if(type==='move')hex=s.units[args.id]?.hex??hex
        id=null;opt={};rail=false;slow=false;to=null;ids=[];ranges={}
        sync();present(before,type,args,opponent.speed());entObserve(before,s,{...args,type},true);return true
      }catch(e){note(e.message);return false}
    },
    onSync:sync,onRender:render,onNote:t=>note(t),
  })
  const cpuLoaded=opponent.tryLoadForScenario(g)
  if(cpuLoaded){s=cpuLoaded;saved='已恢复上次人机对局（已暂停）'}
  else try{const loaded=db.load();if(loaded){s=loaded;saved='已恢复上次 '+g.spec.title+' 对局'}}catch{warn=true;saved='本地存档无法读取，已启动新局'}
  opponent.bindControls()
  document.title='大决战：淮海战役 · '+g.spec.shortTitle
  let hex='2310',id=null,to=null,ids=[],ranges={},zones=false,rail=false,slow=false,optsOpen=false,opt={}
  let fortFrom=null,pin=null,selection=null,fitAll=false
  let center=[2390,1040],zoom=.85,drag=null
  function loadScenario(nextSid){
    // lobster-trace: hh.scenarios.switcher
    playback.clear()
    sid=nextSid
    try{localStorage.setItem('huaihai.lastScenario',sid)}catch{}
    g=window.campaignApi.createCampaign(campaignData,[],sid)
    db=window.campaignApi.createCampaignStorage(rawStore,g,sid)
    s=freshState();warn=false;saved='新局 · 行动后自动保存'
    try{const loaded=db.load();if(loaded){s=loaded;saved='已恢复上次 '+g.spec.title+' 对局'}}catch{warn=true;saved='本地存档无法读取，已启动新局'}
    if(picker)picker.value=sid
    document.title='大决战：淮海战役 · '+g.spec.shortTitle
    if(opponent&&sid!=='scen_3')opponent.setMode('human')
    fortFrom=selection=pin=null;opt={};rail=false;slow=false;id=to=null;ids=[];ranges={};rangeCacheKey='';lastRangeState=null;hex='2310'
    if($('query'))$('query').value=''
    if($('findStatus'))$('findStatus').textContent=''
    try{commands?.hover?.(null)}catch{}
    entBranch?.attachLoad(s);momentsUI?.clear()
    fitAll=false;center=[2390,1040];zoom=.85
    render()
  }
  if(picker)picker.onchange=()=>loadScenario(picker.value)
  const all=()=>g.list(s).filter(u=>u.hex)
  const ready=()=>s.opening?(s.opening.stage==="PLA"?"PLA":"KMT"):s.pending?.side||g.side(s)
  const fighting=()=>s.phase===4||s.combat
  const thumb=(u,onMap=false)=>{
    if(u.type==='militia'&&u.mode==='M'){
      const box=onMap?'x="-25" y="-25" width="50" height="50"':'class="sprite-thumb" width="42" height="42"'
      const form=esc(u.setup?.formation||'民兵')
      return '<svg aria-hidden="true" '+box+' viewBox="6 6 188 188" font-family="\'Arial Narrow\',\'Segoe UI\',\'Noto Sans SC\',sans-serif">'+
        '<rect x="8" y="8" width="184" height="184" rx="14" fill="#d2cfb4" stroke="#1a1c1f" stroke-width="3"/>'+
        '<rect x="10" y="124" width="180" height="66" rx="8" fill="#edece4" opacity="0.65"/>'+
        '<text x="125" y="42" font-family="\'Noto Sans SC\',\'Microsoft YaHei\',SimHei,sans-serif" font-size="22" font-weight="800" fill="#191c20" text-anchor="middle">'+form+'</text>'+
        '<circle cx="38" cy="36" r="12" fill="none" stroke="#191c20" stroke-width="3"/>'+
        '<rect x="74" y="79" width="52" height="34" fill="#191c20" stroke="#191c20" stroke-width="2.4"/>'+
        '<text x="100" y="105" font-size="24" font-weight="900" fill="#edece0" text-anchor="middle">M</text>'+
        '<text x="100" y="174" font-size="48" font-weight="900" fill="#862e20" text-anchor="middle">0-0-3</text></svg>'
    }
    if(onMap)return '<use href="#atlas-'+u.id+'" x="-25" y="-25" width="50" height="50"/>'
    return '<svg aria-hidden="true" class="sprite-thumb" width="42" height="42" viewBox="0 0 188 188"><use href="#atlas-'+u.id+'" width="188" height="188"/></svg>'
  }
  const cinema=createCinema($,esc,thumb)
  const playback=createPlayback({cinema,
    $,map,esc,thumb,color,cell:(...args)=>g.cell(...args),pause:()=>opponent.pause(),
    focus:points=>{
      if(!points.length)return
      const x=points.map(p=>p.x),y=points.map(p=>p.y)
      const left=Math.min(...x),right=Math.max(...x),top=Math.min(...y),bottom=Math.max(...y)
      const w=board.clientWidth,h=board.clientHeight,base=Math.min(w/900,h/650)
      if(!base)return
      const room=Math.max(h*.5,h-240)
      const scale=Math.min(Math.max(base*1.35,1), (w-40)/(right-left+180),room/(bottom-top+170))
      if(scale<=0)return
      fitAll=false;zoom=Math.min(4,scale/base)
      center=[(left+right)/2,(top+bottom)/2+Math.min(44,h*.07)/(base*zoom)]
      view()
    }
  })
  const present=(before,type,args,speed)=>{
    commands.hover(null)
    const snapshotOK=commands.checkpoint(before)
    if(!snapshotOK)$('slots').textContent='回合档失败'
    else if(before.turn!==s.turn)$('slots').textContent='存档槽'
    try{playback.show(before,s,{...args,type},speed)}
    catch(error){playback.clear();console.warn('行动演示不可用',error)}
  }
  document.onvisibilitychange=()=>{if(document.hidden&&opponent.isCpuTurn())opponent.pause()}
  const commands=createCommands({$,map,esc,view,game:()=>g,state:()=>s,getRanges:()=>ranges,opponent,store:rawStore,modal,note,
    restore:loaded=>{
      try{
        if(loaded.session)rawStore.setItem('huaihai.cpu.scen3.v1',window.campaignApi.createCpuEnvelope(loaded.state,loaded.session))
        else if(!db.save(loaded.state))throw Error()
      }catch{note('无法写入当前槽位，局面未更改');return}
      s=loaded.state
      if(loaded.session)opponent.restoreSession(loaded.session)
      playback.clear();fortFrom=selection=pin=id=to=null;ids=[];ranges={};rangeCacheKey='';lastRangeState=null;opt={};slow=rail=false;hex='2310'
      entBranch?.attachLoad(s);momentsUI?.clear()
      focusDecision();sync();render();note('已恢复第 '+s.turn+' 回合')
    }
  })
  let hoverHex=null
  let pickedState=null
  let areaPlan=null
  const canBox=()=>!opponent.isCpuTurn()&&!s.pending&&!s.opening&&!s.outcome&&g.side(s)&&!fighting()&&!to
  const setArea=team=>{
    if(!team.length){cancelAction();return}
    id=team[0];hex=s.units[id].hex;ids=[];to=null
    opt={area:team,rally:!!opt.rally}
    playSound('pick');render()
  }
  const quick=createMapOrders({$,board,map,esc,label:h=>label(h),cancel:cancelAction,dispatch:key=>runAction(key)})
  const sites=new Set(),occupied=new Set(),targets=new Set()
  // All command locks derive from live choices. No second state machine in the save.
  function focusMode(){
    // lobster-trace: hh.pointer.lock
    if(s.pending)return s.pending.kind==='defend'?'defend':selection?'destination':'required'
    if(s.opening?.stage==='damage')return 'required'
    if(opt.box)return 'box'
    if(opt.area&&!to)return 'area'
    if(opt.reserveIds?.length)return 'reserve'
    if(s.opening&&(fortFrom||id))return 'deploy'
    if(to&&fighting())return 'attack'
    if(id&&!fighting())return to?'route':'unit'
    return ''
  }
  function permitted(key){
    // lobster-trace: hh.pointer.lock
    const [cmd,k]=key.split(':')
    switch(focusMode()){
      case 'box':return cmd==='box'
      case 'area':return ['remove','rally','rail','slow','box'].includes(cmd)
      case 'unit':
        if(cmd==='unit'||cmd==='focus')return s.units[k]?.hex===hex
        return ['group','rail','slow','rest','flip','build','demolish','politics','sweep','exitBoard'].includes(cmd)
      case 'route':return cmd==='move'||cmd==='clear'
      case 'attack':return ['join','attack','clear'].includes(cmd)
      case 'defend':return cmd==='defend'||cmd==='abort'
      case 'deploy':
        if(cmd==='cancelDeploy')return true
        if(to)return cmd==='place'||cmd==='fort'
        return !fortFrom&&['face','swap','unit'].includes(cmd)&&s.units[k]?.hex===hex
      case 'reserve':return ['reservePick','reserveFight'].includes(cmd)&&k===opt.reserveHex
      case 'destination':return cmd==='confirmHex'||cmd==='cancelHex'
      case 'required':return cmd==='choose'||cmd==='assign'
      default:return true
    }
  }
  function updateFocus(){
    // lobster-trace: hh.pointer.lock
    const mode=focusMode()
    const cpu=opponent.isCpuTurn()
    $('action').inert=cpu
    const locked=!cpu&&!!mode&&mode!=='required'
    $('opponentMode').disabled=locked&&!s.pending
    const caption={
      box:'拖框选择友军，或点选一格',area:'点领队目的地 · Shift 点击增减整格',
      unit:'选择移动目标或专项行动',route:'确认路线或点亮起的格子改道',
      attack:'选择参战部队',defend:'守方确认 · 尚未掷骰',reserve:'编组增援进攻',
      deploy:to?'确认部署位置':fortFrom?'调整工事':'调整部署',destination:'确认目的地'
    }[mode]
    $('intent').hidden=!locked
    $('intentText').textContent=caption||''
    $('cancelAction').textContent=mode==='defend'?'取消交战':mode==='route'||mode==='destination'||mode==='deploy'&&to?'取消预选':'取消指令'
    for(const control of [picker,$('load'),$('reset')])if(control)control.disabled=locked
    $('slots').disabled=locked
    $('undo').disabled=cpu||locked||!s.undo||!!s.pending||!!s.outcome
    board.style.cursor=drag?.moved?'grabbing':mapCursor(hoverHex)
  }
  function cancelAction(){
    // lobster-trace: hh.pointer.cancel
    // lobster-trace: hh.pointer.pending
    drag=null;commands.pathPreview()
    if($('modal').open){$('modal').close();return}
    const mode=focusMode()
    if(opponent.isCpuTurn())return
    if(mode==='defend'){act('cancel');return}
    if(mode==='required'){
      note('判定已生效，请完成当前选择。')
      return
    }
    if(mode==='box')opt.box=false
    else if(mode==='destination')selection=null
    else if(mode==='route'||mode==='deploy'&&to)to=null
    else if(mode||id||pickedState===s){
      pickedState=null
      id=to=fortFrom=null;ids=[];opt={};rail=slow=false
    }else return
    playSound('undo')
    render()
  }
  $('cancelAction').onclick=cancelAction
  document.oncontextmenu=e=>{
    e.preventDefault()
    if($('lesson').open)return lesson.cancel()
    if(entPanels?.isOpen())entPanels.close()
    else if(hallUI?.isOpen())hallUI.close()
    else if(momentsUI?.isVisible())momentsUI.close()
    else if($('revDialog').open)review.close()
    else cancelAction()
  }
  document.onkeydown=e=>{
    if($('lesson').open){if(e.key==='Escape'){e.preventDefault();lesson.cancel()}return}
    if(entPanels?.isOpen()){if(e.key==='Escape'){e.preventDefault();entPanels.close()}return}
    if(hallUI?.isOpen()){if(e.key==='Escape'){e.preventDefault();hallUI.close()}return}
    if(momentsUI?.isVisible()&&e.key==='Escape'&&!$('revDialog').open&&!$('modal').open){e.preventDefault();momentsUI.close();return}
    if($('revDialog').open){if(e.key==='Escape'){e.preventDefault();review.close()}return}
    if(e.key===' '&&!e.isComposing&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      if(e.target?.closest?.('input,select,textarea,button,[contenteditable]')||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target?.tagName)||$('modal').open||opponent.isCpuTurn()||s.opening||s.pending||s.outcome||!g.side(s)||to||opt.members?.length||opt.area||opt.box||drag)return
      e.preventDefault()
      const us=commands.free()
      if(!us.length){note('没有未行动部队');return}
      const u=us[(us.findIndex(v=>v.id===id)+1)%us.length]
      id=u.id;hex=u.hex;rail=slow=false;opt={};ids=[];center=[map[hex].x,map[hex].y];fitAll=false;zoom=Math.max(1,zoom)
      render();$('panel').scrollTop=0;return
    }
    if(e.key!=='Escape'||e.isComposing)return
    e.preventDefault()
    if(!e.repeat)cancelAction()
  }
  function mapCursor(h){
    // lobster-trace: hh.pointer.cursor
    if(opponent.isCpuTurn()||!h||s.outcome)return 'grab'
    if(s.pending)return ['retreat','evade'].includes(s.pending.kind)&&s.pending.options.includes(h)?'move':'not-allowed'
    const mode=focusMode()
    if(mode==='deploy')return sites.has(h)?'copy':'not-allowed'
    if(mode==='box')return 'crosshair'
    if(mode==='unit'||mode==='route'||mode==='area')return ranges[h]?(ranges[h].groupOk===false?'help':'move'):'not-allowed'
    if(mode)return 'not-allowed'
    if(targets.has(h))return 'crosshair'
    if(occupied.has(h)||s.phase===2||s.phase===1||s.opening?.stage==='PLA'&&map[h].town)return 'pointer'
    return 'grab'
  }
  const btn=(k,t,cls='',dis=false)=>{
    const disabled=dis||!permitted(k)
    if(!disabled)quick.register(k,t,cls)
    return '<button data-action="'+k+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+t+'</button>'
  }
  const label=h=>h+' '+(map[h]?.name??'')

  function sync(){
    // lobster-trace: hh.release.export
    if(opponent?.isActive()){
      warn=!opponent.saveCpu()
      saved=warn?'未保存 · 请点击重试或导出 JSON 备份':'✓ 已自动保存至人机槽位 huaihai.cpu.scen3.v1'
    }else{
      warn=!db.save(s)
      saved=warn?'未保存 · 请点击重试或导出 JSON 备份':'✓ 已自动保存至独立槽位 '+db.slot
    }
    $('saveState').textContent=saved
    $('saveState').classList.toggle('warn',warn)
  }
  function modal(html,yes){
    if(opponent.isCpuTurn())opponent.pause()
    $('body').innerHTML=html+(yes?'<div class="options"><button id="no">取消</button><button id="yes" class="primary">确认</button></div>':'')
    $('modal').showModal()
    if(yes){$('no').onclick=()=>$('modal').close();$('yes').onclick=()=>{$('modal').close();yes()}}
  }
  $('close').onclick=()=>$('modal').close()

  function act(type,args={}){
    // lobster-trace: hh.sound.cues
    // lobster-trace: hh.release.game
    if(opponent.isCpuTurn())return
    try{
      const before=s
      if(args.area){
        if(!areaPlan?.next||areaPlan.before!==s||areaPlan.to!==to)return
        s=areaPlan.next
        args.paths=areaPlan.paths
        args.members=opt.area.slice(1)
      }else if(args.members?.length){
        const result=marchGroup(g,s,{...args,type})
        s=result.next;args.members=result.moved.slice(1)
      }else s=g.apply(s,{...args,type,version:s.rev})
      playSound(soundCue(type,before,s))
      fortFrom=selection=null
      if(type==='place'||type==='fort'||type==='mark')hex=args.to
      if(type==='seal'||type==='assign'){hex=s.opening?'2910':'2310';center=[map[hex].x,map[hex].y];fitAll=false;zoom=.85}
      if(s.pending&&playback.following())focusDecision()
      if(type==='move')hex=s.units[id].hex||hex
      if(type!=='move'||s.units[id]?.done||args.members?.length||args.area||s.outcome)id=null
      opt={};rail=false;slow=false
      to=null;ids=[];ranges={}
      sync();present(before,type,args);entObserve(before,s,{...args,type},false);render()
      if(opponent)opponent.onAfterHumanAction()
      $('panel').scrollTop=0
    }catch(e){playSound("error");note(e.message)}
  }
  function exportFile(){
    // lobster-trace: hh.release.export
    const a=document.createElement('a')
    a.download='huaihai-'+sid+'-T'+s.turn+'-r'+s.rev+'.json'
    a.href=URL.createObjectURL(new Blob([window.campaignApi.exportSave(s)],{type:'application/json'}))
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  async function importFile(input){
    // lobster-trace: hh.preflight.files
    // lobster-trace: hh.release.reject
    const file=input.files[0];if(!file)return
    const original=s
    let raw
    try{raw=await file.text()}catch{note('导入失败，无法读取文件。当前局与旧存档未改动。');input.value='';return}
    if(s!==original){note('局面已更新，请重新选择存档。');input.value='';return}
    const res=window.campaignApi.safeImportSave(raw,s,db,g)
    if(!res.ok){note('导入失败：'+res.error+'（当前局与旧存档未改动）');input.value='';return}
    playback.clear();s=res.state;fortFrom=selection=pin=null;focusDecision();opt={};rail=false;id=null;to=null;ids=[];ranges={};rangeCacheKey='';lastRangeState=null
    entBranch?.attachLoad(s);momentsUI?.clear()
    sync();render();note('存档导入成功，已恢复第 '+s.turn+' 回合（'+s.date.days+'）。')
    input.value=''
  }

  function unitCard(u,on=false,key='unit',dis=false){
    const tags=[u.type==='militia'?(u.mode==='M'?'地方武装':'民团'):'',u.perpetual&&s.options?.fullRules?'永':'',s.options?.fullRules&&u.fatigue?'疲'+u.fatigue:'',u.walked>0&&!u.done&&u.mp>0?'续移':'',u.done?'已动':'',u.isolated?'孤立':'',u.status===2?'失能':u.status?'疲惫':'',u.backPending?'背面待核':''].filter(Boolean)
    return btn(key+':'+u.id,thumb(u)+'<span>'+esc(u.name)+' · '+u.hex+'<small>兵 '+u.steps+' 攻 '+g.stat(u,'attack')+' 防 '+g.stat(u,'defense')+' 移 '+u.mp+(tags.length?' · '+tags.join('/'):'')+'</small></span>','unit'+(on?' on':''),dis)
  }
  const outcomeReasons={vp:'比较双方胜利点',liquidation_20:'清算达到 20 点',bengbu_captured:'解放军占领蚌埠',empty_board:'对方已无在场部队',all_isolated:'对方部队全部孤立',liquidation_reroll:'终局清算判定',main_force_phobia:'主力恐惧症'}
  function renderOutcome(){
    const bd=s.outcome.breakdown
    const reasons=outcomeReasons
    const title=s.outcome.label||(s.outcome.winner==='DRAW'?'平局':g.army[s.outcome.winner]+'获胜')
    return '<div class="outcome-box"><h3>终局结算：'+esc(title)+'</h3><p>胜因：'+esc(reasons[s.outcome.reason]||s.outcome.reason)+'（'+esc(s.outcome.clause)+'）</p>'+
      '<p>解放军 VP：<b>'+s.vp.PLA+'</b>　蒋军 VP：<b>'+s.vp.KMT+'</b>　清算点数：<b>'+s.liquidation+'</b></p>'+
      '<p>重镇奖励：'+bd.townBonus+'（徐州 '+bd.xuzhou+' + 其他有效重镇 '+bd.validTowns+' 座，每 4 座计 1 分）</p>'+
      '<p>记录笔数：'+bd.ledgerCount+'。本局已冻结，可导出战报存档或开启新局。</p>'+btn('review','战役复盘与战果','primary')+' '+btn('openCareer','战绩与评价')+' '+btn('openFilm','战役纪实')+'</div>'
  }
  function candidates(h){
    // lobster-trace: hh.release.engage
    const neighbors=Object.values(map[h].n)
    return all().filter(u=>{
      if(!neighbors.includes(u.hex))return false
      try{g.eligible(s,u,'attack');return true}catch{return false}
    })
  }
  function selectTarget(h){
    // lobster-trace: hh.release.engage
    if(to===h)return
    ids=id&&candidates(h).some(u=>u.id===id)?[id]:[]
    hex=h;to=h;opt={};id=null
    $('panel').scrollTop=0
    fitAll=false;center=[map[h].x,map[h].y]
    render()
  }
  function modifiers(team,h,defend){
    // lobster-trace: hh.release.resolve
    const tick=(key,val,str,yes)=>'<label><input type="checkbox" data-key="'+key+'" value="'+val+'" '+(yes?'checked':'')+'> '+str+'</label>'
    let html=''
    if(s.units[team[0]].side==='KMT'&&s.air>=2)html+=tick('air','air','空援 · 消耗 2 点，战力 +2',opt.air)
    for(const u of g.supporters(s,team,h))html+=tick('support',u.id,esc(u.name)+' '+u.hex+' · 骰点 '+(defend?'−':'+')+u.support,opt.support?.includes(u.id))
    if(!defend)for(const u of team.map(k=>s.units[k]).filter(u=>['armor','mech_infantry','armored_car'].includes(u.type)))
      html+=tick('armor',u.id,esc(u.name)+' 装甲突击 +1',opt.armor?.includes(u.id))
    if(!defend&&s.options?.tacticalOptions){
      html+=tick('nightRaid','nightRaid','夜袭（PLA ≥5 / KMT 6，忽略修正）',opt.nightRaid)
      html+=tick('melee','melee','白刃肉搏（需素质 3，≥4 双方各损 1）',opt.melee)
      html+=tick('echelon','echelon','梯次攻势（2/3→1, 4/5→6，主攻承损）',opt.echelon)
    }
    if(defend&&map[h].town)html+='<label>防御加倍 <select id="town">'+team.map(k=>'<option value="'+k+'" '+(opt.town===k?'selected':'')+'>'+esc(s.units[k].name)+'</option>').join('')+'</select></label>'
    return html
  }
  function forecast(r,team,off){
    // lobster-trace: hh.session.preview
    // lobster-trace: hh.cinema.odds
    return combatDistribution(g,s,r,team,off,esc)
  }
  function fightPanel(){
    // lobster-trace: hh.release.engage
    // lobster-trace: hh.release.resolve
    const p=s.pending,defend=p?.kind==='defend'
    const target=defend?p.to:to
    let html='<h2>'+g.army[ready()]+(defend?'应战':'进攻')+'</h2>'
    if(!target){
      const targets=[...new Set(all().filter(u=>u.side!==ready()).map(u=>u.hex))].filter(h=>candidates(h).length)
      html+='<p>点选金框敌格或下方目标，再勾选相邻进攻单位。</p>'
      html+=targets.length?targets.map(h=>btn('target:'+h,label(h)+' · 守军 '+g.at(s,h).length+' 枚 · 可参战 '+candidates(h).length+' 枚','next')).join(''):'<p>无可攻击目标，可结束本阶段。</p>'
      if(hex)html+='<h4>'+label(hex)+(s.forts[hex]?' · '+s.forts[hex]+'级工事':'')+'</h4>'+g.at(s,hex).map(u=>unitCard(u,u.id===id,'unit',u.side!==ready()||u.done)).join('')
      return html
    }
    const team=defend?p.ids:ids,guards=g.at(s,target)
    const off=defend?p.off:opt
    html+='<h4>'+label(target)+' · 守军 '+guards.length+' 枚'+(s.forts[target]?' · '+s.forts[target]+' 级工事':'')+'</h4>'
    if(defend)html+='<p>攻方 '+team.map(k=>esc(s.units[k].name)).join('、')+'</p>'
    html+='<section class="battle-strip">'
    let canRoll=false
    if(team.length){
      try{
        const r=g.odds(s,team,target,off,defend?opt:{})
        html+='<div class="readout">攻 '+r.attack+' 对防 '+r.defense+'　<b>'+r.column+'</b>　骰点 '+(r.modifier>=0?'+':'')+r.modifier+(r.reasons.length?'<br>'+esc(r.reasons.join('，')):'')+'</div>'
        if(defend)html+=modifiers(guards.map(u=>u.id),target,true)
        html+=forecast(r,team,off)
        canRoll=true
      }catch(e){html+='<div class="readout">'+esc(e.message)+'</div>'}
    }
    html+='<div class="options">'+btn(defend?'abort':'clear',defend?'取消交战':'重选目标')+btn(defend?'defend':'attack',defend?'掷骰裁决':'交给守方确认','primary',!canRoll)+'</div>'
    html+='</section>'
    if(!defend&&team.length)html+=modifiers(team,target,false)
    if(!defend)html+='<h4>可参战部队 · 已选 '+ids.length+'</h4>'+candidates(target).map(u=>unitCard(u,ids.includes(u.id),'join')).join('')
    return html+'<h4>守军</h4>'+guards.map(u=>unitCard(u,false,'unit',true)).join('')
  }
  function pendingPanel(){
    // lobster-trace: hh.session.retreat
    // lobster-trace: hh.release.resolve
    const p=s.pending
    if(p.kind==='defend')return fightPanel()
    const names={evade:'地方武装提前转移',loss:'分配损失',retreat:'撤退至相邻格',advance:'选择挺进单位',reroll:'工兵协助渡河'}
    let html='<h2>'+g.army[p.side]+' · '+names[p.kind]+'</h2>'
    if(['retreat','evade'].includes(p.kind)&&selection){
      html+='<div class="readout">目的地 · '+label(selection)+'</div><div class="two">'+btn('cancelHex','取消预选')+btn('confirmHex','确认前往 '+selection,'primary')+'</div>'
    }
    if(s.last&&!['reroll','evade'].includes(p.kind)){
      const lc=g.cell(s.last.side,s.last.column,s.last.roll)
      const ld=decodeCrtCell(lc)
      html+='<div class="dice-verdict-box tone-'+ld.tone+'">'+dieFaceSvg(s.last.raw,28)+'<div><b>交战格 '+esc(s.last.to)+' · '+esc(s.last.column)+' · 骰 '+esc(s.last.raw)+(s.last.raw===s.last.roll?'':' → '+esc(s.last.roll))+'</b><small>'+esc(ld.atkText)+' · '+esc(ld.defText)+'（'+esc(s.last.result)+'）</small></div></div>'
    }
    if(p.kind==='reroll'){
      const u=s.units[p.id],dice=p.dice||1,cost=p.cost||0,maxMp=u?.mp??0
      const faces=dice===1
        ?[1,2,3,4,5,6].map(d=>{const ok=d+cost<=maxMp;return {die:d,label:ok?'成功渡河':'渡河受阻',sub:ok?'余力 '+(maxMp-d-cost):'留原格',tone:ok?'good':'bad'}})
        :[2,4,6,8,10,12].map(sum=>{const ok=sum+cost<=maxMp;return {die:Math.ceil(sum/2),label:(sum-1)+'–'+sum,sub:ok?'可过河':'多受阻',tone:ok?'good':'bad'}})
      html+=renderDieGuide({title:'工兵重掷渡河判定（'+dice+'D6）',subtitle:'当前余力 '+maxMp+' · 额外费用 '+cost+' · 目标 ≤ '+(maxMp-cost),faces,footer:'选择「重掷一次」可重新判定，或「停止移动」原地待命。'},esc)
    }
    for(const k of p.options)html+=s.units[k]?unitCard(s.units[k],false,'choose'):btn('choose:'+k,({skip:'结束挺进',stop:'停止移动',retry:'重掷一次'})[k]||'撤至 '+label(k),'next')
    return html
  }
  function fieldPanel(){
    // lobster-trace: hh.field.panel
    const selected=id&&s.units[id]
    let html=''
    if(selected&&selected.side===ready()&&!selected.done){
      const items=g.field.options(s,selected)
      const needsRest=selected.status>0||(!!s.options?.fullRules&&(selected.fatigue??0)>0)
      const canRest=needsRest&&!selected.isolated&&!selected.walked&&!s.broken.includes(selected.formation)&&(!!s.options?.fullRules||!g.zoc(s,g.enemy(selected.side)).has(selected.hex))
      if(items.length||needsRest){
        html+='<section class="field"><h4>'+esc(selected.name)+' · '+selected.hex+'</h4>'
        if(needsRest)html+=btn('rest',selected.status===0&&selected.fatigue>0?'休整（清除疲劳）':'休整一级','next',!canRest)
        for(const item of items)html+=btn(item.type+':'+id+(item.to?':'+item.to:''),esc(item.label),'next')
        html+='</section>'
      }
    }
    if(selected?.type==='militia'&&!selected.done&&!selected.walked&&!g.field.options(s,selected).some(x=>x.type==='flip'))
      html+='<p class="readout">翻面会超过本格堆叠上限，请先移走其他单位。</p>'
    const groups=new Map()
    for(const u of all()){
      if(u.side!==ready())continue
      const role=u.type==='militia'?'民兵':u.type==='hq'?'指挥部':u.type==='engineer'?'工兵':null
      if(!role)continue
      if(!groups.has(role))groups.set(role,[])
      groups.get(role).push(btn('focus:'+u.id,esc(u.name)+' · '+u.hex+(u.type==='militia'?(u.mode==='M'?' 地方武装':' 民团'):'')+(u.done?' · 已动':''),'next'))
    }
    html+='<details class="quick"><summary>定位部队 · 指挥部、工兵与民兵</summary>'
    for(const [role,items] of groups)html+='<h4>'+role+'</h4>'+items.join('')
    return html+'</details>'
  }
  const unused=()=>all().filter(u=>u.side===g.side(s)&&!u.done&&!u.walked).length
  function guide(){
    // lobster-trace: hh.session.guide
    if(s.opening)return '<strong>'+({KMT:'蒋军部署',damage:'第七兵团初损',PLA:'解放军部署'})[s.opening.stage]+'</strong><div>'+(s.opening.stage==='damage'?'逐军选择受损单位。':'可直接确认预设，或点地图和部队卡调整位置。')+'</div>'
    const p=s.pending
    const title=s.outcome?'终局':p?g.army[p.side]+' · '+({defend:'应战',loss:'分配损失',reroll:'渡河重掷',evade:'提前转移',retreat:'撤退',advance:'挺进'})[p.kind]:g.phases[s.phase]
    const move='选择己方部队，再点亮起的格子。'
    const fight=to?'勾选参战部队，核对战比后交给守方。':'选择金框敌格发起进攻，或执行专项行动。'
    const tips=['推进后重置空军点数。','按需空投，再推进检查补给。','增援、补员完成后推进。',s.combat?fight:move,'蒋军第一行动仅限进攻（移动安排在「蒋二」阶段）。'+fight,s.combat?fight:move,'仅可移动或执行专项行动。',s.turn===(s.maxTurns??g.spec.turns)?'核对积分后结算本局。':'推进完成清算并开始下回合。',s.combat?fight:move,s.combat?fight:move]
    const prompt=s.outcome?'打开战报查看积分来源。':p?({defend:'请守方选择支援，再掷骰裁决。',loss:'选择一枚单位承担损失。',reroll:'决定是否使用工兵重掷。',retreat:'点金框格预览撤退位置。',evade:'点金框格预览转移位置。',advance:'选择挺进单位或结束挺进。'})[p.kind]:tips[s.phase]
    return '<strong>'+title+'</strong>'+(s.options.fullRules?'<small>完整规则</small>':'')+(s.options.assembly?'<small>组建完毕</small>':'')+(s.options.airdroppedOrder?'<small>空投手谕</small>':'')+'<div>'+prompt+'</div>'
  }
  function openingPanel(){
    // lobster-trace: hh.opening.handoff
    // lobster-trace: hh.opening.deploy
    // lobster-trace: hh.opening.markers
    const o=s.opening,kmt=o.stage==='KMT',us=all().filter(v=>v.side===o.stage)
    const dice=o.dice.map((n,i)=>['25','64','100','44'][i]+'军 '+n).join(' · ')
    if(o.stage==='damage')return '<h2>第 '+o.due[0]+' 军 · 选一枚减 1 点</h2><p>'+dice+'</p><p>4 及以上受损，148 师除外。还需处理 '+o.due.length+' 个军，点击立即生效。</p>'+
      all().filter(v=>g.setup.eligible(v,o.due[0])).map(v=>unitCard(v,false,'assign')).join('')
    const u=s.units[id],marked=Object.keys(s.control),towns=kmt?[]:g.setup.legalTowns(s)
    const valid=marked.length===15&&marked.every(h=>towns.includes(h))
    let html='<section class="setup">'
    if(u||fortFrom){
      html+='<h3>'+(u?esc(u.name)+' · '+u.hex:'工事 · '+fortFrom)+btn('cancelDeploy','取消选择')+'</h3>'
      html+=to?btn(u?'place:'+id+':'+to:'fort:'+fortFrom+':'+to,'确认调整至 '+label(to),'primary'):'<p>点击目标格。'+(u?'绿色为可选区域，固定位置或工事唯一驻军不可移走。':'限同区蒋军驻守格，已有工事则交换等级。')+'</p>'
      if(u?.type==='militia')html+=btn('face:'+id,'免费翻面 · 当前为'+(u.mode==='M'?'地方武装':'民团'),'next')
      if(u&&g.setup.pool(u))for(const k of s.queue.bengbu){
        const v=s.units[k]
        if(v.formation===u.formation&&v.steps===u.steps)html+=btn('swap:'+id+':'+k,'换入 '+esc(v.name)+' · '+v.steps+' 点','next')
      }
    }else{
      html+=btn('seal',kmt?'确认蒋军部署，判定初损':'确认解放军部署，判定初损','primary',!kmt&&!valid)
      if(kmt)html+='<div class="two">'+btn('assembly','组建完毕 · '+(s.options.assembly?'开':'关'))+btn('order','空投手谕 · '+(s.options.airdroppedOrder?'开':'关'))+'</div>'+
        '<div class="two">'+btn('toggleOpt:fullRules','完整规则 · '+(s.options.fullRules?'开':'关'))+btn('toggleOpt:tacticalOptions','可选战术 · '+(s.options.tacticalOptions?'开':'关'))+'</div>'+
        '<small>组建完毕开启后，蚌埠援军越过两格即移除剩余待援。完整规则开启疲劳值、永动机与双方第三行动。确认后锁定。第 63 军背面数值待核。</small>'
      else html+='<p>蒋军初损骰 · '+dice+'</p><details'+(valid?'':' open')+'><summary>占领标记 '+marked.length+'/15 · 点击调整</summary><p>先取消再替换。敌控制区内须有己军。</p><div class="options">'+[...new Set([...marked,...towns])].map(h=>btn('mark:'+h,(marked.includes(h)?towns.includes(h)?'✓ ':'移除 ':'')+label(h),'',!marked.includes(h)&&marked.length>=15)).join('')+'</div></details>'
    }
    html+='<h3>'+label(hex)+' · 驻军</h3>'+g.at(s,hex).map(v=>unitCard(v,id===v.id,'unit',v.side!==o.stage)).join('')
    if(kmt&&s.forts[hex])html+=btn('pickFort:'+hex,'调整 '+s.forts[hex]+' 级工事','next')
    if(!kmt&&(towns.includes(hex)||marked.includes(hex)))html+=btn('mark:'+hex,marked.includes(hex)?'移除占领标记':'添加占领标记','next')
    return html+'<details><summary>定位部队 · '+us.length+' 枚</summary>'+us.map(v=>btn('focus:'+v.id,v.hex+' · '+esc((formName(v)!=='直属'?formName(v)+' ':'')+v.name),'next')).join('')+'</details></section>'
  }
  function reservePanel(){
    // lobster-trace: hh.preflight.attack
    // lobster-trace: hh.preflight.promote
    const waves=g.full.reserves(s),battles=new Map()
    let entries='',rest=''
    for(const w of waves){
      const available=w.ids.filter(k=>!s.reserveUsed?.includes(k))
      if(!available.length)continue
      const target=w.hexes.includes(hex)?hex:w.hexes[0]
      const enemy=h=>g.at(s,h).some(v=>v.side!==w.side)
      if(s.options.reinforceCombat){
        for(const h of w.hexes.filter(enemy)){
          if(!battles.has(h))battles.set(h,[])
          battles.get(h).push(...available)
        }
        if(s.options.fullRules)for(const k of available){
          const v=s.units[k]
          if(v.status||v.fatigue)rest+=btn('reserveRest:'+k,'场外休整 · '+esc(v.name),'next')
        }
      }
      entries+='<details class="quick"><summary>'+esc(w.label)+' · '+available.length+' 枚 → '+target+'</summary>'+
        (w.hexes.length>1?'<p>点地图选择增援格 · '+w.hexes.join('、')+'</p>':'')+
        (enemy(target)?'<p>敌军占领，无法直接入场。</p>':'')+
        available.map(k=>{
          const fullHex=!enemy(target)&&!g.capacity(s,target,[s.units[k]])
          return btn('wave:'+w.key+':'+k,esc(s.units[k].name)+' → '+target+(fullHex?'（堆叠已满）':''),'next',enemy(target)||fullHex)
        }).join('')+'</details>'
    }
    let fights=''
    for(const [h,team] of battles){
      const picks=opt.reserveHex===h?opt.reserveIds:[]
      const stack=picks.map(k=>s.units[k])
      const small=stack.filter(v=>v.small).length
      const power=stack.reduce((n,v)=>n+(v.small?0:v.steps),0)
      fights+='<section class="field"><h3>增援战斗 · '+label(h)+'</h3><p>守军 · '+g.at(s,h).map(v=>esc(v.name)).join('、')+'</p>'+
        '<p>选定进攻部队 · 兵力 '+power+'/6 · 小单位 '+small+'/3</p>'+
        btn('reserveFight:'+h,'确认进攻 '+h+'（'+stack.length+' 枚）','primary',!stack.length||small>3||power>6)+
        team.map(k=>btn('reservePick:'+h+':'+k,(picks.includes(k)?'✓ ':'')+esc(s.units[k].name)+' · 攻 '+s.units[k].attack+' · '+(s.units[k].small?'小单位':'兵 '+s.units[k].steps),'next')).join('')+'</section>'
    }
    const promotions=g.full.promotionPairs(s).map(({m,t})=>btn('promote:'+m.id+':'+t.id,
      '荣升主力 · '+m.hex+' · '+esc(m.name)+' → '+esc(t.name)+'（耗 1 点）','next')).join('')
    return fights+promotions+rest+entries
  }
  function renderSidebar(){
    // lobster-trace: hh.session.order
    // lobster-trace: hh.fullrules.ui
    if(s.opening)return openingPanel()
    if(s.outcome)return renderOutcome()
    if(s.pending)return pendingPanel()
    let html='<div class="two">'+([3,5,8,9].includes(s.phase)&&!s.combat?btn('combat','转入战斗'):'')+btn('next',g.side(s)?'结束行动 →':s.phase===2&&opponent.isActive()?'完成本方增援 →':s.phase===7&&s.turn>=(s.maxTurns??g.spec.turns)?'结算胜负':'推进至下一阶段 →','primary')+'</div>'
    if(g.side(s)&&!to&&!id){
      const freeCount=commands.free().length
      if(s.phase!==6||freeCount>0){
        html+='<div class="two">'+(freeCount>0?btn('nextFree','下一未动部队（'+freeCount+'）','next'):'')+(s.phase!==6?btn('strikeList',opt.strikes?'收起可攻部队':'筛选可攻部队','next'):'')+'</div>'
      }
      if(opt.strikes&&s.phase!==6){
        const us=commands.strikes()
        html+='<h4>可攻部队 · '+us.length+'</h4>'+us.map(u=>unitCard(u,false,'focus')).join('')
      }
    }
    if(fighting()&&g.side(s))return html+(to?'':fieldPanel())+fightPanel()
    if(canBox())html+=btn('box',opt.box?'拖框或点格 · 取消框选':opt.area?'重新框选':'框选部队','next')
    if(opt.box)return html+'<p>拖动选框覆盖己方棋格中心。Shift 点格增减整叠。</p>'
    if(s.options.assembly===undefined&&s.turn===1&&s.phase===0)html+='<section class="field">'+btn('order','空投手谕 · '+(s.options.airdroppedOrder?'已启用，点击关闭':'未启用，点击开启'),'next')+
      '<small>历史选项 · 推进后锁定。第二或第十三兵团邻接碾庄集，每回合末蒋军得 2 分。终局每点清算给解放军 1 分，免掷清算骰。</small></section>'
    if(s.turn===1&&!s.opening)html+='<details class="quick"'+(optsOpen?' open':'')+'><summary>完整规则与可选条款</summary><div class="options">'+
      [['fullRules','完整规则(疲劳/第三行动)'],['tacticalOptions','可选战术(夜袭/肉搏/梯次)'],['coordination','协同'],['maintainTraffic','维护交通'],['xuzhouTransfer','徐剿物资转配'],['tankReplenish','坦克大队补充'],['marchingChaos','行军混乱'],['reinforceCombat','增援战斗']].map(([k,t])=>btn('toggleOpt:'+k,t+' · '+(s.options[k]?'开':'关'))).join('')+
      '</div></details>'
    if(g.spec.family==='early'&&s.turn===1)html+='<section class="field">'+btn('toggleOpt:partyAssets','党产物资 · '+(s.options.partyAssets?'开':'关'),'next')+
      (g.spec.stalemate==='shorten5'?btn('toggleOpt:campaignStalemate','战役僵持 · '+(s.options.campaignStalemate?'开':'关'),'next'):'')+
      (g.spec.stalemate==='truce4'?btn('toggleOpt:strategicStalemate','战略僵持 · '+(s.options.strategicStalemate?'开':'关'),'next'):'')+
      btn('toggleOpt:assembly','组建完毕 · '+(s.options.assembly?'开':'关'),'next')+'</section>'
    if(s.phase===0&&s.turn===1&&s.options.assembly!==undefined&&g.spec.hasOpening)html+='<p>'+esc(s.log.find(t=>t.includes('初设完成'))?.split('｜ ').pop()||'')+'</p>'
    if(s.phase===0)html+='<h2>准备阶段</h2><p>推进后掷骰重置空军点数（11/1月 2D6，12月 1D6）。'+esc(g.spec.victoryText)+'</p>'+
      (g.spec.stalemate==='truce4'&&s.options.strategicStalemate?'<div class="two">'+btn('truce:PLA','解放军休战 · '+(s.truceVotes?.PLA?'是':'否'))+btn('truce:KMT','蒋军休战 · '+(s.truceVotes?.KMT?'是':'否'))+'</div>':'')
    if(s.phase===1){
      html+='<h2>后勤补给</h2><p>可先空投或派出独立运输支队，再推进以裁决双方孤立状态。</p>'
      html+=renderDieGuide({
        title:'后勤判定速览（1D6）',
        subtitle:'点击下方对应按钮直接掷骰；敌控区内空投耗 2 点空军，否则 1 点。',
        faces:[1,2,3,4,5,6].map(d=>({die:d,label:d===6?'空投/运输成':d>=4?'仅运输成':'均失败',sub:d===6?'补给+1':d>=4?'临时补给':'无效果',tone:d===6?'good':d>=4?'mix':'bad'})),
        footer:'空投：仅 6 点成功（16.7%） · 独立运输支队：4–6 点成功（50%，每回合限 1 次）',
      },esc)
      if(hex&&g.at(s,hex).some(u=>u.side==='KMT'))html+=btn('transport:'+hex,'独立运输支队 · '+label(hex),'next',!!s.transportUsed)
      for(const f of Object.keys(s.supplyMax)){
        if(!all().some(u=>u.type==='hq'&&u.formation===f))continue
        html+=btn('airdrop:'+f,'空投 '+f+'（余 '+(s.supply[f]??0)+'/'+s.supplyMax[f]+'）','next',s.air<1||s.supply[f]>=s.supplyMax[f])
        if(s.options.xuzhouTransfer&&f!=='徐州剿总')html+=btn('transferSupply:'+f,'徐剿转配 1 点 → '+f,'next',!g.full.canTransferSupply(s,f,1))
      }
    }
    if(s.phase===2){
      const ct=s.date?.campaignTurn??s.turn
      html+='<h2>增援与补员</h2><p>'+(s.queue.reinforcement296.length?'推进时按日历判定第 296 师。':'')+'蚌埠待援 '+s.queue.bengbu.length+' 枚。</p>'
      html+=reservePanel()
      if(ct===2&&!s.earlyFlankUsed&&(g.pack.earlyFlankEligible??[]).length)html+='<div class="two">'+btn('earlyFlank:中野二纵','二纵提前急进(疲惫)')+btn('earlyFlank:中野六纵','六纵提前急进(疲惫)')+'</div>'
      for(const u of g.list(s).filter(u=>u.type==='militia'&&!u.hex&&(u.returnTurn||!u.steps))){
        html+='<h4>'+esc(u.name)+' · '+(u.returnTurn?'第 '+u.returnTurn+' 回合免费增援':'重建需 1 补员')+'</h4>'
        if(u.returnTurn>s.turn)continue
        html+='<p>全图查看红框补给源，选格后确认。</p>'+btn('rebuild:'+u.id+':'+hex,'在 '+hex+' 入场','next',!g.field.canReturn(s,u,hex))
      }
      for(const u of all().filter(x=>x.side==='PLA'&&x.type==='infantry'&&x.steps<x.maxSteps))html+=btn('repair:'+u.id,'补员 '+(formName(u)!=='直属'?esc(formName(u))+' · ':'')+esc(u.name)+' · '+u.hex+'（耗 2 点）','next',s.replacements<2)
      const pickHq=(side,reorgUnit)=>{
        const hqs=all().filter(u=>u.side===side&&u.type==='hq').sort((a,b)=>(b.hex===hex?1:0)-(a.hex===hex?1:0))
        if(!hqs.length)return null
        const ok=hqs.find(u=>g.capacity(s,u.hex,[reorgUnit]))
        return {hq:ok||hqs[0],ok:!!ok}
      }
      const plaReorg=g.list(s).filter(u=>!u.hex&&u.side==='PLA'&&u.setup.formation==='整编')
      const plaPick=plaReorg.length?pickHq('PLA',plaReorg[0]):null
      if(plaPick)html+=btn('reorg:'+plaReorg[0].id+':'+plaPick.hq.id,'整编旅入场 · '+esc(plaReorg[0].name)+' → '+plaPick.hq.hex+'（耗 2 补员）'+(plaPick.ok?'':'（堆叠已满）'),'next',s.replacements<2||!plaPick.ok)
      const kmtReady=(s.kmtReorgReady??[]).some(e=>e.availableTurn<=s.turn)
      const kmtReorg=g.list(s).filter(u=>!u.hex&&u.side==='KMT'&&u.setup.formation==='整编')
      const kmtPick=kmtReady&&kmtReorg.length?pickHq('KMT',kmtReorg[0]):null
      if(kmtPick)html+=btn('reorg:'+kmtReorg[0].id+':'+kmtPick.hq.id,'整编师入场 · '+esc(kmtReorg[0].name)+' → '+kmtPick.hq.hex+(kmtPick.ok?'':'（堆叠已满）'),'next',!kmtPick.ok)
      if(s.options.tankReplenish&&(s.tankTrack??[]).some(x=>x.pos===0))html+=btn('restoreTank','恢复解放军坦克大队','next')
    }
    if(g.side(s))html+='<h2>'+g.army[ready()]+'移动</h2><p>选择己方单位，再点亮起的格子预览路线。橙色格需要掷骰渡河。</p>'
    if(g.side(s))html+=fieldPanel()
    if(id&&s.options.fullRules)html+=btn('slow',slow?'切回正常行军':'缓速行军（移 2 · 免疲劳）','next')
    if(id&&s.phase===6){
      html+=btn('rail',rail?'切回普通移动':'铁路运输 · 余 '+s.rail+' 点','next')
      if(s.events.huaiheRetreat)html+=btn('exitBoard:'+id,'转进淮河脱离战场','next')
    }
    if(opt.area){
      const validCount=Object.values(ranges).filter(r=>r.groupOk!==false).length
      if(!to)return html+'<h3>区域 · '+opt.area.length+' 枚 · 领队 '+hex+'</h3>'+
        btn('rally',opt.rally?'切换为保持队形':'切换为同格集结','next')+
        '<p>'+(validCount?'全队共同可达：<b>'+validCount+' 格</b>（仅全队可达位置标绿）。':'<b>全队无共同可达格</b>，请切换队形/集结、移动方式或移除受限单位。')+' Shift 点格增减整叠，点下列单位移出名单。撤销仅回退最后一枚。</p>'+
        opt.area.map((k,i)=>btn('remove:'+k,(i?'':'领队 · ')+esc(s.units[k].name)+' · '+s.units[k].hex+' · 移 '+s.units[k].mp+'　移除','next')).join('')
      return html+'<h3>区域移动 · '+opt.area.length+' 枚</h3><div class="readout">'+
        (areaPlan.error?esc(areaPlan.error):areaPlan.lines.map(esc).join('<br>'))+'</div>'+
        btn('clear','取消')+btn('move','确认移动 '+opt.area.length+' 枚','primary',!!areaPlan.error)
    }
    if(id&&g.side(s)&&!to){
      const mates=g.at(s,hex).filter(v=>v.id!==id&&v.side===ready()&&!v.done)
      const validCount=opt.members?.length?Object.values(ranges).filter(r=>r.groupOk!==false).length:null
      if(mates.length)html+='<div class="field"><b>同行编组 · '+(1+(opt.members?.length||0))+' 枚</b>'+
        (validCount!==null?'<small>'+(validCount?'全队共同可达：<b>'+validCount+' 格</b>（仅共同可达位置标绿）':'<b>全队无共同可达格</b>，请拆分编组或移除受限单位')+'</small>':'')+
        mates.map(v=>btn('group:'+v.id,(opt.members?.includes(v.id)?'✓ ':'＋ ')+esc(v.name)+' · 移 '+v.mp,'next')).join('')+
        '<small>依次走同一路线，含渡河判定须逐枚移动。撤销只回退最后一枚。</small></div>'
    }
    if(id&&ranges[to]){
      const r=ranges[to]
      const blocked=r.groupOk===false
      html+='<div class="readout">'+(opt.members?.length?'编组 '+(opt.members.length+1)+' 枚 · ':'')+[s.units[id].hex,...r.path].join(' → ')+' · '+(rail?'铁路运输':r.dice?r.dice+'D6 判定':'费用 '+r.cost)+(blocked?'<br>⚠ 全队不可达：'+esc(r.groupError):'')+'</div>'
      if(!rail&&r.dice){
        const u=s.units[id],maxMp=u?.mp??0,cost=r.cost||0
        let wins=0
        if(r.dice===1){
          const faces=[1,2,3,4,5,6].map(d=>{const ok=d+cost<=maxMp;if(ok)wins++;return {die:d,label:ok?'成功渡河':'受阻停步',sub:ok?'余力 '+(maxMp-d-cost):'留原格',tone:ok?'good':'bad'}})
          html+=renderDieGuide({title:'渡河掷骰预览（1D6 ≤ '+(maxMp-cost)+'）',subtitle:'成功率 '+Math.round(wins*100/6)+'%（'+wins+'/6）',faces,footer:'渡河失败将消耗剩余移动力留在原格（有工兵时可选择重掷）。'},esc)
        }else{
          for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)if(a+b+cost<=maxMp)wins++
          const faces=[2,4,6,8,10,12].map(sum=>{const ok=sum+cost<=maxMp;return {die:Math.ceil(sum/2),label:'和 '+(sum-1)+'–'+sum,sub:ok?'成功':'受阻',tone:ok?'good':'bad'}})
          html+=renderDieGuide({title:'重装渡河预览（2D6 ≤ '+(maxMp-cost)+'）',subtitle:'精确成功率 '+(wins*100/36).toFixed(1)+'%（'+wins+'/36）',faces,footer:'掷出两枚骰子之和加额外费用 ≤ 当前余力方可通过。'},esc)
        }
      }
      html+='<div class="options">'+btn('clear','取消')+btn('move','确认移动','primary',blocked)+'</div>'
    }
    if(hex){
      const info=g.selectHex(s,hex)
      html+='<h4>'+label(hex)+(map[hex].town?' · '+g.army[info.control]+'控制'+(campaignData.peripheralTowns.includes(hex)?' · 边缘不计分':''):'')+(info.fort?' · '+info.fort+'级工事':'')+'</h4>'
      for(const u of info.units){
        html+=unitCard(u,u.id===id,'unit',!g.side(s)||u.side!==ready()||u.done)

      }
    }
    return html
  }
  const setHtml=(el,html)=>{if(el&&el.innerHTML!==html)el.innerHTML=html}
  const setCursor=c=>{if(c!==lastCursor){board.style.cursor=c;lastCursor=c}}
  let rangeCacheKey='',lastRangeState=null,cachedRanges={},lastCursor='',lastLoc='',lastVb=''
  let boardMetrics={w:900,h:650,left:0,top:0,ok:false},vbState={x:0,y:0,w:900,h:650,scale:1},rafView=0
  const refreshMetrics=()=>{
    boardMetrics.w=board.clientWidth||900
    boardMetrics.h=board.clientHeight||650
    const r=board.getBoundingClientRect?.()
    if(r&&r.width>0&&r.height>0){boardMetrics.left=r.left||0;boardMetrics.top=r.top||0;boardMetrics.w=r.width;boardMetrics.h=r.height;boardMetrics.ok=true}
    else boardMetrics.ok=false
  }
  const flushView=()=>{
    rafView=0
    const bw=board.clientWidth||boardMetrics.w,bh=board.clientHeight||boardMetrics.h
    if(fitAll)zoom=Math.min(bw/4380,bh/2642)/Math.min(bw/900,bh/650)*.99
    const scale=Math.min(bw/900,bh/650)*zoom
    const w=bw/scale,h=bh/scale
    center[0]=Math.max(0,Math.min(4380,center[0]));center[1]=Math.max(0,Math.min(2642,center[1]))
    const x=center[0]-w/2,y=center[1]-h/2
    vbState={x,y,w,h,scale}
    atlas.view(x,y,w,h,scale)
    const vb=x+' '+y+' '+w+' '+h
    if(vb!==lastVb){board.setAttribute('viewBox',vb);lastVb=vb}
    quick.position(center[0],center[1],scale)
    return scale
  }
  const scheduleView=()=>{
    if(typeof requestAnimationFrame!=='function'){flushView();return}
    if(!rafView)rafView=requestAnimationFrame(flushView)
  }
  function render(){
    note('')
    setHtml($('guide'),guide())
    document.body.classList.toggle('blue',ready()==='KMT')
    $('round').textContent='第 '+s.turn+'/'+(s.maxTurns??g.spec.turns)+' 回合 · '+s.date.month+s.date.days
    if(s.opening)$('round').textContent='开局 · '+g.army[ready()]
    const locTxt=label(hex);if(locTxt!==lastLoc){$('loc').textContent=locTxt;lastLoc=locTxt}
    const order=s.options.fullRules?[0,1,2,3,4,5,6,8,9,7]:[0,1,2,3,4,5,6,7]
    const shortMap={0:'准备',1:'后勤',2:'增援',3:'解一',4:'蒋一',5:'解二',6:'蒋二',7:'结束',8:'解三',9:'蒋三'}
    const curIdx=order.indexOf(s.phase)
    setHtml($('steps'),s.opening?['蒋军部署','初损','解放军部署'].map((t,i)=>'<li class="'+(s.opening.stage===['KMT','damage','PLA'][i]?'current':'')+'">'+t+'</li>').join(''):order.map((p,i)=>'<li class="'+(s.phase===p?'current':'')+'">'+(i<curIdx?'✓ ':'')+shortMap[p]+'</li>').join(''))
    setHtml($('supply'),'<span>解 VP <b>'+s.vp.PLA+'</b></span><span>蒋 VP <b>'+s.vp.KMT+'</b></span><span>清算 <b>'+s.liquidation+'</b></span>'+
      '<span>空军 <b>'+s.air+'</b></span><span>补员 <b>'+s.replacements+'</b></span><span>骰次 <b>'+s.cursor+'</b></span>')
    const rKey=s.rev+'|'+(id||'')+'|'+(rail?1:0)+'|'+(slow?1:0)+'|'+(opt.members?.join(',')||'')+'|'+(opt.area?.join(',')||'')+'|'+(opt.rally?1:0)+'|'+(s.phase)+'|'+(s.combat?1:0)+'|'+(s.pending?s.pending.kind:'')
    if(s!==lastRangeState||rKey!==rangeCacheKey){
      lastRangeState=s
      rangeCacheKey=rKey
      let nextRanges=id&&g.side(s)&&!fighting()?g.routes(s,id,rail,slow):{}
      if(opt.area?.length)nextRanges=filterAreaRanges(g,s,map,opt.area,nextRanges,opt.rally,rail,slow)
      else if(opt.members?.length)nextRanges=filterGroupRanges(g,s,id,opt.members,nextRanges,rail,slow)
      cachedRanges=nextRanges
    }
    ranges=cachedRanges
    areaPlan=opt.area&&to?{before:s,to,...(ranges[to]?.areaPlan||planAreaMarch(g,s,opt.area,to,opt.rally,rail,slow))}:null
    quick.start()
    $('action').innerHTML=renderSidebar()
    setHtml($('log'),s.log.length?s.log.slice(-6).reverse().map(t=>'<div class="entry">'+esc(t)+'</div>').join(''):'请按顶栏阶段推进'+esc(g.spec.title)+'。')
    $('saveState').textContent=saved
    $('saveState').classList.toggle('warn',warn)
    draw()
    updateFocus()
    quick.show({s,g,id,hex,to,selection,fortFrom,ids,mode:focusMode(),opt,ranges,rail,slow,areaPlan,cpu:opponent.isCpuTurn(),focused:pickedState===s,combat:fighting(),sites,targets})
  }
  const pts='60,0 30,52 -30,52 -60,0 -30,-52 30,-52'
  const poly=(h,stroke,fill,w=2)=>'<polygon transform="translate('+map[h].x+' '+map[h].y+')" points="'+pts+'" stroke="'+stroke+'" fill="'+fill+'" stroke-width="'+w+'"/>'
  function focusDecision(){
    // lobster-trace: hh.session.retreat
    const p=s.pending
    if(!p)return
    const h=p.to||s.units[p.id]?.hex||s.battle?.to||s.last?.to
    if(map[h]){center=[map[h].x,map[h].y];fitAll=false;zoom=1.1}
  }
  function locate(value){
    // lobster-trace: hh.session.locate
    const q=value.trim()
    const found=Object.keys(map).filter(h=>h===q||q&&map[h].name===q)
    if(found.length!==1){
      $('findStatus').textContent=found.length?'重名地点，请输入格号':'未找到，请输入四位格号或地名'
      return
    }
    playback.manual();pin=found[0];center=[map[pin].x,map[pin].y];fitAll=false;zoom=1.3
    $('findStatus').textContent=label(pin)
    $('loc').textContent=label(pin)
    if(!focusMode()&&!id&&!s.outcome){hex=pin;render()}
    else draw()
  }
  $('finder').onsubmit=e=>{e.preventDefault();locate($('query').value)}
  $('query').oninput=()=>{pin=null;$('findStatus').textContent='';draw()}
  const atlas=createAtlas({$,map,poly,color,esc,peripheral:campaignData.peripheralTowns,refresh:draw,
    jump:(x,y)=>{playback.manual();center=[x,y];fitAll=false;zoom=Math.max(.85,zoom);view()}})
  function view(){
    // lobster-trace: hh.session.zoom
    return flushView()
  }
  function draw(){
    atlas.draw(g,s,id,hex,ranges)
    view()
    const byHex=new Map()
    for(const u of all()){
      let arr=byHex.get(u.hex)
      if(!arr){arr=[];byHex.set(u.hex,arr)}
      arr.push(u)
    }
    let layer=''
    sites.clear();occupied.clear();targets.clear()
    if(s.opening){
      if(id)for(const h of g.setup.sites(s,s.units[id]))sites.add(h)
      if(fortFrom)for(const h of Object.keys(map))if(h!==fortFrom&&(g.dist('2310',fortFrom)===1?g.dist('2310',h)===1:g.dist('2910',h)<=1)&&(byHex.get(h)||[]).some(v=>v.side==='KMT'))sites.add(h)
      for(const h of sites)layer+=poly(h,'#2a7467','#68b59655',3)
      for(const h of Object.keys(s.control))layer+=poly(h,'#a33326','#a3332622',5)
      if(to)layer+=poly(to,'#d99000','#ffcc6633',6)
    }
    if(s.phase===2&&g.list(s).some(u=>u.type==='militia'&&!u.hex&&(u.returnTurn||!u.steps)))
      for(const h of Object.keys(map))if(map[h].source)layer+=poly(h,'#a33326','#e0966444',3)
    if(zones)for(const f of ['PLA','KMT'])for(const h of g.zoc(s,f))layer+=poly(h,color(f),color(f)+'22',1.5)
    for(const [h,r] of Object.entries(ranges)){
      if(r.groupOk===false)continue
      layer+=poly(h,r.dice?'#ac7226':'#2a7467',r.dice?'#dea24344':'#68b59655',2)
    }
    for(const [h,lvl] of Object.entries(s.forts))layer+=poly(h,'#6b552a','none',3)+'<text class="badge-fort" x="'+(map[h].x+24)+'" y="'+(map[h].y-22)+'" fill="#4e3410">工'+lvl+'</text>'
    for(const [h,us] of byHex){
      const a=map[h],ink=color(us[0].side)
      occupied.add(h)
      if(!s.pending&&!to&&fighting()&&g.side(s)&&us[0].side!==ready()&&candidates(h).length)targets.add(h)
      if(s.pending?s.pending.to===h:h===hex||h===to||us.some(u=>ids.includes(u.id)||opt.area?.includes(u.id))||targets.has(h))layer+=poly(h,'#c88400','#ffd86d35',4)
      layer+='<g transform="translate('+a.x+' '+a.y+')" data-h="'+h+'">'+
        (us.length>1?'<rect x="-22" y="-31" width="50" height="50" rx="4" fill="#d8cca8" stroke="'+ink+'" stroke-width="1.6"/>':'')+
        '<rect x="-27" y="-27" width="54" height="54" rx="5" fill="#1a1c1f20" stroke="'+ink+'" stroke-width="2.6"/>'+
        '<g opacity="'+(us.every(u=>u.done)?.64:1)+'">'+thumb(us.find(u=>u.id===id||ids.includes(u.id))||us[0],true)+'</g>'+
        (us.length>1?'<circle cx="24" cy="-22" r="12" fill="'+ink+'" stroke="white"/><text x="24" y="-17" text-anchor="middle" font-size="14" font-weight="bold" fill="white">'+us.length+'</text>':'')+
        '<rect x="-22" y="24" width="44" height="14" rx="2" fill="'+ink+'"/><text y="35" text-anchor="middle" font-size="11" fill="#fff">'+h+'</text></g>'
    }
    if(['retreat','evade'].includes(s.pending?.kind))for(const h of s.pending.options)layer+=poly(h,'#bb820c','#ffca4b55',4)
    if(selection)layer+=poly(selection,'#155c50','#31968055',7)
    if(pin)layer+='<circle class="pin-ring" cx="'+map[pin].x+'" cy="'+map[pin].y+'" r="46"/>'
    if(opt.area){
      for(const h of new Set(opt.area.map(k=>s.units[k].hex))){
        const a=map[h],n=opt.area.filter(k=>s.units[k].hex===h).length
        layer+='<g transform="translate('+a.x+' '+(a.y-39)+')"><rect x="-32" y="-11" width="64" height="21" rx="5" fill="#164e46"/><text y="5" text-anchor="middle" fill="#fff3cc" font-size="13" font-weight="bold">'+(h===hex?'领队 ':'已选 ')+n+'</text></g>'
      }
      for(const [k,path] of Object.entries(areaPlan?.paths||{})){
        layer+=poly(path.at(-1),'#175b52','#1f947644',5)
        layer+='<polyline fill="none" stroke="#215547" stroke-width="5" stroke-dasharray="9 6" points="'+[s.units[k].hex,...path].map(h=>map[h].x+','+map[h].y).join(' ')+'"/>'
      }
    }else if(to&&ranges[to])layer+='<polyline fill="none" stroke="#215547" stroke-width="5" stroke-dasharray="9 6" points="'+[hex,...ranges[to].path].map(h=>map[h].x+','+map[h].y).join(' ')+'"/>'
    setHtml($('overlay'),layer)
    try{sceneDecor?.draw(s,entSettings)}catch{}
  }
  function selectMapHex(h){
    // lobster-trace: hh.session.retreat
    // lobster-trace: hh.sound.cues
    if(opponent.isCpuTurn())return
    if(mapCursor(h)==='not-allowed'){
      note('当前指令不能选择此格。请先完成或取消当前选择。')
      return
    }
    if(s.outcome)return
    pickedState=s
    if(h===to&&focusMode()==='route'&&ranges[h]&&!rail&&!ranges[h].dice&&!opt.members?.length&&!opt.area){
      runAction('move');return
    }
    playSound('pick')
    if(s.opening){
      if(id||fortFrom)to=h
      else hex=h
      render();$('panel').scrollTop=0;return
    }
    if(['retreat','evade'].includes(s.pending?.kind)){
      if(s.pending.options.includes(h)){selection=h;render();$('panel').scrollTop=0}
      return
    }
    if(s.pending||s.outcome)return
    if(fighting()&&g.side(s)){
      if(g.at(s,h).some(u=>u.side!==ready())&&candidates(h).length){selectTarget(h);return}
      hex=h;id=g.at(s,h).find(u=>u.side===ready()&&!u.done)?.id??null;render();return
    }
    if(id&&ranges[h]){to=h;render();return}
    hex=h;to=null;ids=[]
    const us=g.at(s,h)
    id=!fighting()&&g.side(s)?(us.find(u=>u.side===ready()&&!u.done)?.id??null):null
    $('loc').textContent=label(h)
    render()
  }
  $('action').onclick=e=>{
    if(opponent.isCpuTurn())return
    const key=e.target.closest('[data-action]')?.dataset.action;if(!key)return
    if(!e.target.closest('[data-action]').disabled)runAction(key)
  }
  function runAction(key){
    if(opponent.isCpuTurn()||!quick.has(key)||!permitted(key))return
    const [cmd,k,dest]=key.split(':')
    if(['unit','focus','join','target','reservePick','pickFort'].includes(cmd))playSound('pick')
    if(cmd==='review')return review.open()
    if(cmd==='openCareer')return entPanels?.openView('career')
    if(cmd==='openFilm')return entPanels?.openView('film')
    if(cmd==='strikeList'){opt.strikes=!opt.strikes;render();return}
    if(cmd==='nextFree'){
      const us=commands.free()
      if(!us.length){note('没有未行动部队');return}
      const u=us[(us.findIndex(v=>v.id===id)+1)%us.length]
      id=u.id;hex=u.hex;rail=slow=false;opt={};ids=[];center=[map[hex].x,map[hex].y];fitAll=false;zoom=Math.max(1,zoom)
      render();$('panel').scrollTop=0;return
    }
    if(cmd==='box'){opt.box=!opt.box;render();return}
    if(cmd==='remove'){setArea(opt.area.filter(v=>v!==k));return}
    if(cmd==='rally'){opt.rally=!opt.rally;render();return}
    if(cmd==='group'){
      const members=opt.members||[]
      opt.members=members.includes(k)?members.filter(q=>q!==k):[...members,k]
      render();return
    }
    if(cmd==='seal'){
      const kmtSeal=ready()==='KMT'
      const guide=renderDieGuide(kmtSeal
        ?{title:'第七兵团初损判定（4 个军各掷 1D6）',faces:[1,2,3,4,5,6].map(d=>({die:d,label:d<=3?'无损失':'损 1 步',sub:d<=3?'安全':'自选受损',tone:d<=3?'good':'bad'})),footer:'无损 50% · 受损 50%（第 148 师免受初损）'}
        :{title:'解放军邻敌初损判定（1D6）',faces:[1,2,3,4,5,6].map(d=>({die:d,label:d===1?'损 1 步':'无损失',sub:d===1?'优先邻敌':'安全',tone:d===1?'bad':'good'})),footer:'掷出 1 受损（16.7%），最多损失 4 步；掷骰后无法撤销。'},esc)
      modal('<h2>确认部署？</h2>'+guide+'<p>确认后立即掷骰，掷骰后无法撤销。</p>',()=>act('seal'));return
    }
    if(cmd==='assembly'){act(cmd);return}
    if(['clear','cancelHex','cancelDeploy','abort'].includes(cmd)){cancelAction();return}
    if(cmd==='pickFort'){id=to=null;fortFrom=k||null;render();return}
    if(['assign','place','mark','swap','face','fort'].includes(cmd)){act(cmd,{id:k,from:k,with:dest,to:cmd==='mark'?k:dest});return}
    if(cmd==='unit'||cmd==='focus'){opt.members=[];fortFrom=null;if(s.opening)$('panel').scrollTop=0}
    if(cmd==='order'){act('order');return}
    if(cmd==='toggleOpt'){optsOpen=true;act('toggleOption',{key:k});return}
    if(cmd==='transport'){act('transport',{hex:k});return}
    if(cmd==='wave'){
      const w=g.full.reserves(s).find(v=>v.key===k)
      if(w)act('wave',{key:k,id:dest,hex:w.hexes.includes(hex)?hex:w.hexes[0]})
      return
    }
    if(cmd==='reservePick'){
      const picks=opt.reserveHex===k?opt.reserveIds:[]
      opt={reserveHex:k,reserveIds:picks.includes(dest)?picks.filter(q=>q!==dest):[...picks,dest]}
      render();return
    }
    if(cmd==='reserveFight'){
      const team=opt.reserveIds.slice()
      modal('<h2>进攻 '+label(k)+'？</h2><p>'+team.map(q=>esc(s.units[q].name)).join('、')+'</p><p>掷骰后不可撤销。未清空敌军时，幸存单位留待下回合再进场。</p>',()=>act('reinforceCombat',{to:k,ids:team}));return
    }
    if(cmd==='reserveRest'){act('reserveRest',{id:k});return}
    if(cmd==='promote'){
      modal('<h2>确认荣升主力？</h2><p>消耗 1 点补员，移除 '+esc(s.units[k].name)+'，使 '+esc(s.units[dest].name)+' 恢复 1 级兵力。</p>',()=>act('promote',{militiaId:k,targetId:dest}));return
    }
    if(cmd==='earlyFlank'){act('earlyFlank',{formation:k,hex});return}
    if(cmd==='truce'){act('truce',{side:k});return}
    if(cmd==='exitBoard'){act('exitBoard',{id:k});return}
    if(cmd==='reorg'){act('reorg',{id:k,hqId:dest});return}
    if(cmd==='transferSupply'){act('transferSupply',{formation:k,amount:1});return}
    if(cmd==='restoreTank'){act('restoreTank',{hex});return}
    if(cmd==='slow'){slow=!slow;if(slow&&opt.area)rail=false;to=null;render();return}
    if(cmd==='confirmHex'){if(selection)act('choose',{value:selection});return}
    if(cmd==='focus'){
      hex=s.units[k].hex;id=s.units[k].done?null:k;to=null;slow=rail=false;ids=[]
      fitAll=false;center=[map[hex].x,map[hex].y];zoom=1.1;render()
      $('action').scrollIntoView?.({block:'start'})
      return
    }
    if(['politics','build','demolish','flip','sweep','rebuild'].includes(cmd)){
      const submit=()=>act(cmd,{id:k,to:dest})
      if(cmd==='sweep'){
        const guide=renderDieGuide({
          title:'扫荡民兵判定（1D6）',
          faces:[1,2,3,4,5,6].map(d=>({die:d,label:d===6?'消灭民兵':'未命中',sub:d===6?'移除目标':'无效果',tone:d===6?'good':'bad'})),
          footer:'仅掷出 6 点生效（16.7%）。本单位将放弃本阶段其他行动。',
        },esc)
        modal('<h2>确认扫荡掷骰？</h2><p>'+esc(s.units[k].name)+' → '+esc(s.units[dest].name)+' · '+s.units[dest].hex+'</p>'+guide+'<p>掷骰后不能撤销。</p>',submit)
      }else if(cmd==='politics'){
        const target=s.units[dest]
        let mod=0
        const notes=[]
        if((target.status??0)>0){mod+=1;notes.push('目标疲惫/失能 +1')}
        if(!s.events?.xubengDefeat){const q=target.quality??0;mod-=q;if(q)notes.push('素质 −'+q)}
        const fl=s.forts?.[target.hex]??0
        if(fl===1){mod-=1;notes.push('1级工事 −1')}
        else if(fl>=2){mod-=2;notes.push('2级工事 −2')}
        const pTable=campaignData.tables?.prisoner||[]
        let hitCount=0
        const faces=[1,2,3,4,5,6].map(d=>{
          const fin=Math.max(1,Math.min(7,d+mod))
          const row=pTable[fin-1]?.cells?.['政攻']||{prisoners:0,fatigue:false,code:'0'}
          let label='无效果',sub='无变化',tone='bad'
          if(row.prisoners>0){label='投诚 '+row.prisoners+' 步';sub='补员 +'+row.prisoners;tone='good';hitCount++}
          else if(row.fatigue){label='目标疲惫';sub='状态恶化';tone='mix';hitCount++}
          return {die:d,finalDie:fin,label,sub,tone,rawCode:row.code}
        })
        const guide=renderDieGuide({
          title:'政治攻势判定（查「政攻」列）',
          subtitle:'生效概率 '+(hitCount*100/6).toFixed(1)+'%（'+hitCount+'/6）'+(notes.length?' · '+notes.join('，'):''),
          modText:'总修正 '+(mod>=0?'+':'')+mod,
          faces,
          footer:'此编制本阶段只能移动，政攻限一次。掷骰后不能撤销。',
        },esc)
        modal('<h2>确认政攻掷骰？</h2><p>'+esc(s.units[k].name)+' → '+esc(target.name)+' · '+target.hex+'</p>'+guide,submit)
      }else submit()
      return
    }
    if(cmd==='next'&&g.side(s))modal('<h2>结束当前行动？</h2><p>在场未行动单位 '+unused()+' 枚（含本阶段受限单位）。</p><p>'+commands.free().slice(0,10).map(u=>esc(u.name)+' '+u.hex).join('、')+(unused()>10?' 等':'')+'</p><p>确认后放弃剩余行动。</p>',()=>act('next'))
    else if(cmd==='next'){if(!opponent.passHumanReinforcements())act('next')}
    else if(cmd==='combat')modal('<h2>转入战斗？</h2><p>本阶段不能再移动，已移动编制不可参战。</p>',()=>act('combat'))
    else if(cmd==='rest')act('rest',{id})
    else if(cmd==='rail'){rail=!rail;if(rail&&opt.area)slow=false;to=null;render()}
    else if(cmd==='move')act(rail?'rail':'move',{id,path:ranges[to].path,slow,members:opt.members,area:!!opt.area})
    else if(cmd==='attack')act('attack',{ids,to,...opt,leadId:opt.echelon?ids[0]:null})
    else if(cmd==='defend')act('defend',opt)
    else if(cmd==='choose')act('choose',{value:k})
    else if(cmd==='repair')act('repair',{id:k})
    else if(cmd==='reinforce')act('reinforce',{id:k})
    else if(cmd==='airdrop')act('airdrop',{formation:k})
    else if(cmd==='unit'){slow=rail=false;id=k;hex=s.units[k].hex;to=null;render()}
    else if(cmd==='target')selectTarget(k)
    else if(cmd==='join'){opt={};ids=ids.includes(k)?ids.filter(x=>x!==k):[...ids,k];render()}
  }
  $('action').onchange=e=>{
    if(opponent.isCpuTurn())return
    const el=e.target,key=el.dataset.key
    if(el.id==='town')opt.town=el.value
    else if(['air','nightRaid','melee','echelon'].includes(key))opt[key]=el.checked
    else if(key)opt[key]=[...$('action').querySelectorAll('input[data-key="'+key+'"]:checked')].map(x=>x.value)
    render()
  }
  const coords=e=>{
    if(boardMetrics.ok&&vbState.w>0){
      return {x:vbState.x+(e.clientX-boardMetrics.left)*vbState.w/boardMetrics.w,y:vbState.y+(e.clientY-boardMetrics.top)*vbState.h/boardMetrics.h}
    }
    return new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse())
  }
  const ROW_STEP=60*Math.sqrt(3),INV_SQRT3=1/Math.sqrt(3)
  function hit(e){
    const {x,y}=coords(e)
    const c0=Math.round((x-120)/90)
    const r0=Math.round((y-100)/ROW_STEP+1-(c0%2===0?.5:0))
    for(let dc=-1;dc<=1;dc++){
      const c=c0+dc
      if(c<0||c>46)continue
      const cs=c<10?'0'+c:''+c
      for(let dr=-1;dr<=1;dr++){
        const r=r0+dr
        if(r<1||r>24)continue
        const h=cs+(r<10?'0'+r:''+r)
        const mh=map[h]
        if(!mh)continue
        const a=Math.abs(mh.x-x),b=Math.abs(mh.y-y)
        if(b<=52&&a+b*INV_SQRT3<=60)return h
      }
    }
    return undefined
  }
  board.ondblclick=e=>{
    const h=hit(e)
    if(!h||!g.at(s,h).length)return
    playback.manual();center=[map[h].x,map[h].y];fitAll=false;zoom=Math.max(1.3,zoom);view()
  }
  board.onpointerdown=e=>{
    if((e.button??0)!==0||drag||e.isPrimary===false)return
    commands.hover(null)
    refreshMetrics()
    if(canBox()&&(opt.box||e.shiftKey)){
      drag={box:coords(e),x:e.clientX,y:e.clientY,pointer:e.pointerId,moved:false,sc:vbState.scale}
      board.setPointerCapture(e.pointerId)
      setCursor('crosshair')
      return
    }
    const route=!!(id&&!opponent.isCpuTurn()&&!s.pending&&!s.opening&&Object.keys(ranges).length&&hit(e)===s.units[id].hex)
    drag={route,pointer:e.pointerId,x:e.clientX,y:e.clientY,c:[...center],moved:false,sc:vbState.scale}
    board.setPointerCapture(e.pointerId)
  }
  board.onpointermove=e=>{
    if(!drag){
      hoverHex=hit(e)
      commands.hover(hoverHex,e)
      setCursor(e.shiftKey&&canBox()?'crosshair':mapCursor(hoverHex))
      if(hoverHex){
        const lt=label(hoverHex)
        if(lt!==lastLoc){$('loc').textContent=lt;lastLoc=lt}
      }
      return
    }
    if(e.pointerId!==drag.pointer)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.hypot(dx,dy)<4&&!drag.moved)return
    if(drag.box){
      drag.moved=true
      const a=drag.box,b=coords(e)
      $('tracePath').innerHTML='<rect x="'+Math.min(a.x,b.x)+'" y="'+Math.min(a.y,b.y)+'" width="'+Math.abs(a.x-b.x)+'" height="'+Math.abs(a.y-b.y)+'" fill="#2f9f8738" stroke="#10584d" stroke-width="2" vector-effect="non-scaling-stroke" stroke-dasharray="6 3"/>'
      return
    }
    if(drag.route){
      drag.moved=true
      const r=ranges[hit(e)]
      const ok=!!(r&&r.groupOk!==false)
      setCursor(ok?'move':'not-allowed')
      commands.pathPreview(hex,ok?r:null);return
    }
    setCursor('grabbing')
    playback.manual();drag.moved=true
    const sc=drag.sc||vbState.scale||1
    center=[drag.c[0]-dx/sc,drag.c[1]-dy/sc]
    scheduleView()
  }
  board.onpointerup=e=>{
    if(!drag||drag.pointer!==e.pointerId||(e.button??0)!==0)return
    const tap=!drag.moved||drag.route&&!!(ranges[hit(e)]&&ranges[hit(e)].groupOk!==false)
    const box=drag.box,moved=drag.moved
    commands.pathPreview()
    drag=null
    hoverHex=hit(e)
    if(box&&canBox()){
      const team=opt.area||(id?[id,...(opt.members||[])]:[])
      const picked=moved||hoverHex?areaSelection(g,s,map,team,moved?box:hoverHex,coords(e)):null
      if(picked)setArea(picked)
      else note('请框住本阶段未行动的己方算子中心。')
    }else if(!box&&tap&&hoverHex)selectMapHex(hoverHex)
    setCursor(mapCursor(hoverHex))
  }
  board.onpointerenter=()=>{refreshMetrics()}
  board.onpointerleave=()=>{commands.hover(null);if(!drag)hoverHex=null}
  board.onpointercancel=board.onlostpointercapture=e=>{
    if(drag&&drag.pointer===e.pointerId){commands.pathPreview();drag=null;setCursor('grab')}
  }
  function zoomAt(e){
    // lobster-trace: hh.session.zoom
    e.preventDefault()
    playback.manual()
    const p=coords(e),old=zoom
    fitAll=false
    zoom=Math.max(.1,Math.min(4,zoom*(e.deltaY<0?1.18:1/1.18)))
    center=[p.x+(center[0]-p.x)*old/zoom,p.y+(center[1]-p.y)*old/zoom]
    flushView()
  }
  board.onwheel=zoomAt
  $('plus').onclick=()=>{playback.manual();fitAll=false;zoom=Math.min(4,zoom*1.25);view()}
  $('minus').onclick=()=>{playback.manual();fitAll=false;zoom=Math.max(.1,zoom*.8);view()}
  $('fit').onclick=()=>{playback.manual();pin=null;$('query').value='';$('findStatus').textContent='';fitAll=false;center=[2390,1040];zoom=.85;draw()}
  $('focusXuzhou').onclick=()=>locate('2310')
  $('focusNz').onclick=()=>locate('2910')
  $('full').onclick=()=>{playback.manual();fitAll=true;center=[2190,1321];view()}
  $('zones').onclick=()=>{$('zones').setAttribute('aria-pressed',zones=!zones);draw()}
  $('undo').onclick=()=>act('undo')
  $('saveState').onclick=sync
  $('save').onclick=exportFile
  $('load').onclick=()=>$('file').click()
  $('file').onchange=e=>importFile(e.target)
  $('reset').onclick=()=>modal('<h2>开启新的 '+esc(g.spec.title)+' 对局？</h2><p>当前独立存档槽位将被覆盖，请先导出备份。</p>',()=>{playback.clear();s=freshState();opponent?.reset();fortFrom=selection=pin=null;if($('query'))$('query').value='';if($('findStatus'))$('findStatus').textContent='';try{commands?.hover?.(null)}catch{};fitAll=false;center=[2390,1040];zoom=.85;opt={};rail=false;id=to=null;ids=[];ranges={};rangeCacheKey='';lastRangeState=null;hex='2310';entBranch?.startNew(sid);momentsUI?.clear();sync();render()})
  function openReport(){
    // lobster-trace: hh.preflight.matrix
    // lobster-trace: hh.session.report
    const winner=s.outcome?(s.outcome.label||(s.outcome.winner==='DRAW'?'平局':g.army[s.outcome.winner]+'获胜')):'进行中'
    playSound('phase')
    const summary='全局 · '+winner+'　解放军 '+s.vp.PLA+' : '+s.vp.KMT+' 蒋军　清算 '+s.liquidation
    const eventName=id=>{
      const [kind,value]=String(id).split(':')
      return ({final_towns:'重镇奖励',airdrop_liq:'手谕清算',airdrop_bonus:'邻接碾庄集',south_north:'南北对进',party_assets_kmt:'党产物资撤离',party_assets_pla:'缴获党产物资',reserve35:'启用预备35军',retreat:'转进淮河',heavy:'重创 '+value,annih:'歼灭 '+value,elim:'消灭 '+(s.units[value]?.name||value)})[kind]||id
    }
    const lines=turn=>{
      const scores=s.ledger.filter(e=>e&&(!turn||String(e.turn)===turn)).map(e=>
        '第 '+e.turn+' 回合 · '+g.army[e.side]+' · '+eventName(e.id)+' '+(e.delta>=0?'+':'')+e.delta+' VP · '+e.clause)
      const events=s.log.filter(t=>!turn||String(t).startsWith('第 '+turn+' 回合'))
      return {scores,events}
    }
    const section=(title,items)=>'<h4>'+title+' · '+items.length+'</h4>'+items.map(x=>'<div class="entry">'+esc(x)+'</div>').join('')
    const contents=turn=>{
      const {scores,events}=lines(turn)
      return section('得分来源',scores)+section('行动记录',events.slice().reverse())
    }
    const turns=Array.from({length:s.turn},(_,i)=>'<option value="'+(i+1)+'">第 '+(i+1)+' 回合</option>').join('')
    modal('<h2>'+esc(g.spec.shortTitle)+' · 战报</h2><p class="scoreline">'+esc(summary)+'</p><div class="report-tools"><select id="filterTurn" aria-label="战报回合"><option value="">全部回合</option>'+turns+'</select><button id="downloadReport">导出文本</button></div><div id="reportLines">'+contents('')+'</div>')
    const filter=$('filterTurn')
    filter.onchange=()=>{$('reportLines').innerHTML=contents(filter.value)}
    $('downloadReport').onclick=()=>{
      const turn=filter.value,{scores,events}=lines(turn)
      const text=['淮海战役 · '+g.spec.shortTitle+' · '+(turn?'第 '+turn+' 回合':'全部回合'),summary,'','得分来源',...scores,'','行动记录',...events].join('\r\n')
      const a=document.createElement('a')
      a.download='淮海战役-战报-'+(turn||'全部')+'.txt'
      a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}))
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
  }
  $('history').onclick=$('report').onclick=openReport
  $('help').onclick=()=>modal('<h2>'+esc(g.spec.shortTitle)+' · 同机双人</h2><p>本局计划 '+(s.maxTurns??g.spec.turns)+' 回合。依次推进准备、后勤和增援，按顶栏提示交换操作。红色为解放军，蓝色为蒋军。算子角标表示堆叠数量。</p>'+
    '<h3>选择与取消</h3><p>手形可拖动地图，十字准星可进攻，四向箭头可移动，加号可部署。斜线圆圈表示当前不能选择。右键或 Esc 先关闭弹窗，再逐层取消预选。掷骰后必须完成裁决。撤销已执行的动作请用顶栏的撤销按钮。</p>'+
    '<h3>电脑对手 · 剧本 3</h3><p>新手侧重局部行动，普通会为合击保留编制，困难还会评估防守支援、相邻反击和连续进攻。切换难度从下一次决策生效。电脑遵循相同兵力与掷骰规则。增援时点击「完成本方增援」交给下一方，暂停时可单步或继续。</p>'+
    '<h3>指挥快捷操作</h3><p>空格轮选未行动部队，双击居中，悬停查看详情。从已选算子拖到亮格预览移动，点击同格部队的加号编组。图层面板可调整侧栏宽度。鹰眼中金环为最近战斗。存档槽中可保存三份手动档并读取三份回合快照。</p>'+
    '<h3>行动演示</h3><p>虚线表示移动，实线指向受攻格。表损来自战斗表，实损按兵力变化显示。拖动或缩放会关闭自动跟随。重播和左右箭头可暂停电脑并回看最近 32 条地图标记，棋盘仍是当前局面。点击速度可循环切换正常、慢速、快速。</p>'+
    '<h3>地图和战报</h3><p>输入四位格号或完整地名定位。拖动地图平移，滚轮以鼠标位置缩放。战报按回合筛选，导出文本只包含当前筛选内容和全局总分。继续对局请使用导出存档。</p>'+
    '<h3>移动与交战</h3><p>点己方算子，在右侧选部队，再点亮起的格子预览路线并确认。转入战斗后，点金框敌格或目标列表，选择相邻部队和支援。交给守方确认后，由守方选择支援并掷骰，依提示处理损失、撤退和挺进。结束行动会跳过剩余操作。</p>'+
    '<h3>专项行动</h3><p>展开定位部队，或点地图上的己方单位。政攻须先于本编制移动，目标为相邻孤立蒋军。蒋军指挥部可修工事，工兵可在本格升级。民团可翻面为地方武装，下一行动阶段可移动。蒋军两级单位可扫荡相邻民兵。</p>'+
    '<h3>增援与补员</h3><p>展开已到达的波次，点地图选择增援格。开启增援战斗后，敌占增援格会列出可参战单位。勾选后确认进攻，受阻的参战单位下回合可再尝试。完整规则下，民兵与受损步兵同格可消耗 1 点补员荣升主力。</p>'+
    '<h3>结束与续局</h3><p>'+esc(g.spec.victoryText)+'。换设备或开新局前可导出存档。</p>'+
    (g.spec.hasOpening?'<p>蒋军先调整预设，再交给解放军。点击驻军卡部署，选择第六、八兵团部队可与同兵团等兵力待援单位交换。红框为占领标记。第 63 军背面数值待核。</p>':''))
  const lesson=createLesson({$,map,esc,thumb,opponent,playSound})
  const review=createReview({$,game:()=>g,state:()=>s,map,esc,color,poly,opponent,label,outcomeReasons})
  $('review').onclick=review.open
  // --- E19-E28 optional read-only entertainment layer (isolated via entSafeCall) ---
  // Guard entStore so single-slot mock storages can never have rule saves overwritten by ent keys.
  const entStore={
    getItem:k=>{
      try{
        const v=rawStore.getItem(k)
        if(typeof v==='string'&&k.startsWith('huaihai.ent.')&&(v.includes('"schemaVersion":2')||v.includes('"scenarioId":')))return null
        return v
      }catch{return null}
    },
    setItem:(k,v)=>{
      try{
        const cur=rawStore.getItem(k)
        if(typeof cur==='string'&&k.startsWith('huaihai.ent.')&&(cur.includes('"schemaVersion":2')||cur.includes('"scenarioId":')))return
        rawStore.setItem(k,v)
      }catch{}
    }
  }
  const entApi=window.entApi
  let entSettings=entApi?entApi.entLoadSettings(entStore):{enabled:false}
  let entProfile=entApi?entApi.entLoadProfile(entStore):null
  const entBus=entApi?entApi.entCreateBus({enabled:entSettings.enabled,cues:entSettings.cues,onWarn:m=>note(m)}):null
  const entBranch=entApi?entApi.entCreateBranchTracker(entStore):null
  const entAmbience=entApi?entApi.entCreateAmbienceMixer(entStore,{onWarn:m=>note(m)}):null
  const entCollection=entApi?entApi.entCreateCollectionStore(entStore):null
  const sceneDecor=typeof createSceneDecor==='function'?createSceneDecor({$,map,esc}):null
  const momentsUI=typeof createMomentsUI==='function'?createMomentsUI({$,esc,onLocate:h=>locate(h),onOpenDetails:(current,details)=>{
    const items=[current,...(details||[])].filter(Boolean)
    const rows=items.map(it=>'<div class="entry" style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px dashed #d4c49c"><span><strong>'+esc(it.title||'事件')+'</strong> · '+esc(it.detail||'')+'</span>'+(it.hex?'<button data-md-hex="'+esc(it.hex)+'">定位 '+esc(it.hex)+'</button>':'')+'</div>').join('')
    modal('<h2>'+esc(current?.title||'事件明细')+'（共 '+items.length+' 项）</h2><div style="max-height:55vh;overflow:auto">'+rows+'</div><div class="options"><button id="mdHonours">查看部队战史与功勋</button><button id="mdClose" class="primary">关闭</button></div>')
    for(const b of $('body').querySelectorAll?.('[data-md-hex]')||[])b.onclick=()=>{$('modal').close();locate(b.dataset.mdHex)}
    if($('mdHonours'))$('mdHonours').onclick=()=>{$('modal').close();entPanels?.openView('honours')}
    if($('mdClose'))$('mdClose').onclick=()=>$('modal').close()
  }}):null
  const entPanels=typeof createEntPanelsUI==='function'?createEntPanelsUI({
    $,esc,getGame:()=>g,getState:()=>s,getBranch:()=>entBranch?.getCurrent()||{facts:[],moments:[],hadUndo:false},
    getProfile:()=>entProfile,getSettings:()=>entSettings,
    getSeat:()=>opponent?.isActive()?($('opponentMode')?.value==='cpu_pla'?'KMT':'PLA'):'PLA',
    saveSettings:patch=>{
      const r=entApi.entSaveSettings(entStore,patch)
      entSettings=r.settings
      entBus?.setEnabled(entSettings.enabled)
      momentsUI?.setEnabled(entSettings.enabled&&entSettings.cues)
      try{sceneDecor?.draw(s,entSettings)}catch{}
      return entSettings
    },
    getAmbience:()=>entAmbience,getCollection:()=>entCollection,
    onOpenReview:()=>review.open(),onLocateHex:h=>locate(h),onNote:t=>note(t),
    onSettingsChanged:next=>{entSettings=next;render()}
  }):null
  const hallUI=typeof createHallUI==='function'?createHallUI({
    $,esc,getSettings:()=>entSettings,opponent,
    onOpenView:v=>entPanels?.openView(v),
    onContinue:sl=>{
      loadScenario(sl.scenarioId)
      if(sl.isCpu){
        const loaded=opponent?.tryLoadForScenario(g)
        if(loaded){s=loaded;saved='已恢复上次人机对局（已暂停）';entBranch?.attachLoad(s);momentsUI?.clear();render()}
      }
    },
    onNewGame:()=>$('reset')?.click(),
    onNote:t=>note(t)
  }):null
  if(entBus&&entBranch){
    entBus.subscribe((before,after,cmd,meta)=>{
      if(!entSettings.enabled)return
      const res=entBranch.recordStep(map,before,after,cmd,meta)
      if(res?.undone){momentsUI?.clear();return}
      if(res?.merged&&entSettings.cues)momentsUI?.show(res.merged,!!after?.pending)
      else momentsUI?.flushIfIdle(!!after?.pending)
      if(after?.outcome&&entSettings.career&&meta.source==='live'){
        const br=entBranch.getCurrent()
        const seats=opponent?.isActive()?[($('opponentMode')?.value==='cpu_pla'?'KMT':'PLA')]:['PLA','KMT']
        for(const seat of seats){
          const grade=entApi.entEvaluateGrade(after.scenarioId,seat,br,after,map)
          const mc=entApi.entCommitMedals(entProfile,br,{seat,scenarioId:after.scenarioId,outcome:after.outcome,turn:after.turn,maxTurns:after.maxTurns,vp:after.vp,finalControl:after.control})
          const reg=entApi.entRegisterEndgame(entStore,{matchId:br.matchId,seat,scenarioId:after.scenarioId,outcome:after.outcome,vp:after.vp,grade:grade.grade,gradeScore:grade.total,ratingVersion:grade.ratingVersion,activeMs:br.activeMs,newlyUnlockedMedals:mc.newlyUnlocked,counters:mc.profile.counters,source:'live'})
          if(reg?.ok&&reg.profile)entProfile=reg.profile
        }
      }
    })
  }
  function entObserve(before,after,cmd,isAi){
    if(!entApi||!entBus||!entSettings.enabled)return
    entApi.entSafeCall('observe',()=>entApi.entObserveCommit(entBus,before,after,cmd,{source:'live',isAi}),null,m=>note(m))
  }
  if($('hallBtn'))$('hallBtn').onclick=()=>{
    const info=entApi?entApi.entResolveLaunch(entSettings,rawStore):{validSlots:[],brokenSlots:[],warning:''}
    hallUI?.open(info)
  }
  if($('careerBtn'))$('careerBtn').onclick=()=>entPanels?.openView('career')
  if($('archiveBtn'))$('archiveBtn').onclick=()=>entPanels?.openView('archive')
  if($('filmBtn'))$('filmBtn').onclick=()=>entPanels?.openView('film')
  window.onresize=()=>{refreshMetrics();view()}
  refreshMetrics()
  focusDecision()
  opponent?.renderPanel()
  render()
  if(entApi&&entSettings.enabled&&entSettings.hall&&entSettings.showHallOnLaunch){
    const info=entApi.entResolveLaunch(entSettings,rawStore)
    hallUI?.open(info)
  }
}
bootRelease()
