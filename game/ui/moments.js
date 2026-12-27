// E19 UI: Non-blocking battlefield moment cue strip (deferred while pending, neutral copy for hotseat, dismiss/skip safe).
function createMomentsUI({$,esc,onLocate,onOpenDetails}){
  // lobster-trace: hh.moments.cue
  // lobster-trace: hh.moments.failure
  let enabled=true,visible=false,queue=[],current=null,details=[]
  const box=()=>$('momentCue')
  const hide=()=>{
    const el=box()
    if(el)el.hidden=true
    visible=false;current=null;details=[]
  }
  const render=()=>{
    const el=box()
    if(!el)return
    if(!enabled||!current){el.hidden=true;visible=false;return}
    el.hidden=false;visible=true
    const more=details.length?'（另有 '+details.length+' 项同源事件）':''
    el.innerHTML='<div class="cue-body"><strong>'+esc(current.title)+'</strong> <span>'+esc(current.detail||'')+more+'</span></div>'+
      '<div class="cue-actions">'+(current.hex?'<button id="mcLocate">定位</button>':'')+
      '<button id="mcDetail">明细</button><button id="mcSkip">跳过</button><button id="mcClose">关闭</button></div>'
    if($('mcLocate'))$('mcLocate').onclick=()=>{if(current?.hex&&typeof onLocate==='function')onLocate(current.hex)}
    if($('mcDetail'))$('mcDetail').onclick=()=>{if(typeof onOpenDetails==='function')onOpenDetails(current,details)}
    if($('mcSkip'))$('mcSkip').onclick=()=>skip()
    if($('mcClose'))$('mcClose').onclick=()=>close()
  }
  hide()
  const show=(merged,isPending)=>{
    if(!enabled||!merged?.primary)return
    if(isPending){
      queue.push(merged)
      return
    }
    current=merged.primary
    details=merged.details||[]
    render()
  }
  const flushIfIdle=isPending=>{
    if(isPending||!enabled||current||!queue.length)return
    const next=queue.shift()
    current=next.primary
    details=next.details||[]
    render()
  }
  const skip=()=>{
    if(queue.length){
      const next=queue.shift()
      current=next.primary;details=next.details||[];render()
    }else hide()
  }
  const close=()=>{queue=[];hide()}
  const isVisible=()=>visible
  const setEnabled=flag=>{enabled=!!flag;if(!enabled){queue=[];hide()}}
  return {show,flushIfIdle,skip,close,isVisible,setEnabled,clear:close}
}
