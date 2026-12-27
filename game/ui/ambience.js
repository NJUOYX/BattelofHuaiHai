// E26 UI: Pure decorative SVG layer (pointer-events: none, reduced-motion safe, never blocks unit numerals).
function createSceneDecor({$,map,esc}){
  // lobster-trace: hh.ambience.scene
  const draw=(state,opts={})=>{
    const layer=$('entDecor')
    if(!layer)return
    const enabled=opts.enabled!==false&&opts.ambience!==false
    if(!enabled||!state){layer.innerHTML='';return}
    const reduced=!!opts.reducedMotion
    const parts=[]
    // Static known calendar / season indicator tucked in top corner of map SVG (non-interactive).
    const label=(state.date?.month||'')+' '+(state.date?.days||'')+' · 第 '+state.turn+' 回合'
    parts.push('<g class="ent-decor-date" pointer-events="none"><rect x="28" y="24" width="320" height="44" rx="6" fill="#221c1299"/><text x="42" y="54" fill="#f5ecd4" font-size="24">'+esc(label)+'</text></g>')
    // Smoke / flag offset decor near recently attacked hex (offset above unit badge so numerals remain clear).
    const hit=state.last?.to
    if(hit&&map?.[hit]){
      const p=map[hit]
      parts.push('<circle cx="'+(p.x-28)+'" cy="'+(p.y-34)+'" r="'+(reduced?10:14)+'" fill="#d9cbb066" pointer-events="none"/>')
    }
    layer.setAttribute('pointer-events','none')
    layer.setAttribute('aria-hidden','true')
    layer.classList?.toggle?.('reduced',reduced)
    layer.innerHTML=parts.join('')
  }
  const clear=()=>{
    const layer=$('entDecor')
    if(layer)layer.innerHTML=''
  }
  return {draw,clear}
}
