const $=id=>document.getElementById(id)
const g=createGame(data), board=$('board'), map=data.map
const db=storage({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},g)
const escape=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const color=f=>f==='PLA'?'#a33326':'#235989'
const phaseLabels=['准备','后勤','增援','解一 · 移动 / 战斗','蒋一 · 战斗','解二 · 移动 / 战斗','蒋二 · 移动','结束']
const modes={loss:'分配损失',retreat:'选择撤退格',advance:'战后挺进',reroll:'工兵协助',defend:'守方应战'}
let s=g.start(),saved='新局 · 行动后自动保存',warn=false
try{const file=db.load();if(file){s=file;saved='已恢复上次对局'}}catch{warn=true;saved='无法读档，请检查本地存储或导出备份'}
let hex=null,id=null,to=null,rail=false,ids=[],opt={},ranges={},zones=false,hq=false
let center=[2740,1080],zoom=1,drag=null
const all=()=>g.list(s).filter(u=>u.hex)
const ready=()=>s.pending?.side||g.side(s)
const fighting=()=>s.phase===4||s.combat
const note=t=>$('notice').textContent=t
const title=(label,sub='')=>'<div class="row"><span>◆　'+(g.army[ready()]||'双方')+'</span><small>'+sub+'</small></div><h2>'+label+'</h2>'
const button=(key,text,style='',disabled=false)=>'<button data-action="'+key+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+text+'</button>'
const options=html=>'<div class="options">'+html+'</div>'
const info=t=>'<div class="readout">'+t+'</div>'
const label=h=>h+' '+(map[h].name??'')
function modal(html,yes){
  $('body').innerHTML=html+(yes?options('<button id="no">取消</button><button id="yes" class="primary">确认</button>'):'')
  $('modal').showModal()
  if(yes){
    $('no').onclick=()=>$('modal').close()
    $('yes').onclick=()=>{$('modal').close();yes()}
  }
}
$('close').onclick=()=>$('modal').close()
function sync(){
  // lobster-trace: hh.save.failure
  warn=!db.save(s)
  saved=warn?'未保存 · 点击重试，或导出存档':'✓ 已自动保存 · 点击重试保存'
  $('saveState').textContent=saved
  $('saveState').classList.toggle('warn',warn)
}
function clearSelection(){
  hex=id=to=null;ids=[];opt={};rail=false;ranges={}
}
function act(type,args={}){
  // lobster-trace: hh.save.pending
  // lobster-trace: hh.save.undo
  try{
    const moving=s.units[id]
    s=g.apply(s,{...args,type,version:s.rev})
    clearSelection()
    if(type==='move' && !s.pending && !s.units[moving.id].done){
      id=moving.id;hex=s.units[id].hex
    }
    sync();render()
    document.querySelector('aside').scrollTop=0
  }catch(e){note(e.message)}
}
function card(u,chosen=false,key='unit',disabled=false){
  const marks=[u.done?'已行动':'',u.status===2?'失能':u.status?'疲惫':'',u.spent?'已支援':'',u.flipped?'已突击':''].filter(Boolean)
  const text='<img alt="" src="'+pictures[u.id]+'"><span>'+u.name+'　'+u.hex+
    '<small>兵 '+u.steps+'　攻 '+g.stat(u,'attack')+'　防 '+g.stat(u,'defense')+'　余力 '+u.mp+(marks.length?' · '+marks.join(' '):'')+'</small></span>'+
    (disabled?'':'<em>'+(chosen?'✓':'')+'</em>')
  return button(key+':'+u.id,text,'unit'+(chosen?' on':''),disabled)
}
function idlePhase(){
  const details={
    0:['准备阶段','开始本回合。按 11 月规则掷两枚骰子，重置蒋军空军点数。','掷骰并进入后勤'],
    1:['后勤检查','本自由局假定双方有补给。可切换指挥范围检查脱离编制的单位。剧本运输线与孤立裁决将在 M3 加入。','进入增援'],
    2:['增援阶段','本局使用固定的 17 枚部队，无场外增援。可在战斗中累计俘虏补员点，补员使用将在 M3 加入。','解放军开始行动'],
    7:['结束阶段','恢复本回合使用过的指挥部和炮兵支援，清理空置工事。自由推演无固定终局，可继续下一回合。','进入下一回合']
  }
  const [name,desc,go]=details[s.phase]
  return title(name,'第 '+s.turn+' 回合')+'<p>'+desc+'</p>'+options(button('next',go,'primary'))+
    '<h4>在场兵力</h4>'+['PLA','KMT'].map(f=>{
      const us=all().filter(u=>u.side===f)
      return info(g.army[f]+'　'+us.length+' 枚　兵力 '+us.reduce((a,u)=>a+u.steps,0)+' 点')
    }).join('')+(hex?stack(hex,true):'<p>可点选地图查看地形和算子。</p>')
}
function stack(h,read=false){
  const a=map[h],us=g.at(s,h)
  const t=a.town?'重镇 · '+g.army[s.control[h]||'KMT']+'控制':a.village?'村县':a.water?'湖海禁入':a.terrain==='mountain'?'山地':'平地'
  return '<h4>'+label(h)+' · '+t+'</h4>'+us.map(u=>card(u,u.id===id,'unit',read||u.side!==ready()||u.done)).join('')
}
function movement(){
  // lobster-trace: hh.move.stop
  // lobster-trace: hh.move.rail
  const u=s.units[id]
  let html=title('移动部署',s.phase===6?'仅可移动':'先移动，后战斗')
  if(!u)html+='<p>选择己方算子，再点亮起的格子预览路径。切换单位后，上一枚结束移动。</p>'
  if(hex)html+=stack(hex)
  if(u){
    const limit=u.side==='KMT'&&!['armor','cavalry','mech_infantry'].includes(u.type)?' · 剩余 '+Math.max(0,u.quality-u.walked)+' 格':''
    html+='<p>'+u.formation+' · '+Object.keys(ranges).length+' 个可达格'+limit+'</p>'
    if(s.phase===6)html+='<div class="two">'+button('rail',rail?'改为普通移动':'铁路运输 · 余 '+s.rail+' 点')+'</div>'
    if(u.status)html+=button('rest','放弃行动并休整','next')
    const r=ranges[to]
    if(r){
      html+=info('<div class="path">'+[hex,...r.path].join(' → ')+'</div>'+(rail?'铁路运输':r.dice?'需 '+r.cost+' + '+r.dice+'D6 点，可能失败':'费用 '+r.cost+' 点 · 剩余 '+(u.mp-r.cost))+(r.stop?' · 进入敌控即停':''))
      html+=options(button('clear','取消')+button('move',rail?'确认铁运':'确认移动','primary'))
    }else html+=info('绿色数字为移动费用，橙色骰子表示需判定。')
  }else if(!hex){
    html+='<h4>可选部队</h4>'+all().filter(u=>u.side===ready()&&!u.done).map(u=>card(u)).join('')
  }
  return html
}
function support(team,h,defense){
  // lobster-trace: hh.battle.support
  const side=s.units[team[0]].side,avail=g.supporters(s,team,h)
  let html=''
  const tick=(name,k,text,checked)=>'<label><input type="checkbox" data-key="'+name+'" value="'+k+'" '+(checked?'checked':'')+'> '+text+'</label>'
  if(side==='KMT'&&s.air>=2)html+=tick('air','air','调用空军 · 花费 2 点，战力 +2',opt.air)
  for(const u of avail)html+=tick('support',u.id,u.name+' · 骰点 '+(defense?'−':'+')+u.support,opt.support?.includes(u.id))
  if(!defense)for(const u of team.map(k=>s.units[k]).filter(u=>['armor','mech_infantry'].includes(u.type)))
    html+=tick('armor',u.id,u.name+' 装甲突击 · 骰点 +1',opt.armor?.includes(u.id))
  if(defense&&map[h].town)html+='<label>防御加倍 <select id="town">'+team.map(k=>'<option value="'+k+'" '+(opt.town===k?'selected':'')+'>'+s.units[k].name+'</option>').join('')+'</select></label>'
  return html?'<h4>战斗修正</h4>'+html:''
}
function summary(team,h,off,def){
  // lobster-trace: hh.battle.shift
  try{
    const p=g.odds(s,team,h,off,def)
    return info('攻 '+p.attack+'　防 '+p.defense+'　<b>'+p.column.replace('/',':')+'</b>　骰点 '+(p.modifier>=0?'+':'')+p.modifier+
      (p.reasons.length?'<br>'+p.reasons.join(' · '):''))+
      options(button(def?'abort':'clear',def?'取消交战':'重选目标')+
        button(def?'defend':'attack',def?'掷骰裁决':'交给守方确认','primary'))
  }catch(e){return info(escape(e.message))+button(def?'abort':'clear',def?'取消交战':'重选目标')}
}
function attackers(h){
  return all().filter(u=>{
    if(!Object.values(map[h].n).includes(u.hex))return false
    try{g.eligible(s,u,'attack');return true}catch{return false}
  })
}
function fight(){
  // lobster-trace: hh.turn.formation
  let html=title('战斗行动','先选敌方目标')
  if(!to){
    const targets=[...new Set(all().filter(u=>u.side!==ready()&&attackers(u.hex).length).map(u=>u.hex))]
    html+='<p>点选金框敌军，选择相邻部队发起进攻。已移动的编制不能参战。</p>'
    html+=targets.length?targets.map(h=>button('target:'+h,'进攻 '+label(h)+' · '+g.at(s,h).length+' 枚','next')).join(''):info('没有可由相邻单位发起的进攻，可结束阶段。')
    if(hex)html+=stack(hex,true)
    for(const u of all().filter(u=>u.side===ready()&&u.status&&!u.done&&!u.walked))
      html+=button('rest:'+u.id,u.name+' · 休整','next')
    return html
  }
  const choices=attackers(to)
  html+=stack(to,true)+'<h4>选择进攻部队</h4>'+choices.map(u=>card(u,ids.includes(u.id),'join')).join('')
  if(ids.length)html+=support(ids,to,false)+summary(ids,to,opt)
  else html+=options(button('clear','取消目标'))
  return html
}
function pending(){
  // lobster-trace: hh.save.pending
  // lobster-trace: hh.battle.loss
  // lobster-trace: hh.battle.retreat
  // lobster-trace: hh.battle.advance
  const p=s.pending
  let html=title(modes[p.kind],'请对应玩家操作')
  if(p.kind==='defend'){
    const team=g.at(s,p.to).map(u=>u.id)
    return html+'<p>'+p.ids.map(k=>s.units[k].name).join('、')+' 进攻 '+p.to+'。守方确认修正后掷骰。</p>'+
      stack(p.to,true)+support(team,p.to,true)+summary(p.ids,p.to,p.off,opt)
  }
  if(s.last&&p.kind!=='reroll'){
    const r=s.last
    html+='<div class="result">'+g.army[r.side]+'进攻 '+r.to+' · '+r.column+'<br>骰 '+r.raw+' → '+r.roll+'　<b>'+r.result+'</b></div>'
  }
  html+='<p>'+({loss:'按兵力及参战数值筛选后，选择一枚承担 1 点损失。',retreat:'请选择守军撤退位置，金框为可选格。',advance:'可逐枚挺进，也可直接结束战斗。',reroll:'渡河失败。工兵允许重掷一次。'})[p.kind]+'</p>'
  for(const k of p.options)html+=s.units[k]?card(s.units[k],false,'choose'):button('choose:'+k,({retry:'重新掷骰',stop:'放弃重掷',skip:'结束挺进'})[k]||'撤至 '+label(k),'next')
  return html
}

function render(){
  note('')
  document.body.classList.toggle('blue',ready()==='KMT')
  $('round').textContent='第 '+s.turn+' 回合'
  $('steps').innerHTML=phaseLabels.map((p,i)=>'<li class="'+(s.phase===i?'current':'')+'">'+(i<s.phase?'✓ ':'')+p+'</li>').join('')
  $('steps').querySelector('.current').scrollIntoView({block:'nearest',inline:'center'})
  $('supply').innerHTML='<span>蒋军空军 <b>'+s.air+'</b></span><span>解放军补员 <b>'+s.replacements+'</b></span><span>骰次 <b>'+s.cursor+'</b></span>'
  $('undo').disabled=!s.undo
  ranges=id?g.routes(s,id,rail):{}
  const actions=g.side(s)&&!s.pending?'<div class="two">'+
    (g.side(s)==='PLA'&&!s.combat?button('combat','转入战斗'):'')+button('end','结束本阶段 →')+'</div>':''
  $('action').innerHTML=actions+(s.pending?pending():!g.side(s)?idlePhase():fighting()?fight():movement())
  $('log').innerHTML=s.log.length?s.log.slice(-5).reverse().map(t=>'<div class="entry">'+escape(t)+'</div>').join(''):'本局尚未行动 · 建议先查看规则说明。'
  $('saveState').textContent=saved
  $('saveState').classList.toggle('warn',warn)
  draw()
}
function selectHex(h,unit){
  if(s.pending){
    if(s.pending.kind==='retreat'&&s.pending.options.includes(h))act('choose',{value:h})
    else note('请先在操作栏完成当前裁决。')
    return
  }
  if(!rail && fighting() && ready() && g.at(s,h).some(u=>u.side!==ready())){
    if(!attackers(h).length){note('没有相邻且可行动的攻击单位。');return}
    clearSelection();to=h
  }else if(id&&ranges[h]&&!unit)to=h
  else{
    clearSelection();hex=h
    if(g.side(s)&&!fighting()){
      id=unit??g.at(s,h).find(u=>u.side===ready()&&!u.done)?.id
      if(!id&&!g.at(s,h).length)note('不可达')
    }
  }
  render()
}
$('action').onclick=e=>{
  const key=e.target.closest('[data-action]')?.dataset.action
  if(!key)return
  const [cmd,k]=key.split(':')
  switch(cmd){
    case 'unit':selectHex(s.units[k].hex,k);break
    case 'target':selectHex(k);break
    case 'join':ids=ids.includes(k)?ids.filter(x=>x!==k):[...ids,k];opt={};render();break
    case 'rail':rail=!rail;to=null;render();break
    case 'move':act(rail?'rail':'move',{id,path:ranges[to].path});break
    case 'rest':act('rest',{id:k||id});break
    case 'attack':act('attack',{ids,to,...opt});break
    case 'defend':act('defend',opt);break
    case 'abort':act('cancel');break
    case 'choose':act('choose',{value:k});break
    case 'clear':clearSelection();render();break
    case 'combat':modal('<h2>转入战斗？</h2><p>本阶段不能再移动。已选择移动的编制不能进攻。</p>',()=>act('combat'));break
    case 'end':modal('<h2>结束当前行动？</h2><p>未执行的行动将放弃。下一阶段为'+g.phases[s.phase+1]+'。</p>',()=>act('next'));break
    case 'next':act('next');break
  }
}
$('action').onchange=e=>{
  const el=e.target,key=el.dataset.key
  if(el.id==='town')opt.town=el.value
  else if(key==='air')opt.air=el.checked
  else if(key)opt[key]=[...$('action').querySelectorAll('input[data-key="'+key+'"]:checked')].map(x=>x.value)
  render()
}
const points='60,0 30,52 -30,52 -60,0 -30,-52 30,-52'
const mark=(h,stroke,fill,width=2)=>'<polygon transform="translate('+map[h].x+' '+map[h].y+')" points="'+points+'" stroke="'+stroke+'" fill="'+fill+'" stroke-width="'+width+'"/>'
const text=(x,y,t,size=13,ink='#233638')=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-weight="bold" font-size="'+size+'" fill="'+ink+'" stroke="#fff9e6" stroke-width="3" paint-order="stroke">'+t+'</text>'
function view(){
  const scale=Math.min(board.clientWidth/655,board.clientHeight/795)*zoom
  const w=board.clientWidth/scale,h=board.clientHeight/scale
  center[0]=Math.max(0,Math.min(4380,center[0]))
  center[1]=Math.max(0,Math.min(2642,center[1]))
  board.setAttribute('viewBox',[center[0]-w/2,center[1]-h/2,w,h].join(' '))
  return scale
}
function draw(){
  // lobster-trace: hh.move.zoc
  // lobster-trace: hh.move.town
  // lobster-trace: hh.turn.command
  view()
  let layer=''
  if(zones)for(const f of ['PLA','KMT'])for(const h of g.zoc(s,f))layer+=mark(h,color(f),color(f)+'2a')
  if(hq)for(const u of all().filter(u=>u.type==='hq')){
    for(const h of Object.keys(map))if(g.dist(h,u.hex)<=u.range)layer+=mark(h,color(u.side),color(u.side)+'10',1)
  }
  for(const [h,f] of Object.entries(s.control))layer+=text(map[h].x-24,map[h].y-15,f==='KMT'?'蒋':'解',14,color(f))
  for(const [h,r] of Object.entries(ranges)){
    const a=map[h],uncertain=r.dice>0
    layer+=mark(h,uncertain?'#ac7226':'#2a7467',uncertain?'#dea24354':'#68b59666')
    layer+=text(a.x,a.y+5,uncertain?r.dice+'D6':rail?'铁':r.cost,18)
  }
  if(to&&ranges[to]){
    const path=[hex,...ranges[to].path].map(h=>map[h].x+','+map[h].y).join(' ')
    layer+='<polyline points="'+path+'" fill="none" stroke="#234f4b" stroke-width="5" stroke-dasharray="8 6"/>'
  }
  const p=s.pending
  if(p?.kind==='retreat')for(const h of p.options)layer+=mark(h,'#975f09','#ffdc7177',4)
  if(p?.kind==='defend'||to&&ids.length){
    const target=p?.to??to
    for(const k of p?.ids??ids){
      const a=map[s.units[k].hex],b=map[target]
      layer+='<line x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'" stroke="'+color(g.side(s))+'" stroke-width="6" stroke-dasharray="8 4"/>'
    }
  }
  for(const h of new Set(all().map(u=>u.hex))){
    const us=g.at(s,h),a=map[h],f=us[0].side,ink=color(f)
    const u=us.find(x=>x.id===id||ids.includes(x.id))??us[0]
    const active=h===hex||us.some(x=>ids.includes(x.id))
    const target=!p&&fighting()&&f!==ready()&&attackers(h).length>0
    if(active)layer+=mark(h,ink,ink+'2f',3)
    if(target||p?.to===h)layer+=mark(h,'#bb820c','#ffca4b40',3)
    const badge=us.some(x=>x.status===2)?'失':us.some(x=>x.status)?'疲':us.some(x=>x.steps<data.units[x.id].steps)?'损':us.every(x=>x.done)?'✓':''
    const caption=us.map(x=>x.name+' 兵力 '+x.steps).join('、')
    layer+='<g class="piece" transform="translate('+a.x+' '+a.y+')" role="button" tabindex="0" data-h="'+h+'" aria-label="'+h+' '+caption+'"><title>'+caption+'</title>'+
      (us.length>1?'<rect x="-36" y="-36" width="60" height="60" rx="5" fill="#fff1ca" stroke="'+ink+'" stroke-width="2"/>':'')+
      '<rect x="-31" y="-31" width="62" height="62" rx="5" fill="#ead8b0" stroke="'+ink+'" stroke-width="3"/>'+
      '<image href="'+pictures[u.id]+'" x="-33" y="-33" width="66" height="66"/>'+
      '<rect x="-24" y="29" width="48" height="16" rx="3" fill="'+ink+'"/><text y="41" text-anchor="middle" fill="white" font-weight="bold" font-size="13">'+h+'</text>'+
      (us.length>1?'<circle cx="28" cy="-28" r="12" fill="'+ink+'" stroke="white"/><text x="28" y="-23" text-anchor="middle" fill="white" font-size="14">'+us.length+'</text>':'')+
      (badge?text(-30,-23,badge,16):'')+'</g>'
  }
  if(to)layer+=mark(to,'#915600','#ffd37622',5)
  $('overlay').innerHTML=layer
}
board.onkeydown=e=>{if(e.key==='Enter'&&e.target.dataset.h)selectHex(e.target.dataset.h)}
const coords=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse())
function hit(e){
  const {x,y}=coords(e)
  return Object.keys(map).find(h=>{
    const a=Math.abs(map[h].x-x),b=Math.abs(map[h].y-y)
    return b<=52&&a+b/Math.sqrt(3)<=60
  })
}
board.onpointerdown=e=>{
  drag={x:e.clientX,y:e.clientY,c:[...center],moved:false}
  board.setPointerCapture(e.pointerId)
}
board.onpointermove=e=>{
  if(!drag){const h=hit(e);if(h)$('loc').textContent=label(h);return}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.hypot(dx,dy)<4)return
  drag.moved=true
  const scale=view()
  center=[drag.c[0]-dx/scale,drag.c[1]-dy/scale];view()
}
board.onpointerup=e=>{
  if(drag&&!drag.moved){
    const h=hit(e)
    if(h)selectHex(h)
  }
  drag=null
}
board.onpointercancel=()=>drag=null
function magnify(n){zoom=Math.max(.1,Math.min(3,zoom*n));view()}
board.onwheel=e=>{
  e.preventDefault()
  const point=coords(e)
  magnify(e.deltaY<0?1.18:1/1.18)
  const after=coords(e)
  center=[center[0]+point.x-after.x,center[1]+point.y-after.y];view()
}
$('plus').onclick=()=>magnify(1.25)
$('minus').onclick=()=>magnify(.8)
$('fit').onclick=()=>{center=[2740,1080];zoom=1;view()}
$('full').onclick=()=>{
  center=[2190,1321]
  zoom=Math.min(board.clientWidth/4380,board.clientHeight/2642)/Math.min(board.clientWidth/655,board.clientHeight/795)
  view()
}
$('zones').onclick=()=>{$('zones').setAttribute('aria-pressed',zones=!zones);draw()}
$('hq').onclick=()=>{$('hq').setAttribute('aria-pressed',hq=!hq);draw()}
window.onresize=view
$('undo').onclick=()=>act('undo')
$('saveState').onclick=sync
$('reset').onclick=()=>modal('<h2>新建推演？</h2><p>当前自动存档会被覆盖。需要保留时请先导出。</p>',()=>{
  s=g.start();clearSelection();sync();$('fit').click();render()
})
$('save').onclick=()=>{
  const a=document.createElement('a')
  a.download='碾庄集-M2-回合'+s.turn+'-'+s.rev+'.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('load').onclick=()=>$('file').click()
async function importSave(input){
  // lobster-trace: hh.save.invalid
  const file=input.files[0];if(!file)return
  try{
    const loaded=g.restore(await file.text())
    modal('<h2>载入第 '+loaded.turn+' 回合？</h2><p>'+g.phases[loaded.phase]+'阶段。将替换当前自动存档。</p>',()=>{
      s=loaded;clearSelection();sync();render()
    })
  }catch{note('文件损坏或版本不匹配，已保留当前对局。')}
  input.value=''
}
$('file').onchange=e=>importSave(e.target)
$('history').onclick=()=>modal('<h2>本局行动记录</h2>'+s.log.slice().reverse().map(x=>'<div class="entry">'+escape(x)+'</div>').join(''))
$('help').onclick=()=>modal('<h2>碾庄集 · 自由推演</h2><p>双方同机轮流操作。固定初始部队，自由选择路线和战斗。准备阶段结算空军点。后勤与增援暂不裁决，本局不判胜负。</p>'+
  '<h3>移动与控制</h3><p>点己方堆叠，在侧栏选择一枚，再选目标格并确认。可连续移动同一枚，换人行动即结束前一枚移动。绿色为确定费用，橙色为渡河判定。铁路运输按地图铁路边，蒋军每阶段最多 2 点兵力。</p>'+
  '<h3>战斗与交接</h3><p>解放军先移动，转战斗后禁止再移动。移动编制不能进攻。蒋军第一行动只能战斗，第二行动只能移动。选金框敌军后可多选参战单位。按提示交给守方选择支援，再掷骰。</p>'+
  '<p>战果左攻右守，o 为疲惫、r 为失能、下划线为撤退。按优先级分配损失，同级由玩家选择。算子使用正面图，损失扣兵力，背面数值未建模。点指挥范围显示几何距离，不代表通过补给检查。</p>'+
  '<h3>保存与恢复</h3><p>每次确认后自动保存，刷新续玩。仅可撤回上一次未掷骰且未交接的移动或休整。建议退出前导出 JSON 备份。鼠标滚轮缩放，拖动平移。</p>')
render()
