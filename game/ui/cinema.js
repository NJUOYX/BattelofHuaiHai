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
        const key='攻损 '+a+' / 守损 '+d+(cell.defender.retreat?' · 退':'')
        cells.set(die,cell.raw)
        results.set(key,(results.get(key)||0)+1)
        count++;if(a)atk++;if(d)def++;if(cell.defender.retreat)ret++
      }
    }
    columns.push(cells)
  }
  const pct=v=>Number((100*v/count).toFixed(1))+'%'
  const rows=[...results].map(([label,n])=>'<div data-count="'+n+'"><span>'+label+'</span><meter min="0" max="'+count+'" value="'+n+'"></meter><b>'+pct(n)+'</b></div>').join('')
  const grid=columns.map((cells,i)=>{
    const [die,value]=cells.entries().next().value
    const mixed=cells.size>1
    return '<div data-crt="'+esc(mixed?'多种':value)+'" title="'+esc([...cells].map(([n,v])=>n+' → '+v).join('，'))+'"><small>'+(i+1)+(mixed?'':die===i+1?'':'→'+die)+'</small><b>'+esc(mixed?'多种':value)+'</b></div>'
  }).join('')
  return '<div class="forecast">'+grid+'</div><details class="oddsChart"><summary>攻损 '+pct(atk)+' · 守损 '+pct(def)+' · 退令 '+pct(ret)+'</summary>'+rows+'<small>公平骰，按当前支援与战术选择计算。损失指至少一点，退令按表列示，未计免退、转移和额外追损。原骰 → 修正骰，攻 / 守，o 疲惫，r 失能，_ 撤退。</small></details>'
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
      const table=Array.from({length:7},(_,i)=>{
        const n=i+1
        return '<span '+(r.roll===n?'data-hit="'+n+'"':'')+'>'+n+'<b>'+esc(cell(r.side,r.column,n).raw)+'</b></span>'
      }).join('')
      roll='<div class="rollRow"><b>攻 '+r.attack+'　守 '+r.defense+'　'+esc(r.column)+'</b><strong>'+r.raw+'</strong> → '+r.roll+'　'+esc(r.result)+'</div><div class="hitTable">'+table+'</div>'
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
