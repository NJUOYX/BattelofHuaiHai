// Unified die-face SVGs, plain-Chinese CRT decoding, and non-combat 1-6 decision tables.
function dieFaceSvg(n,size=24){
  // lobster-trace: hh.cinema.odds
  const v=Number(n)||1
  const s=Number(size)||24
  if(v>6){
    return '<svg class="die-svg die-cap" width="'+s+'" height="'+s+'" viewBox="0 0 40 40" aria-hidden="true">'+
      '<rect x="2" y="2" width="36" height="36" rx="8" fill="#7c271b" stroke="#f6d585" stroke-width="2.5"/>'+
      '<text x="20" y="27" text-anchor="middle" fill="#fff7dd" font-size="21" font-weight="900">'+v+'</text></svg>'
  }
  const clamped=Math.max(1,Math.min(6,v))
  const pips={
    1:[[20,20,4.8,'#b33022']],
    2:[[12,12,3.4,'#1c3030'],[28,28,3.4,'#1c3030']],
    3:[[11,11,3.3,'#1c3030'],[20,20,3.3,'#1c3030'],[29,29,3.3,'#1c3030']],
    4:[[12,12,3.4,'#1c3030'],[28,12,3.4,'#1c3030'],[12,28,3.4,'#1c3030'],[28,28,3.4,'#1c3030']],
    5:[[11,11,3.2,'#1c3030'],[29,11,3.2,'#1c3030'],[20,20,3.2,'#1c3030'],[11,29,3.2,'#1c3030'],[29,29,3.2,'#1c3030']],
    6:[[12,10,3.1,'#1c3030'],[28,10,3.1,'#1c3030'],[12,20,3.1,'#1c3030'],[28,20,3.1,'#1c3030'],[12,30,3.1,'#1c3030'],[28,30,3.1,'#1c3030']],
  }[clamped]
  return '<svg class="die-svg" width="'+s+'" height="'+s+'" viewBox="0 0 40 40" aria-hidden="true">'+
    '<rect x="2" y="3" width="36" height="35" rx="8" fill="#d9cbb0"/>'+
    '<rect x="2" y="2" width="36" height="34" rx="8" fill="#fffdf4" stroke="#b5a37e" stroke-width="2"/>'+
    pips.map(([cx,cy,r,fill])=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+fill+'"/>').join('')+
    '</svg>'
}

function decodeCrtCell(cell){
  // lobster-trace: hh.cinema.odds
  if(!cell)return {atkShort:'—',defShort:'—',atkText:'—',defText:'—',fullText:'—',tone:'neutral',raw:'—'}
  const a=cell.attacker||{},d=cell.defender||{}
  const sideText=(p,role)=>{
    const tags=[]
    if(p.loss>0)tags.push('损'+p.loss+'步')
    if(p.disorganize)tags.push('失能')
    else if(p.fatigue)tags.push('疲惫')
    if(p.retreat)tags.push('撤退')
    return role+(tags.length?tags.join('·'):'无损')
  }
  const sideShort=(p,role)=>{
    const bits=[]
    if(p.loss>0)bits.push('-'+p.loss)
    else bits.push('0')
    if(p.disorganize)bits.push('失')
    else if(p.fatigue)bits.push('疲')
    if(p.retreat)bits.push('退')
    return role+' '+bits.join('')
  }
  const aScore=(a.loss||0)*2+(a.disorganize?2:a.fatigue?1:0)
  const dScore=(d.loss||0)*2+(d.disorganize?2:d.fatigue?1:0)+(d.retreat?1.5:0)
  let tone='neutral'
  if(dScore>aScore&&dScore>0)tone='good'
  else if(aScore>dScore&&aScore>0)tone='bad'
  else if(aScore>0||dScore>0)tone='mix'
  const atkText=sideText(a,'攻方'),defText=sideText(d,'守方')
  return {
    atkShort:sideShort(a,'攻'),
    defShort:sideShort(d,'守'),
    atkText,defText,
    fullText:atkText+'；'+defText+'（原表 '+cell.raw+'）',
    tone,
    raw:cell.raw,
  }
}

function renderDieGuide(opts,esc){
  // lobster-trace: hh.cinema.odds
  const {title,subtitle='',modText='',faces=[],footer=''}=opts||{}
  const cards=faces.map(f=>{
    const tone=f.tone||'neutral'
    const mapTag=f.finalDie!==undefined&&f.finalDie!==f.die?'<span class="die-map">'+f.die+'→'+f.finalDie+'</span>':''
    const codeTag=f.rawCode?'<small class="die-raw">'+esc(f.rawCode)+'</small>':''
    return '<div class="dice-card tone-'+tone+'" title="'+esc(f.detail||f.label)+'">'+
      '<div class="dice-top">'+dieFaceSvg(f.die,24)+mapTag+'</div>'+
      '<b class="dice-lbl">'+esc(f.label)+'</b>'+
      (f.sub?'<span class="dice-sub">'+esc(f.sub)+'</span>':'')+
      codeTag+'</div>'
  }).join('')
  return '<div class="dice-board">'+
    '<div class="dice-head"><strong>'+esc(title||'掷骰判定对照')+'</strong>'+
    (modText?'<span class="die-mod">'+esc(modText)+'</span>':'')+'</div>'+
    (subtitle?'<div class="dice-subhead">'+esc(subtitle)+'</div>':'')+
    '<div class="dice-grid">'+cards+'</div>'+
    (footer?'<div class="dice-foot">'+esc(footer)+'</div>':'')+
    '</div>'
}

function decodeNonCombatRoll(after,cell,esc){
  // lobster-trace: hh.cinema.sequence
  const logLine=after?.log?.at?.(-1)||''
  if(!logLine)return ''
  let m
  if((m=logLine.match(/扫荡.*骰\s*(\d)\s*(消灭|未命中)/))){
    const n=Number(m[1]),ok=m[2]==='消灭'
    const strip=[1,2,3,4,5,6].map(d=>'<span class="nc-cell '+(d===n?'hit ':'')+(d===6?'tone-good':'tone-bad')+'"'+(d===n?' data-hit="'+d+'"':'')+'>'+d+'<b>'+(d===6?'消灭':'落空')+'</b></span>').join('')
    return '<div class="dice-stage"><div class="ds-left">'+dieFaceSvg(n,44)+'</div><div class="ds-body"><div class="ds-verdict '+(ok?'tone-good':'tone-bad')+'">扫荡判定：掷出 <b>'+n+'</b> 点 → '+(ok?'命中！消灭目标民兵':'未命中（仅 6 点生效）')+'</div></div></div><div class="nc-strip">'+strip+'</div>'
  }
  if((m=logLine.match(/政攻.*骰\s*(\d)\s*→\s*(\d+)\s*·\s*(.+)/))){
    const raw=Number(m[1]),fin=Number(m[2]),outcome=m[3]
    const ok=outcome.includes('投诚')||outcome.includes('疲惫')
    return '<div class="dice-stage"><div class="ds-left">'+dieFaceSvg(raw,44)+(raw!==fin?'<span class="ds-arrow">→ '+fin+'</span>':'')+'</div><div class="ds-body"><div class="ds-verdict '+(outcome.includes('投诚')?'tone-good':ok?'tone-mix':'tone-bad')+'">政攻判定：原骰 '+raw+(raw!==fin?' → 修正 '+fin:'')+' → '+esc(outcome)+'</div></div></div>'
  }
  if((m=logLine.match(/空投补给\s*(\S+)\s*·\s*骰\s*(\d)\s*(成功|失败)/))){
    const n=Number(m[2]),ok=m[3]==='成功'
    const strip=[1,2,3,4,5,6].map(d=>'<span class="nc-cell '+(d===n?'hit ':'')+(d===6?'tone-good':'tone-bad')+'"'+(d===n?' data-hit="'+d+'"':'')+'>'+d+'<b>'+(d===6?'补给+1':'失败')+'</b></span>').join('')
    return '<div class="dice-stage"><div class="ds-left">'+dieFaceSvg(n,44)+'</div><div class="ds-body"><div class="ds-verdict '+(ok?'tone-good':'tone-bad')+'">空投 '+esc(m[1])+'：掷出 <b>'+n+'</b> 点 → '+(ok?'成功！补给 +1':'失败（仅 6 点成功）')+'</div></div></div><div class="nc-strip">'+strip+'</div>'
  }
  if((m=logLine.match(/独立运输.*骰\s*(\d)/))){
    const n=Number(m[1]),ok=n>=4
    const strip=[1,2,3,4,5,6].map(d=>'<span class="nc-cell '+(d===n?'hit ':'')+(d>=4?'tone-good':'tone-bad')+'"'+(d===n?' data-hit="'+d+'"':'')+'>'+d+'<b>'+(d>=4?'有补给':'失败')+'</b></span>').join('')
    return '<div class="dice-stage"><div class="ds-left">'+dieFaceSvg(n,44)+'</div><div class="ds-body"><div class="ds-verdict '+(ok?'tone-good':'tone-bad')+'">运输支队：掷出 <b>'+n+'</b> 点 → '+(ok?'成功！本回合临时有补给':'失败（需 4–6 点）')+'</div></div></div><div class="nc-strip">'+strip+'</div>'
  }
  if((m=logLine.match(/渡河骰\s*([\d+]+)，需\s*(\d+)\s*点/))){
    const parts=m[1].split('+').map(Number),need=Number(m[2]),ok=!logLine.includes('失败')
    const diceHtml=parts.map(d=>dieFaceSvg(d,38)).join('')
    return '<div class="dice-stage"><div class="ds-left"><div style="display:flex;gap:4px">'+diceHtml+'</div></div><div class="ds-body"><div class="ds-verdict '+(ok?'tone-good':'tone-bad')+'">渡河判定：掷出 <b>'+esc(m[1])+'</b>（需 '+need+' 点） → '+(ok?'成功渡河':'渡河受阻')+'</div></div></div>'
  }
  return ''
}

// Enumerate independent, fair rolls. The two rules below only read units and options.
function combatDistribution(g,s,r,team,off,esc){
  // lobster-trace: hh.cinema.odds
  const dice=[1,2,3,4,5,6],option=!!s.options.tacticalOptions
  const scratch={units:s.units,options:s.options}
  const attackers=team.map(k=>s.units[k]),side=attackers[0].side
  const choices={...off,leadId:off.leadId||team[0]}
  let next=0,extra=[],count=0,atk=0,def=0,ret=0
  const rules=createFullRules({add(){},check(ok,msg){if(!ok)throw Error(msg)},roll:()=>extra[next++]})
  const results=new Map(),columns=[]
  for(const raw of dice){
    const cells=new Map()
    for(const co of s.options.coordination?dice:[1]){
      extra=[co];next=0
      const shift=rules.checkCoordination(scratch,attackers)
      for(const night of option&&off.nightRaid?dice:[0])for(const melee of option&&off.melee?dice:[0]){
        extra=[night,melee].filter(Boolean);next=0
        const t=rules.applyTacticalOptions(scratch,{...r,attackers:team},choices,raw)
        const die=Math.min(7,Math.max(1,t.die+(t.clearShifts?0:r.modifier)+shift+t.mod))
        const cell=g.cell(side,r.column,die)
        const a=Math.max(t.minAtkLoss,cell.attacker.loss),d=Math.max(t.minDefLoss,cell.defender.loss)
        const dec=decodeCrtCell(cell)
        const label=(a?'攻损'+a:'攻无损')+' / '+(d?'守损'+d:'守无损')+(cell.defender.retreat?' · 守撤退':'')
        cells.set(die,{raw:cell.raw,cell,dec})
        results.set(label,(results.get(label)||0)+1)
        count++;if(a)atk++;if(d)def++;if(cell.defender.retreat)ret++
      }
    }
    columns.push(cells)
  }
  const pct=v=>Number((100*v/count).toFixed(1))+'%'
  const rows=[...results].map(([label,n])=>'<div data-count="'+n+'"><span>'+esc(label)+'</span><meter min="0" max="'+count+'" value="'+n+'"></meter><b>'+pct(n)+'</b></div>').join('')
  const grid=columns.map((cells,i)=>{
    const [die,entry]=cells.entries().next().value
    const mixed=cells.size>1
    const dec=mixed?null:entry.dec
    const tone=mixed?'mix':dec.tone
    const tip=mixed
      ?[...cells].map(([n,e])=>n+' → '+e.dec.fullText).join('；')
      :'掷出 '+(i+1)+(die===i+1?'':'（修正后 '+die+'）')+'：'+dec.fullText
    const body=mixed
      ?'<b>多种可能</b><span class="dice-sub">受协同/战术影响</span>'
      :'<b>'+esc(dec.atkShort)+'</b><span class="dice-sub">'+esc(dec.defShort)+'</span>'
    const mapLabel=mixed?'':die===i+1?'':'→'+die
    return '<div class="dice-card tone-'+tone+'" data-crt="'+esc(mixed?'多种':entry.raw)+'" title="'+esc(tip)+'">'+
      '<div class="dice-top">'+dieFaceSvg(i+1,22)+'<small class="die-map">'+(i+1)+mapLabel+'</small></div>'+
      body+
      '<small class="die-raw">'+esc(mixed?'复合':entry.raw)+'</small></div>'
  }).join('')
  const modSign=r.modifier>=0?'+':''
  const header='<div class="dice-head"><strong>掷出 1–6 点结果对照</strong><span class="die-mod">战比 '+esc(r.column)+' · 修正 '+modSign+r.modifier+'</span></div>'+
    '<div class="dice-legend"><i class="lg-good">利攻</i><i class="lg-mix">互损</i><i class="lg-bad">利守</i><span>疲=疲惫 · 失=失能 · 退=撤退</span></div>'
  return '<div class="dice-board">'+header+'<div class="forecast dice-grid">'+grid+'</div>'+
    '<div class="dice-summary"><span>攻损 '+pct(atk)+'</span><span>守损 '+pct(def)+'</span><span>退令 '+pct(ret)+'</span></div></div>'+
    '<details class="oddsChart"><summary>展开概率明细 · 攻损 '+pct(atk)+' · 守损 '+pct(def)+' · 退令 '+pct(ret)+'</summary>'+rows+
    '<small>公平骰，按当前支援与战术选择计算。原表符号：攻 / 守，o 疲惫，r 失能，_ 撤退。退令未计免退、转移与额外追损。</small></details>'
}

function createCinema($,esc,thumb){
  // lobster-trace: hh.cinema.sequence
  // lobster-trace: hh.cinema.skip
  const mode=()=>$('showLevel').value||'normal'
  let length=0
  const skip=()=>{
    $('cue').setAttribute('data-show','brief')
    $('skipScene').hidden=true
    for(const motion of $('trails').querySelectorAll?.('animateMotion, set')||[])motion.endElement?.()
    length=0
  }
  $('skipScene').onclick=skip
  $('showLevel').onchange=skip
  const clear=()=>{skip();$('stages').innerHTML=''}
  const describe=(before,after,c,cell)=>{
    const changes=[]
    for(const u of Object.values(before.units)){
      const v=after.units[u.id]
      if(v&&u.steps>v.steps&&(u.hex||c.ids?.includes(u.id))){
        changes.push('<span class="turnFace '+(v.steps?'':'removed')+'">'+thumb(u)+'<em>'+v.steps+'</em></span>'+esc(u.name)+' '+u.steps+' → '+v.steps+(!v.steps?' 移除':''))
      }
    }
    const r=after.last
    let roll=''
    if(c.type==='defend'&&r&&after.pending?.kind!=='evade'&&r.to===before.pending?.to){
      const hitCell=cell(r.side,r.column,r.roll)
      const hitDec=decodeCrtCell(hitCell)
      const diff=r.roll-r.raw
      const table=Array.from({length:7},(_,i)=>{
        const n=i+1
        const cobj=cell(r.side,r.column,n)
        const d=decodeCrtCell(cobj)
        return '<span class="tone-'+d.tone+'" '+(r.roll===n?'data-hit="'+n+'"':'')+' title="'+esc(d.fullText)+'">'+
          '<em class="ht-die">'+n+'</em><b>'+esc(cobj.raw)+'</b><small>'+esc(d.atkShort)+'</small><small>'+esc(d.defShort)+'</small></span>'
      }).join('')
      roll='<div class="dice-stage">'+
        '<div class="ds-left"><strong>'+dieFaceSvg(r.raw,46)+'</strong>'+(diff?'<span class="ds-arrow">'+(diff>0?'+':'')+diff+' → '+r.roll+'</span>':'')+'</div>'+
        '<div class="ds-body"><div class="rollRow"><b>攻 '+r.attack+'　守 '+r.defense+'　战比 '+esc(r.column)+'</b><span>原骰 '+r.raw+' → 终值 '+r.roll+'</span></div>'+
        '<div class="ds-verdict tone-'+hitDec.tone+'">'+esc(hitDec.atkText)+' · '+esc(hitDec.defText)+' <small>（'+esc(r.result)+'）</small></div></div>'+
        '</div><div class="hitTable">'+table+'</div>'
    }else if(c.type==='reinforceCombat'&&r&&r.to===c.to){
      const hitCell=cell(r.side,r.column,r.roll)
      const hitDec=decodeCrtCell(hitCell)
      roll='<div class="dice-stage">'+
        '<div class="ds-left"><strong>'+dieFaceSvg(r.raw||r.roll,46)+'</strong></div>'+
        '<div class="ds-body"><div class="rollRow"><b>增援战斗 · 攻 '+r.attack+'　守 '+r.defense+'　'+esc(r.column)+'</b><span>骰 '+r.roll+'</span></div>'+
        '<div class="ds-verdict tone-'+hitDec.tone+'">'+esc(hitDec.atkText)+' · '+esc(hitDec.defText)+' <small>（'+esc(r.result)+'）</small></div></div></div>'
    }else if(['politics','sweep','airdrop','transport','move','choose'].includes(c.type)){
      roll=decodeNonCombatRoll(after,cell,esc)
    }
    return {roll,changes:changes.slice(0,3).join('　')}
  }
  const play=(data,speed,complex)=>{
    const level=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?'brief':mode()
    length=complex&&level!=='brief'?(level==='detail'?4200:2100)*(speed==='fast'?.32:speed==='slow'?1.5:1):0
    $('cue').setAttribute('data-show',level)
    $('cue').style?.setProperty?.('--beat',Math.round(length/6)+'ms')
    $('skipScene').hidden=!length
    $('stages').innerHTML=level==='brief'?'':'<div style="--beat:'+Math.round(length/6)+'ms">'+data.roll+(data.changes?'<div class="hits">'+data.changes+'</div>':'')+'</div>'
    $('stages').onanimationend=e=>{if(e.animationName==='sceneEnd')$('skipScene').hidden=true}
  }
  return {play,describe,clear,mode,delay:()=>length}
}
