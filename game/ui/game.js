'use strict'
const $=id=>document.getElementById(id)
const game=window.drill, board=$('board')
let state=game.start(), selected=['A'], zoom=1, center=[2730,1100], drag
const color=side=>side==='PLA'?'#ad3728':'#205680'
const army=side=>side==='PLA'?'解放军':'蒋军'
const phases=['march','west','transfer','east','done']
const titles=['沿路北进','西侧进攻','交接操作权','东侧反击','演练结束']
const tips=[
  '选择一枚二纵算子，沿道路向北移动一格。可在下方切换单位，预览路线。',
  '一纵进攻 2810 的蒋军 150 师。可派一枚或两枚，先选的单位优先承受同级损失。',
  '请将操作交给蒋军玩家。确认后由蒋军从东侧反击，已公开的骰点不能撤回。',
  '选择 2910、3010 的部队进攻 2911。可单独进攻或合攻，先选的单位优先承受同级损失。',
  '两场战斗均已结算。以下为本次演练的兵力级损失，不判战役胜负。'
]
const errors={SIDE:'非当前阵营，不能操作该单位。',STALE:'局面已更新，请重新选择。',RULE:'这一步不在当前演练范围内。',FINISHED:'演练已结束。'}
function command(){
  // lobster-trace: hh.play.guard
  const {type,to}=game.phases[state.phase]
  return {type,to,ids:[...selected],revision:state.revision,side:state.side}
}
function pick(id){
  // lobster-trace: hh.play.select
  // lobster-trace: hh.play.handoff
  const rule=game.phases[state.phase]
  const u=state.units[id]
  if(state.phase==='done') return
  if(u.side!==state.side || !rule.ids.includes(id)){
    $('notice').textContent=errors[u.side!==state.side?'SIDE':'RULE']
    return
  }
  selected=selected.includes(id)?selected.filter(k=>k!==id):rule.type==='move'?[id]:[...selected,id]
  render()
}
function submit(c){
  // lobster-trace: hh.play.stale
  const result=game.dispatch(state,c)
  if(result.error){$('notice').textContent=errors[result.error]; return}
  state=result.state
  selected=[...game.phases[state.phase].ids]
  render()
  document.querySelector('aside').scrollTop=0
}
function reset(){
  // lobster-trace: hh.play.bundle
  state=game.start()
  selected=['A']
  center=[2730,1100]
  zoom=1
  render()
}

function render(){
  // lobster-trace: hh.play.select
  // lobster-trace: hh.play.move
  // lobster-trace: hh.play.combat
  // lobster-trace: hh.play.reply
  const i=phases.indexOf(state.phase), rule=game.phases[state.phase], units=state.units
  const c=command(), p=game.preview(state,c)
  document.body.classList.toggle('blue',state.side==='KMT')
  $('track').innerHTML=['移动','进攻','交接','反击','总结'].map((name,n)=>
    '<li class="'+(n===i?'now':'')+'">'+(n<i?'✓ ':'')+name+'</li>').join('')
  let html='<div class="row"><span>◆　'+(i===4?'战斗复盘':army(state.side))+'</span><small>0'+(i+1)+' / 05</small></div>'+
    '<h2>'+titles[i]+'</h2><p>'+tips[i]+'</p>'
  if(rule.ids.length){
    html+='<div class="route"><span>'+(i===0?'2912 → 2911':'目标格　'+rule.to)+'</span><small>'+(i===0?'7.2　道路':'8.2　无修正')+'</small></div>'
    for(const k of rule.ids){
      const u=units[k], n=selected.indexOf(k)
      html+='<button class="unit '+(n>=0?'on':'')+'" data-id="'+k+'" aria-pressed="'+(n>=0)+'"><img alt="" src="'+u.image+'"><span>'+u.name+
        '<small>'+u.hex+'　攻 '+u.attack+'　防 '+u.defense+'　余力 '+u.mp+'</small></span><em>'+(n>=0?(i===0?'✓':n+1):'')+'</em></button>'
    }
    html+='<div class="readout">'+(!selected.length?'请选择行动单位':i===0?
      '道路花费 <b>'+p.cost+'</b> 移动力 <b>'+units[selected[0]].mp+' → '+(units[selected[0]].mp-p.cost)+'</b>':
      '攻 / 防 <b>'+p.attack+' / '+p.defense+'</b> 战力比 <b>'+p.column.replace('/',':')+'</b>')+'</div>'
  }
  if(i===2 || i===4){
    const r=state.last
    html+='<div class="result"><div class="row" style="color:#ecd39e">'+army(r.side)+'战斗表　'+r.column+'<b>'+
      '⚀⚁⚂⚃⚄⚅'[r.roll-1]+' '+r.roll+'</b></div><p>'+state.log.at(-1)+'</p></div>'
    if(i===4) for(const side of ['PLA','KMT']){
      const group=Object.values(units).filter(u=>u.side===side)
      html+='<div class="readout">'+army(side)+'损失 <b>'+group.reduce((n,u)=>n+2-u.steps,0)+'</b> 移除 <b>'+group.filter(u=>!u.hex).length+'</b></div>'
    }
  }
  html+='<div class="options">'+(rule.ids.length?'<button id="cancel">取消选择</button>':'')+
    '<button class="primary" id="go" '+(rule.ids.length && p.error?'disabled':'')+'>'+['确认移动 →','掷骰进攻','蒋军接手 →','掷骰反击','再演练一次'][i]+'</button></div><div id="notice" role="status"></div>'
  $('action').innerHTML=html
  for(const btn of document.querySelectorAll('[data-id]')) btn.onclick=()=>pick(btn.dataset.id)
  if($('cancel')) $('cancel').onclick=()=>{selected=[];render()}
  $('go').onclick=i===4?reset:()=>submit(c)
  $('count').textContent=String(state.log.length).padStart(2,'0')
  $('log').innerHTML=state.log.length?[...state.log].reverse().map(t=>'<div class="entry">'+t+'</div>').join(''):
    '演练待命 · 点击地图上的算子或右侧单位栏开始。'
  draw()
}

function viewport(){
  // lobster-trace: hh.play.bundle
  const scale=Math.min(board.clientWidth/490,board.clientHeight/525)*zoom
  const w=board.clientWidth/scale,h=board.clientHeight/scale
  board.setAttribute('viewBox',[center[0]-w/2,center[1]-h/2,w,h].join(' '))
  return scale
}

function draw(){
  // lobster-trace: hh.play.select
  // lobster-trace: hh.play.effects
  viewport()
  const rule=game.phases[state.phase], units=state.units
  const stacks={}
  for(const [id,u] of Object.entries(units)) if(u.hex) (stacks[u.hex]??=[]).push(id)
  const point=game.centers
  const polygon='60,0 30,52 -30,52 -60,0 -30,-52 30,-52'
  const tint=color(state.side)
  let tiles='',arrows='',rings=''
  if(rule.to && selected.length){
    const {x,y}=point[rule.to]
    rings+='<polygon points="'+polygon+'" transform="translate('+x+' '+y+')" fill="#ffd456" fill-opacity=".42" stroke="#956010" stroke-width="3"/>'
    for(const from of new Set(selected.map(id=>units[id].hex))){
      const a=point[from], deg=Math.atan2(y-a.y,x-a.x)*180/Math.PI
      arrows+='<g transform="translate('+a.x+' '+a.y+') rotate('+deg+')" fill="'+tint+'" stroke-linejoin="round"><path d="M31 0H74" stroke="#fff6dc" stroke-width="7"/><path d="M31 0H74" stroke="'+tint+'" stroke-width="4" stroke-dasharray="6 3"/><path d="M82 0 66 -8V8Z" stroke="#fff6dc" stroke-width="1.4"/></g>'
    }
    if(!stacks[rule.to]) tiles+='<text x="'+x+'" y="'+(y-6)+'" text-anchor="middle" font-size="13" font-weight="bold" fill="#4f3618" stroke="#ffe6a6" stroke-width="4" paint-order="stroke">移至 '+rule.to+'</text>'
  }
  for(const [hex,ids] of Object.entries(stacks)){
    const {x,y}=point[hex]
    const side=units[ids[0]].side, ink=color(side)
    const active=ids.some(k=>selected.includes(k))
    if(active) rings+='<polygon points="'+polygon+'" transform="translate('+x+' '+y+')" fill="'+ink+'" fill-opacity=".18" stroke="'+ink+'" stroke-width="3"/>'
    const top=ids.find(k=>selected.includes(k))??ids[0]
    const u=units[top]
    const label=ids.map(k=>units[k].name).join('、')
    const status=ids.filter(k=>units[k].steps===1 || units[k].fatigue).map(k=>units[k].name+' '+(units[k].steps===1?'余1':'')+(units[k].fatigue?'疲惫':'')).join(' ')
    const badges=[ids.some(k=>units[k].steps===1)?'损':'',ids.some(k=>units[k].fatigue)?'疲':''].join('')
    tiles+='<g transform="translate('+x+' '+y+')" role="button" tabindex="0" aria-label="'+hex+' '+label+'" data-hex="'+hex+'"><title>'+hex+' '+label+' '+status+'</title>'+
      (ids.length>1?'<rect x="-34" y="-36" width="61" height="61" rx="5" fill="#f8f0cf" stroke="'+ink+'" stroke-width="2"/>':'')+
      '<rect x="-30" y="-31" width="60" height="60" rx="4" fill="#eee0ae" stroke="'+ink+'" stroke-width="2.8" style="filter:drop-shadow(1px 2px 1px #31241070)"/>'+
      '<image class="tile" href="'+u.image+'" x="-32" y="-33" width="64" height="64"/>'+
      '<rect x="-23" y="28" width="46" height="15" rx="2" fill="'+ink+'"/><text y="39" text-anchor="middle" font-family="Consolas,monospace" font-size="12" fill="white">'+hex+'</text>'+
      (ids.length>1?'<circle cx="27" cy="-28" r="11" fill="'+ink+'" stroke="#fff8dc" stroke-width="1.5"/><text x="27" y="-24" text-anchor="middle" fill="white" font-size="12">'+ids.length+'</text>':'')+
      (badges?'<rect x="-39" y="-36" width="31" height="16" rx="3" fill="#60392c" stroke="#fff5d4"/><text x="-23.5" y="-24" text-anchor="middle" font-size="11" fill="#fff9dd">'+badges+'</text>':'')+'</g>'
  }
  $('overlay').innerHTML=rings+tiles+'<g pointer-events="none">'+arrows+'</g>'
  for(const tile of board.querySelectorAll('[data-hex]')){
    const ids=stacks[tile.dataset.hex]
    const choose=()=>pick(ids.find(k=>!selected.includes(k))??ids[0])
    tile.onclick=()=>{if(!drag?.moved)choose()}
    tile.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}}
  }
}
board.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,center:[...center],moved:false}}
board.onpointermove=e=>{
  if(!drag || !(e.buttons&1))return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.hypot(dx,dy)<4)return
  drag.moved=true
  board.setPointerCapture(e.pointerId)
  const scale=viewport()
  center=[Math.max(2480,Math.min(2980,drag.center[0]-dx/scale)),Math.max(900,Math.min(1300,drag.center[1]-dy/scale))]
  viewport()
}
function scaleBy(n){
  // lobster-trace: hh.play.bundle
  zoom=Math.max(.72,Math.min(1.65,zoom*n));viewport()
}
$('minus').onclick=()=>scaleBy(.85)
$('plus').onclick=()=>scaleBy(1/.85)
$('fit').onclick=()=>{center=[2730,1100];zoom=1;viewport()}
$('help').onclick=()=>$('info').showModal()
$('reset').onclick=()=>$('restart').showModal()
$('restart').onclose=()=>{if($('restart').returnValue==='yes')reset()}
window.onresize=viewport
render()
