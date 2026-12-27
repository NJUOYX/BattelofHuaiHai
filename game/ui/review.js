function createReview({$,game,state,map,esc,color,poly,opponent,label,outcomeReasons}){
  // lobster-trace: hh.review.timeline
  const dialog=$('revDialog'),sides=['PLA','KMT']
  let ix,cursor,timer,playing=false,focus=false
  const army=k=>game().army[k]
  const option=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>'
  const pair=p=>p.join(' / ')
  const names={start:'记录起点',move:'行军',rail:'铁路机动',attack:'发起进攻',assign:'分配初损',swap:'调换部队',face:'调整朝向',assembly:'集结',fort:'调整工事',defend:'应战',cancel:'取消进攻',loss:'分配损失',retreat:'撤退',advance:'挺进',next:'推进阶段',evade:'提前转移',reroll:'渡河重掷',repair:'补员',reinforceCombat:'增援战斗',reinforce:'增援',seal:'确认部署',place:'部署',mark:'占领标记',combat:'转入战斗',rest:'休整',build:'筑垒',demolish:'拆除工事',promote:'荣升主力',exitBoard:'撤离',order:'空投手谕',toggleOption:'调整规则',airdrop:'空投',flip:'翻面',sweep:'扫荡',politics:'政治攻势',rebuild:'重建',wave:'增援批次',transferSupply:'转移补给',restoreTank:'恢复坦克',reserveRest:'预备队休整',transport:'运输',reorg:'重组',truce:'休战',earlyFlank:'提前侧击'}
  const city=c=>'第 '+c.turn+' 回合 · '+label(c.hex)+' '+army(c.from)+' → '+army(c.to)
  function fight(b){
    // lobster-trace: hh.review.battle
    return army(b.side)+'进攻 '+label(b.hex)+' · 攻防 '+b.attack+'∶'+b.defense+' · '+b.column+
      ' · 骰 '+b.raw+(b.raw===b.roll?'':' → '+b.roll)+' · '+b.result+' · 双方损失 '+pair(b.loss)+' '+b.follow.join('、')
  }
  function report(){
    // lobster-trace: hh.review.report
    const s=ix.state
    const lines=[$('revTitle').textContent,$('revScope').textContent,'统计顺序为解放军 / 蒋军。损失按实际损失步数累计，补员不冲抵。未裁决的攻击不计战斗。',
      '胜利点 '+s.vp.PLA+' / '+s.vp.KMT+'　清算 '+s.liquidation+'　累计损失 '+pair(ix.totals.at(-1))]
    let previous=[0,0]
    for(const t of ix.turns){
      const delta=t.loss.map((n,i)=>n-previous[i])
      previous=t.loss
      lines.push('','第 '+t.turn+' 回合　胜利点 '+pair(t.vp)+'　当回合损失 '+pair(delta)+'　累计损失 '+pair(t.loss)+'　战斗 '+t.combat+'　重镇易手 '+t.changes)
      for(const b of ix.battles)if(b.turn===t.turn)lines.push('战斗 #'+b.i+' '+fight(b))
      for(const c of ix.cities)if(c.turn===t.turn)lines.push('易手 #'+c.i+' '+city(c))
    }
    lines.push('','全局计分明细')
    for(const e of s.ledger)if(e)lines.push('第 '+e.turn+' 回合 '+army(e.side)+' '+e.delta+' VP · '+e.id+' '+(e.clause||''))
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}))
    a.download='淮海战役-战果报告-'+s.turn+'.txt';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  function draw(f,h){
    // lobster-trace: hh.review.map
    const pos=reviewFrame(ix,cursor),filter=$('revFormation').value
    pos.options={maintainTraffic:f.traffic}
    let svg=''
    for(const side of sides){
      for(const k of game().zoc(pos,side))svg+=poly(k,color(side),color(side)+'38',6)
    }
    for(const [k,p] of Object.entries(map))if(p.town){
      svg+='<path transform="translate('+(p.x+26)+' '+(p.y-26)+')" d="M0 22V-18L34 -7L0 5" stroke="white" stroke-width="4" fill="'+color(pos.control[k])+'"/>'
    }
    const point=k=>map[k].x+','+map[k].y
    for(const p of ix.paths){
      if(p.i>cursor)break
      if(filter&&filter!==p.side+':'+p.formation)continue
      svg+='<polyline points="'+p.path.map(point).join(' ')+'" fill="none" stroke="'+color(p.side)+'" stroke-width="'+(p.i===cursor?19:10)+'" opacity="'+(p.i===cursor?1:.55)+'" stroke-linejoin="round"/>'
    }
    const stacks={}
    for(const u of Object.values(pos.units)){
      const stack=stacks[u.hex]??={steps:0,side:u.side,lit:false}
      stack.steps+=u.steps
      if(!filter||filter===u.side+':'+u.formation)stack.lit=true
    }
    for(const [k,u] of Object.entries(stacks)){
      svg+='<g data-hex="'+k+'" transform="translate('+point(k)+')" opacity="'+(u.lit?1:.32)+'"><circle r="32" stroke="white" stroke-width="5" fill="'+color(u.side)+'"/><text y="13" fill="white" font-size="38" text-anchor="middle" font-weight="bold">'+u.steps+'</text></g>'
    }
    for(const k of f.fight?.origins||[])svg+='<path d="M'+point(k)+' L'+point(f.fight.hex)+'" stroke="#ffbd32" stroke-width="12" stroke-dasharray="18 8"/>'
    if(h)svg+='<circle cx="'+map[h].x+'" cy="'+map[h].y+'" r="56" fill="none" stroke="#ed9300" stroke-width="11"/>'
    $('revInk').innerHTML=svg
    $('revBoard').setAttribute('viewBox',focus&&h?[Math.max(0,Math.min(2780,map[h].x-800)),Math.max(0,Math.min(1642,map[h].y-500)),1600,1000].join(' '):'0 0 4380 2642')
  }
  function curve(){
    // lobster-trace: hh.review.loss
    const max=Math.max(1,...ix.totals.at(-1)),x=i=>24+262*i/Math.max(1,ix.frames.length-1)
    const y=n=>85-n*73/max
    let svg='<path d="M24 12H286M24 85H286" stroke="#c9c2ac"/><text y="16">'+max+'</text><text y="88">0</text>'
    sides.forEach((side,n)=>{
      svg+='<polyline fill="none" stroke="'+color(side)+'" stroke-width="3" '+(n?'stroke-dasharray="5 3" ':'')+'points="'+ix.totals.map((p,i)=>x(i)+','+y(p[n])).join(' ')+'"/>'
    })
    $('revCurve').innerHTML=svg+'<path d="M'+x(cursor)+' 6v86" stroke="#58441c" stroke-width="2"/>'
  }
  function show(i,target){
    // lobster-trace: hh.review.timeline
    cursor=i
    const f=ix.frames[i],path=f.paths?.[0],h=target||f.fight?.hex||f.target||path?.[2].at(-1)||(i?f.units[0]?.[1]:null)
    $('revSlider').value=i;$('revTurn').value=f.turn
    $('revPrev').disabled=$('revFirst').disabled=!i
    $('revNext').disabled=$('revLast').disabled=i===ix.frames.length-1
    $('revStamp').textContent='#'+i+' / '+(ix.frames.length-1)+'　第 '+f.turn+' 回合 · '+(f.open?'部署':game().phases[f.phase])+'　'+(f.actor?army(f.actor):'')+(f.fight?'进攻裁决':names[f.kind]||f.kind)+' '+(!path&&f.unit?ix.state.units[f.unit].name+' ':'')+(path?ix.state.units[path[0]].name+' '+path[2].join(' → '):h?label(h):'')+(f.loss.some(Boolean)?'　损失 '+pair(f.loss):'')
    $('revStats').innerHTML=sides.map((side,n)=>'<div style="color:'+color(side)+'">'+army(side)+'　'+f.vp[n]+' VP<br><b>'+ix.totals[i][n]+'</b> 步</div>').join('')
    const b=ix.battles.filter(v=>v.i<=i).at(-1)
    $('revDetail').textContent=b?'第 '+b.turn+' 回合 · '+fight(b):'此时尚无战斗裁决'
    $('revBattle').value='';$('revCity').value=''
    draw(f,h);curve()
  }
  function stop(){
    // lobster-trace: hh.review.timeline
    playing=false
    if(typeof clearTimeout==='function')clearTimeout(timer)
    $('revPlay').textContent='播放'
  }
  function tick(){
    // lobster-trace: hh.review.timeline
    timer=setTimeout(()=>{
      if(!playing||!dialog.open)return
      show(cursor+1)
      if(cursor===ix.frames.length-1)stop()
      else tick()
    },Number($('revSpeed').value)||1200)
  }
  function open(){
    // lobster-trace: hh.review.timeline
    opponent.pause();stop()
    ix=reviewIndex(state(),map)
    const o=ix.state.outcome,last=ix.frames.length-1
    const result=o?(o.winner==='DRAW'?'平局':army(o.winner)+'获胜')+' · '+(outcomeReasons[o.reason]||o.label||o.reason):'进行中'
    $('revTitle').textContent=game().spec.title+'　'+result
    $('revScope').textContent=(ix.start?'旧档接续 · 仅统计接续后行动':'从开局记录')+'　'+last+' 步指令 · '+ix.battles.length+' 场战斗 · '+ix.cities.length+' 次重镇易手'
    $('revTurn').innerHTML=ix.turns.map(t=>option(t.turn,'第 '+t.turn+' 回合')).join('')
    $('revBattle').innerHTML=option('','定位战斗（'+ix.battles.length+'）')+ix.battles.map(b=>option(b.i,'#'+b.i+' 第 '+b.turn+' 回合 '+label(b.hex)+' '+b.result)).join('')
    $('revCity').innerHTML=option('','重镇易手（'+ix.cities.length+'）')+ix.cities.map(c=>option(c.i,city(c))).join('')
    const groups=new Map(ix.paths.map(p=>[p.side+':'+p.formation,army(p.side)+' · '+(p.formation||'直属')]))
    $('revFormation').innerHTML=option('','全部行军路线')+[...groups].map(([v,t])=>option(v,t)).join('')
    $('revFormation').value=''
    $('revSlider').max=last;$('revPlay').disabled=!last
    dialog.showModal();show(last)
  }
  function close(){
    // lobster-trace: hh.review.timeline
    stop();dialog.close()
  }
  dialog.onclose=stop
  $('revClose').onclick=close;$('revExport').onclick=report
  $('revPlay').onclick=()=>{
    if(playing)return stop()
    if(cursor===ix.frames.length-1)show(0)
    playing=true;$('revPlay').textContent='暂停';tick()
  }
  const seek=(i,h)=>{stop();show(i,h)}
  $('revSlider').oninput=e=>seek(Number(e.target.value))
  $('revTurn').onchange=()=>seek(ix.turns.find(t=>t.turn===Number($('revTurn').value)).first)
  for(const id of ['revCity','revBattle'])$(id).onchange=()=>{
    if(!$(id).value)return
    const i=Number($(id).value)
    seek(i,(id==='revCity'?ix.cities:ix.battles).find(v=>v.i===i).hex)
  }
  $('revFirst').onclick=()=>seek(0);$('revLast').onclick=()=>seek(ix.frames.length-1)
  $('revPrev').onclick=()=>seek(cursor-1);$('revNext').onclick=()=>seek(cursor+1)
  $('revFormation').onchange=()=>show(cursor)
  $('revZoom').onclick=()=>{focus=!focus;$('revZoom').textContent=focus?'全图':'跟随行动';show(cursor)}
  return {open,close}
}
