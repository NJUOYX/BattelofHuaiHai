// Offline CPU opponent controller integrated with release.js, M11 sounds, and M12 locks (A3).
function createOpponentController(opts){
  // lobster-trace: hh.ai.session
  const {$,api,rawStore,getGame,getState,applyCommand,onSync,onRender,onNote}=opts
  let session=null,store=null,timer=null,jobId=0,lastFp=''
  const isActive=()=>!!(session&&session.mode==='cpu')
  const owner=()=>isActive()?api.resolveOwner(getGame(),getState(),session):null
  const isCpuTurn=()=>{
    const o=owner()
    return isActive()&&o!=='finished'&&o!==null&&(o==='system'||o!==session.humanSeat)
  }
  const clearTimer=()=>{if(timer!==null&&typeof clearTimeout==='function'){clearTimeout(timer);timer=null}}
  const saveCpu=()=>{if(store&&isActive())return store.save(getState(),session);return true}

  function renderPanel(){
    // lobster-trace: hh.ai.session
    const panel=$('aiPanel')
    if(!panel)return
    if(!isActive()){panel.hidden=true;return}
    panel.hidden=false
    const st=getState(),o=owner()
    const level=$('aiDifficulty')
    if(level)level.value=session.difficulty
    const who=o==='finished'?'对局已结束':o==='system'?'系统阶段':o===session.humanSeat?'轮到你 · 请操作':('电脑（'+(o==='PLA'?'解放军':'蒋军')+'）')
    const statusText=session.paused?'已暂停':isCpuTurn()?'准备执行':'等待玩家'
    const reason=session.lastReason
    const info=$('aiStatus'),reasonEl=$('aiReason'),toggle=$('aiToggle'),speedBtn=$('aiSpeed'),stepBtn=$('aiStep')
    if(info)info.textContent=who+' · '+statusText
    if(reasonEl)reasonEl.textContent=reason?(reason.plan?reason.plan+' ｜ ':'')+reason.goal+(reason.evidence?.length?'（'+reason.evidence.join('，')+'）':''):'点击单步或继续让电脑行动。'
    if(toggle)toggle.textContent=session.paused?'继续':'暂停'
    if(speedBtn)speedBtn.textContent=({slow:'慢速',normal:'正常',fast:'快速'})[session.speed]
    if(stepBtn)stepBtn.disabled=!isCpuTurn()
  }

  function pause(){
    // lobster-trace: hh.playback.pace
    if(!isActive())return
    session.paused=true
    clearTimer();jobId++;saveCpu();renderPanel()
  }

  function schedule(){
    // lobster-trace: hh.ai.session
    clearTimer()
    if(!isActive()||session.paused||!isCpuTurn()||typeof setTimeout!=='function')return
    const myJob=++jobId
    const delay=opts.delay(session.speed)
    timer=setTimeout(()=>{
      timer=null
      if(myJob!==jobId||!isActive()||session.paused||!isCpuTurn())return
      stepOnce(false)
    },delay)
  }

  function stepOnce(pauseAfter=true){
    // lobster-trace: hh.ai.session
    if(!isActive()||!isCpuTurn())return false
    const g=getGame(),s=getState()
    const tok=api.makeToken(session,s,++jobId)
    let prop
    try{prop=api.planDecision(g,s,session,tok,session.difficulty)}
    catch(error){
      pause()
      onNote('电脑评估失败，已暂停，可接管。'+error.message)
      return false
    }
    if(!prop){
      session.paused=true
      saveCpu();renderPanel()
      onNote('电脑无合法提案，已暂停，可手动接管。')
      return false
    }
    const cur=getState()
    if(!api.checkToken(prop.token,api.makeToken(session,cur,jobId)))return false
    const fp=api.stateFingerprint(cur)+'|'+prop.actor+'|'+JSON.stringify(prop.decision)
    if(fp===lastFp&&prop.decision.kind==='command'){
      session.paused=true
      saveCpu();renderPanel()
      onNote('检测到重复提案，已暂停防循环。')
      return false
    }
    lastFp=fp
    session.lastReason=prop.reason
    if(prop.decision.kind==='passShared'){
      session.sharedDone[prop.actor]=true
      session.sessionRev++
      if(pauseAfter)session.paused=true
      saveCpu();onRender();renderPanel();schedule()
      return true
    }
    const cmd=prop.decision.command
    if(pauseAfter)session.paused=true
    const ok=applyCommand(cmd.type,cmd,session.speed==='fast')
    if(!ok){
      session.paused=true
      saveCpu();renderPanel()
      return false
    }
    const next=getState()
    if(next.phase!==2)session.sharedDone={KMT:false,PLA:false}
    if(next.outcome)session.paused=true
    saveCpu();onRender();renderPanel()
    if(!pauseAfter)schedule()
    return true
  }

  function setMode(val){
    // lobster-trace: hh.ai.session
    clearTimer();jobId++;lastFp=''
    const picker=$('opponentMode')
    if(picker)picker.value=val
    if(val==='human'){
      session=null;store=null
      renderPanel();return
    }
    const g=getGame()
    if(g.scenarioId!=='scen_3'){
      const msg='首版对战电脑仅开放剧本 3《主力对决》，已保持双人模式。'
      onNote(msg)
      if(picker)picker.value='human'
      session=null;store=null;renderPanel();return msg
    }
    const humanSeat=val==='cpu_pla'?'KMT':'PLA'
    store=api.createCpuStorage(rawStore,g)
    session=api.createSessionState('cpu',humanSeat,'cpu-'+Date.now())
    session.paused=true
    saveCpu();onSync();renderPanel()
    return ''
  }

  function tryLoadForScenario(g){
    // lobster-trace: hh.ai.resume
    if(g.scenarioId!=='scen_3')return null
    const st=api.createCpuStorage(rawStore,g)
    try{
      const loaded=st.load()
      if(loaded){
        store=st;session=loaded.session
        const picker=$('opponentMode')
        if(picker)picker.value=session.humanSeat==='KMT'?'cpu_pla':'cpu_kmt'
        return loaded.state
      }
    }catch{
      onNote('人机存档无法读取，已保持默认模式。')
    }
    return null
  }

  function bindControls(){
    // lobster-trace: hh.ai.session
    const mode=$('opponentMode'),toggle=$('aiToggle'),step=$('aiStep'),speed=$('aiSpeed'),take=$('aiTakeover')
    const level=$('aiDifficulty')
    if(level)level.onchange=()=>{
      if(!isActive()||!['easy','standard','hard'].includes(level.value))return
      session.difficulty=level.value;session.lastReason=null;session.sessionRev++;jobId++;lastFp=''
      saveCpu();renderPanel();schedule()
    }
    if(mode)mode.onchange=()=>{const warnMsg=setMode(mode.value);onRender();if(warnMsg)onNote(warnMsg)}
    if(toggle)toggle.onclick=()=>{
      if(!isActive())return
      session.paused=!session.paused
      clearTimer();jobId++;saveCpu();renderPanel();schedule()
    }
    if(step)step.onclick=()=>stepOnce(true)
    if(speed)speed.onclick=()=>{
      if(!isActive())return
      session.speed=({normal:'slow',slow:'fast',fast:'normal'})[session.speed]
      saveCpu();renderPanel();schedule()
    }
    if(take)take.onclick=()=>{
      if(!isActive())return
      clearTimer();jobId++
      session.paused=true
      setMode('human');onRender()
      onNote('已接管当前局面，切换为同机双人操作。')
    }
  }

  return {
    pause,speed:()=>session?.speed||"normal",
    passHumanReinforcements(){
      if(!isActive()||owner()!==session.humanSeat||getState().phase!==2||getState().pending)return false
      session.sharedDone[session.humanSeat]=true
      session.sessionRev++;jobId++
      saveCpu();onRender();renderPanel();schedule()
      return true
    },
    snapshot:()=>api.createCpuEnvelope(getState(),session),
    restoreSession(value){
      clearTimer();jobId++;lastFp='';session=value;session.paused=true
      $('opponentMode').value=session.humanSeat==='KMT'?'cpu_pla':'cpu_kmt'
      renderPanel()
    },
    isActive,
    isCpuTurn,
    owner,
    saveCpu,
    renderPanel,
    schedule,
    stepOnce,
    setMode,
    tryLoadForScenario,
    bindControls,
    reset(){clearTimer();jobId++;lastFp='';if(isActive()){session.sharedDone={KMT:false,PLA:false};session.paused=true;session.lastReason=null;saveCpu();renderPanel()}},
    onAfterHumanAction(){
      if(!isActive())return
      const next=getState()
      if(next.phase!==2)session.sharedDone={KMT:false,PLA:false}
      saveCpu();renderPanel();schedule()
    },
    isFast(){return isActive()&&session.speed==='fast'},
  }
}
