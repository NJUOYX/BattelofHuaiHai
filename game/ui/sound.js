// Only the presentation layer consumes these events. Never roll or mutate the game here.
function soundCue(type,before,after){
  // lobster-trace: hh.sound.cues
  if(after.outcome)return 'end'
  if(after.turn!==before.turn)return 'turn'
  if(type==='defend'&&after.pending?.kind==='evade')return 'dice'
  if(['defend','reinforceCombat','sweep'].includes(type))return 'battle'
  if(after.cursor>before.cursor)return 'dice'
  if(type==='choose'){
    return before.pending?.kind==='loss'?'loss':'move'
  }
  if(type==='next')return 'phase'
  if(['repair','reinforce','wave','promote','rebuild','transferSupply','airdrop','reorg','restoreTank','earlyFlank'].includes(type))return 'supply'
  if(['place','build','fort','mark','swap'].includes(type))return 'place'
  return ({attack:'attack',combat:'attack',assign:'loss',move:'move',rail:'move',exitBoard:'move',undo:'undo',cancel:'undo'})[type]||'pick'
}

function createSounds($,modal,clips){
  // lobster-trace: hh.sound.settings
  // lobster-trace: hh.sound.offline
  const storageKey='huaihai.sound.v1'
  let volume=45,muted=false
  try{
    const pref=JSON.parse(localStorage.getItem(storageKey))
    if(Number.isInteger(pref?.volume)&&pref.volume>=0&&pref.volume<=100)volume=pref.volume
    muted=pref?.muted===true
  }catch{}
  const players=new Map()
  const active=new Set()
  const off=()=>muted||volume===0
  const stop=player=>{
    active.delete(player)
    try{player.pause()}catch{}
  }
  const play=key=>{
    if(off()||!clips[key]||typeof window.Audio!=='function')return
    try{
      if(!players.has(key))players.set(key,new window.Audio(clips[key]))
      const player=players.get(key)
      // A quiet pointer click should not cut off a battle or a die roll.
      if(active.has(player))stop(player)
      if(active.size>=2)stop(active.values().next().value)
      active.add(player)
      player.onended=()=>active.delete(player)
      player.volume=volume/100
      player.currentTime=0
      player.play()?.catch(()=>active.delete(player))
    }catch{/* Audio support is optional. */}
  }
  const button=$('sound')
  const badge=()=>{
    button.textContent=off()?'静音':'音效'
    button.title=off()?'音效已关闭，点击设置':'音效音量 '+volume+'%，点击设置'
  }
  const update=()=>{
    for(const p of active){
      if(off())stop(p)
      else try{p.volume=volume/100}catch{}
    }
    $('level').textContent=volume+'%'
    $('volume').value=String(volume)
    $('mute').textContent=off()?'开启音效':'立即静音'
    for(const k of Object.keys(samples))$('preview-'+k).disabled=off()
    badge()
  }
  const save=()=>{
    update()
    try{localStorage.setItem(storageKey,JSON.stringify({volume,muted}))}catch{}
  }
  const samples={move:'移动',dice:'掷骰',battle:'战斗',turn:'回合钟'}
  button.onclick=()=>{
    modal('<section class="audio-panel"><h2>音效设置</h2>'+
      '<label for="volume">音量 <output id="level" for="volume"></output></label>'+
      '<input id="volume" type="range" min="0" max="100" step="1">'+
      '<button id="mute"></button><h3>试听</h3><div class="samples">'+
      Object.entries(samples).map(([k,t])=>'<button id="preview-'+k+'">'+t+'</button>').join('')+
      '</div><small>Kenney · CC0　音效已内置，设置适用于所有剧本。</small></section>')
    update()
    $('mute').onclick=()=>{
      muted=!off()
      if(!volume)volume=45
      save()
    }
    $('volume').oninput=()=>{volume=Number($('volume').value);muted=false;save()}
    $('volume').onchange=()=>play('place')
    for(const k of Object.keys(samples))$('preview-'+k).onclick=()=>play(k)
  }
  badge()
  return play
}
