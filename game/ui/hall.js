// E27 UI: Optional Command Hall modal (pauses CPU on entry, preserves viewport/selection/pending on exit).
function createHallUI({$,esc,getSettings,opponent,onOpenView,onContinue,onNewGame,onNote}){
  // lobster-trace: hh.hall.browse
  const dialog=()=>$('hallDialog')
  const open=launchInfo=>{
    const d=dialog()
    if(!d)return
    if(opponent?.isCpuTurn?.())opponent.pause()
    const entries=window.entApi.entHallEntries(getSettings())
    const slotsHtml=launchInfo?.validSlots?.length
      ?launchInfo.validSlots.map((sl,idx)=>'<button class="hall-slot" data-slot="'+idx+'">继续：'+esc(sl.label)+'（第 '+sl.turn+' 回合）</button>').join('')
      :'<p class="hall-muted">暂无可继续的有效存档。</p>'
    const warnHtml=launchInfo?.warning?'<p class="hall-warn">'+esc(launchInfo.warning)+'</p>':''
    const gridHtml=entries.map(e=>'<button class="hall-item" data-view="'+esc(e.id)+'" '+(e.available?'':'disabled title="'+esc(e.reason)+'"')+'>'+esc(e.label)+(e.available?'':'<small>（已停用）</small>')+'</button>').join('')
    d.innerHTML='<div class="hall-head"><strong>淮海战役 · 指挥部大厅</strong><button id="hallClose">返回棋盘</button></div>'+
      warnHtml+
      '<div class="hall-section"><h4>战役入口</h4><div class="hall-actions">'+slotsHtml+'<button id="hallTutor">新手教程</button><button id="hallNew">开启新局</button></div></div>'+
      '<div class="hall-section"><h4>档案与工具</h4><div class="hall-grid">'+gridHtml+'</div></div>'+
      '<p class="hall-muted">浏览大厅期间不改变当前席位、待决选择或视口；已暂停的电脑需手动继续。</p>'
    d.showModal()
    if($('hallClose'))$('hallClose').onclick=()=>close()
    if($('hallTutor'))$('hallTutor').onclick=()=>{close();$('tutorial').onclick()}
    if($('hallNew'))$('hallNew').onclick=()=>{close();if(typeof onNewGame==='function')onNewGame()}
    for(const btn of d.querySelectorAll('.hall-slot')||[]){
      btn.onclick=()=>{
        const sl=launchInfo.validSlots[Number(btn.dataset.slot)]
        close()
        if(sl&&typeof onContinue==='function')onContinue(sl)
      }
    }
    for(const btn of d.querySelectorAll('.hall-item')||[]){
      btn.onclick=()=>{
        const v=btn.dataset.view
        if(typeof onOpenView==='function')onOpenView(v)
      }
    }
  }
  const close=()=>{
    const d=dialog()
    if(d?.open)d.close()
  }
  const isOpen=()=>!!dialog()?.open
  return {open,close,isOpen}
}
