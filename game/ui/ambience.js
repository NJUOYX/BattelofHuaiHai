// E26 UI: Pure decorative SVG layer (pointer-events: none, reduced-motion safe, never blocks unit numerals).
function createSceneDecor({$,map,esc}){
  // lobster-trace: hh.ambience.scene
  let lastHtml=''
  const draw=(state,opts={})=>{
    const layer=$('entDecor')
    if(!layer)return
    const enabled=opts.enabled!==false&&opts.ambience!==false
    if(!enabled||!state){
      if(lastHtml!==''){layer.innerHTML='';lastHtml=''}
      return
    }
    const reduced=!!opts.reducedMotion
    let html=''
    // Light smoke ring offset near recently attacked hex (never overlaps unit numerals).
    const hit=state.last?.to
    if(hit&&map?.[hit]){
      const p=map[hit]
      html+='<circle cx="'+(p.x-28)+'" cy="'+(p.y-34)+'" r="'+(reduced?10:14)+'" fill="#d9cbb066" pointer-events="none"/>'
    }
    layer.classList?.toggle?.('reduced',reduced)
    if(html!==lastHtml){
      layer.setAttribute?.('pointer-events','none')
      layer.setAttribute?.('aria-hidden','true')
      layer.innerHTML=html;lastHtml=html
    }
  }
  const clear=()=>{
    const layer=$('entDecor')
    if(layer&&lastHtml!==''){layer.innerHTML='';lastHtml=''}
  }
  return {draw,clear}
}
