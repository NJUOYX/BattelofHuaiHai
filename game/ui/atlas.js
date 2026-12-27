function supplyTrail(map,from,goals,blocked,limit){
  // lobster-trace: hh.atlas.layers
  const queue=[[from]],seen=new Set([from])
  for(const path of queue){
    const h=path.at(-1)
    if(goals.has(h))return path
    if(path.length>limit)continue
    for(const n of Object.values(map[h].n)){
      if(seen.has(n)||map[n].water||blocked.has(n)&&!goals.has(n))continue
      seen.add(n);queue.push([...path,n])
    }
  }
  return []
}

function createAtlas({$,map,poly,color,esc,peripheral,jump,refresh}){
  // lobster-trace: hh.atlas.layers
  // lobster-trace: hh.atlas.mini
  const keys=Object.keys(map),sources=new Set(keys.filter(h=>map[h].source))
  const active=new Set()
  const layers={
    strength:['兵力','每格为双方各自的兵力总和，圆圈随兵力增大'],
    control:['控制','红蓝描边为控制区，金色为争夺格，城镇按归属着色'],
    threat:['威胁','以当前行动方为视角，非行动期以解放军为视角。橙色为敌军按新移动阶段普通行军可达范围，红框为原地相邻可攻格。含需判定路线，不计铁运'],
    supply:['补给','源为解放军补给源，数字为蒋军库存。虚线为当前地形下至指挥部或补给源的通路，孤为已裁决孤立'],
    command:['指挥','选中部队或所在格查看所属指挥部、范围和同编制连线'],
    formation:['编制','同色标识同一编制，选中格的同编制部队另加金框'],
    action:['行动','亮框为待行动，灰色为已动，剑号为相邻有可攻击目标'],
    objective:['目标','徐州 2 分，其他非外围重镇每四座 1 分，解放军占领蚌埠立即获胜'],
    terrain:['地形','蓝为河流，棕为铁路，灰为道路。选定单位后标注可达格的总费用或渡河判定']
  }
  const line=(path,ink,w=4,dash='')=>'<polyline points="'+path.map(h=>map[h].x+','+map[h].y).join(' ')+'" fill="none" stroke="'+ink+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>'
  const dot=(h,r,ink)=>'<circle cx="'+map[h].x+'" cy="'+map[h].y+'" r="'+r+'" fill="'+ink+'"/>'
  const text=(h,t,ink,dy=0,size=17)=>'<text x="'+map[h].x+'" y="'+(map[h].y+dy)+'" font-size="'+size+'" text-anchor="middle" font-weight="bold" stroke="#fff8df" stroke-width="4" paint-order="stroke" fill="'+ink+'">'+esc(t)+'</text>'
  let geography='',terrain='',stacks=[],prevScale=null,prevBadgeKey='',cache=null,lastMini='',lastMiniView='',lastState=null
  for(const h of keys){
    const m=map[h]
    for(const [dir,n] of Object.entries(m.n)){
      if(h>=n)continue
      if(m.rail.includes(dir))geography+=line([h,n],'#afa786',13)
      if(m.road.includes(dir)||m.rail.includes(dir))terrain+=line([h,n],m.rail.includes(dir)?'#784020':'#57554d',6)
      if(m.river.includes(dir)){
        const b=map[n],x=(m.x+b.x)/2,y=(m.y+b.y)/2,dx=(b.y-m.y)*.28,dy=(m.x-b.x)*.28
        terrain+='<path d="M'+(x-dx)+' '+(y-dy)+'L'+(x+dx)+' '+(y+dy)+'" stroke="#2087bc" stroke-width="7"/>'
      }
    }
    if(m.town)geography+=dot(h,32,'#f7d78c')
    if(m.terrain==='mountain')terrain+=text(h,'山','#603e20')
  }
  $('miniBase').innerHTML=geography
  $('layerGrid').innerHTML=Object.entries(layers).map(([k,[name]])=>'<button id="layer'+k+'" aria-pressed="false">'+name+'</button>').join('')
  for(const k of Object.keys(layers))$('layer'+k).onclick=()=>{
    if(active.has(k))active.delete(k);else active.add(k)
    $('layer'+k).setAttribute('aria-pressed',String(active.has(k)))
    $('layerHint').textContent=active.has(k)?layers[k][1]:'已关闭'+layers[k][0]
    $('layers').textContent='图层'+(active.size?' · '+active.size:'')
    refresh()
  }
  $('layerTray').hidden=true
  $('layers').onclick=()=>{$('layerTray').hidden=!$('layerTray').hidden;$('layers').setAttribute('aria-expanded',String(!$('layerTray').hidden))}
  $('mini').hidden=true
  $('miniToggle').onclick=()=>{
    $('mini').hidden=!$('mini').hidden
    $('miniToggle').setAttribute('aria-expanded',String(!$('mini').hidden))
    if(!$('mini').hidden){
      if(lastMini)$('miniInk').innerHTML=lastMini
      if(lastMiniView){
        const [vx,vy,vw,vh]=lastMiniView.split(',')
        for(const [key,v] of [['x',vx],['y',vy],['width',vw],['height',vh]])$('miniView').setAttribute(key,v)
      }
    }
  }
  $('mini').onclick=e=>{
    const r=$('mini').getBoundingClientRect()
    jump((e.clientX-r.left)*4380/r.width,(e.clientY-r.top)*2642/r.height)
  }
  function badges(scale){
    // lobster-trace: hh.atlas.status
    const level=scale<.45?0:scale<.94?1:2
    const key=(active.has('strength')?1:0)+':'+level
    if(prevScale===level&&prevBadgeKey===key&&lastState===sRef)return
    prevScale=level;prevBadgeKey=key;lastState=sRef
    let html=''
    for(const [h,us] of stacks){
      const n=us.reduce((sum,u)=>sum+u.steps,0),ink=color(us[0].side)
      if(level===0){html+=dot(h,28,ink)+text(h,n,'#202829',13,38);continue}
      if(active.has('strength')||us.some(u=>u.steps<u.maxSteps)||level===2&&us.length>1)html+=text(h,'兵'+n,ink,-34)
      const status=[us.some(u=>u.isolated)?'孤':'',us.some(u=>u.status===2)?'失':'',us.some(u=>u.status===1||u.fatigue)?'疲':'',us.every(u=>u.done)?'✓':''].join('')
      if(status)html+=text(h,status,'#891e19',level===2?52:48,level===2?15:19)
    }
    $('badges').innerHTML=html
  }
  function view(x,y,w,h,scale){
    // lobster-trace: hh.atlas.mini
    lastMiniView=x+','+y+','+w+','+h
    if(!$('mini').hidden){
      for(const [key,v] of Object.entries({x,y,width:w,height:h}))$('miniView').setAttribute(key,v)
    }
    badges(scale)
  }
  let sRef=null
  function draw(g,s,id,hex,ranges){
    // lobster-trace: hh.atlas.layers
    // lobster-trace: hh.atlas.mini
    const all=g.list(s).filter(u=>u.hex),groups=new Map()
    for(const u of all){if(!groups.has(u.hex))groups.set(u.hex,[]);groups.get(u.hex).push(u)}
    stacks=[...groups];sRef=s
    const selected=s.units[id]||groups.get(hex)?.[0],on=k=>active.has(k)
    const hqs=all.filter(u=>u.type==='hq')
    let buf=on('terrain')?terrain:'',mini=''
    if(on('terrain'))for(const [h,r] of Object.entries(ranges))if(r.groupOk!==false)buf+=text(h,r.dice?r.dice+'D6':'耗'+r.cost,'#194a44')
    if(on('control')){
      const red=g.zoc(s,'PLA'),blue=g.zoc(s,'KMT')
      for(const h of keys){
        if(map[h].town)buf+=dot(h,41,color(s.control[h]||'KMT')+'69')
        if(red.has(h)||blue.has(h)){
          const ink=red.has(h)&&blue.has(h)?'#bb8200':color(red.has(h)?'PLA':'KMT')
          buf+=poly(h,ink,ink+'32',4)
        }
      }
    }
    if(on('threat')){
      if(cache?.s!==s){
        const side=g.enemy(g.side(s)||'PLA'),phase=side==='KMT'?6:3
        const probe={...s,phase,combat:false,pending:null,formations:[],units:{...s.units}}
        const reach=new Set(),risk=new Set()
        for(const u of all.filter(u=>u.side===side)){
          const v={...u,done:false,walked:0,mp:g.stat(u,'move')}
          probe.units[u.id]=v
          for(const h of Object.keys(g.routes(probe,u.id)))reach.add(h)
          try{g.eligible({...probe,phase:side==='KMT'?4:3},v,'attack')
            for(const n of Object.values(map[u.hex].n))if(!map[n].water&&groups.get(n)?.[0].side!==side)risk.add(n)
          }catch{}
        }
        cache={s,html:[...reach].map(h=>poly(h,'#c76722','#db78253b')).join('')+[...risk].map(h=>poly(h,'#aa3525','#c4302030',5)).join('')}
      }
      buf+=cache.html
    }else cache=null
    if(on('supply')){
      for(const h of sources)buf+=text(h,'源','#952820',-23)
      for(const f of ['PLA','KMT']){
        const blocked=new Set([...g.zoc(s,g.enemy(f)),...all.filter(u=>u.side!==f).map(u=>u.hex)])
        const bases=hqs.filter(u=>u.side===f)
        for(const u of all.filter(u=>u.side===f)){
          if(u.type==='hq'&&f==='KMT'){buf+=text(u.hex,'库'+(s.supply[u.formation]??0),color(f),-38);continue}
          if(f==='PLA'&&u.type==='militia')continue
          if(f==='KMT'&&s.tempSupplied?.includes(u.hex)){buf+=text(u.hex,'临供',color(f),-38);continue}
          const links=bases.filter(b=>u.type!=='hq'&&(b.formation===u.formation||f==='KMT'&&u.formation==='徐州剿总'&&!b.isolated))
          const path=f==='PLA'&&!links.length?supplyTrail(map,u.hex,sources,blocked,80):
            links.map(b=>supplyTrail(map,u.hex,new Set([b.hex]),blocked,b.range??3)).find(p=>p.length)
          if(path?.length>1)buf+=line(path,color(f),4,'10 6')
          if(!path?.length)buf+=poly(u.hex,'#ad3020','none',6)
        }
      }
    }
    const same=u=>selected&&selected.formation===u.formation&&selected.side===u.side
    if(on('command'))for(const hq of hqs.filter(same)){
      for(const h of keys)if(g.dist(hq.hex,h)<=(hq.range??3))buf+=poly(h,color(hq.side),'#3a896626')
      for(const u of all.filter(same))buf+=line([hq.hex,u.hex],color(u.side))
    }
    if(on('objective'))for(const h of keys)if((map[h].town&&!peripheral.includes(h))||h==='2424')buf+=poly(h,'#996408','#ffdc5640',6)+text(h,h==='2424'?'胜':h==='2310'?'+2':'★','#73410c',-34)
    for(const [h,us] of stacks){
      const ink=color(us[0].side)
      mini+=dot(h,47,'#ffefce')+dot(h,39,ink)
      if(on('strength'))buf+=dot(h,27+Math.min(28,us.reduce((a,u)=>a+u.steps,0)*3),ink+'60')
      if(on('formation')){
        const hue=Array.from(String(us[0].formation)).reduce((v,c)=>(v*31+c.charCodeAt(0))%360,0)
        buf+=poly(h,us.some(same)?'#ffbd27':'#333','hsl('+hue+' 64% 46% / .58)',us.some(same)?7:2)
      }
      if(on('action')&&us[0].side===g.side(s)){
        const done=us.every(u=>u.done)
        buf+=poly(h,done?'#666':'#107648',done?'#43434360':'#52dd7828',5)
        if(us.some(u=>{try{g.eligible(s,u,'attack');return Object.values(map[h].n).some(n=>groups.has(n)&&groups.get(n)[0].side!==u.side)}catch{return false}}))buf+=text(h,'⚔','#8e261e',-32,25)
      }
    }
    if(map[s.last?.to])mini+='<circle data-battle="'+s.last.to+'" cx="'+map[s.last.to].x+'" cy="'+map[s.last.to].y+'" r="115" fill="none" stroke="#ffce53" stroke-width="34"/>'
    lastMini=mini
    if(!$('mini').hidden&&$('miniInk').innerHTML!==mini)$('miniInk').innerHTML=mini
    if($('intel').innerHTML!==buf)$('intel').innerHTML=buf
  }
  return {draw,view}
}
