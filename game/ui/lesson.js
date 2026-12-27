// A separate campaign instance. Only this exercise has a prescribed die.
function createLesson({$,map,esc,thumb,opponent,playSound}){
  // lobster-trace: hh.lesson.sandbox
  const dialog=$('lesson'),body=$('lessonBody'),tip=$('lessonTip')
  const column='SHEET1_PLA_R00C01',team=['SHEET1_PLA_R03C03','SHEET1_PLA_R03C04'],guard='SHEET2_KMT_R05C09'
  const target='2810',town='3007'
  const fieldKeys=['3009',town,'2809',target,'2811']
  let game,state,step,joined,route
  let course=0,advanced=null
  const titles=['邳县初战','部署','补给','包围','增援'],passed=new Set()
  const tabs=()=>{
    $('lessonName').textContent=titles[course]
    titles.forEach((title,n)=>{
      const tab=$('course'+n)
      tab.textContent=(passed.has(n)?'✓ ':'0'+(n+1)+' ')+title
      tab.setAttribute('aria-pressed',String(course===n))
    })
  }
  const complete=()=>{passed.add(course);tabs()}
  const select=n=>{course=n;restart()}
  const nextCourse=()=>select(course+1)
  titles.forEach((_,n)=>{$('course'+n).onclick=()=>{if(n!==course)select(n)}})
  const send=(type,args={})=>{
    const before=state
    state=game.apply(state,{type,...args,version:state.rev})
    playSound(soundCue(type,before,state))
  }
  const restart=()=>{
    tabs()
    advanced=null
    if(course){
      advanced=createTraining({course,map,thumb,esc,tip,body,playSound,button,action,complete,nextCourse,restart,close})
      return
    }
    game=window.campaignApi.createCampaign(campaignData,[4],'scen_3')
    state=game.start(7)
    state.phase=3;state.combat=false;state.air=4;state.forts={}
    for(const u of game.list(state))u.hex=null
    state.units[column].hex='3009'
    for(const id of team)state.units[id].hex='2809'
    state.units[guard].hex=target
    route=game.routes(state,column)[town]
    step=0;joined=[];renderLesson()
  }
  const close=()=>{dialog.close();advanced=null;state=null;game=null}
  const open=()=>{
    if(opponent.isCpuTurn())opponent.pause()
    select(0);dialog.showModal()
  }
  const cancel=()=>{
    if(advanced)return advanced.cancel()
    if(step===1||step===2||step===9)step--
    else if(step===5){joined=[];step=4}
    else if(step===6){send('cancel');joined=[];step=4}
    else if([7,8,10,11,12].includes(step)){tip.textContent='裁决已生效，请先完成当前步骤，或点右上角「退出教程」。';return}
    else return close()
    renderLesson()
  }
  const expected=()=>({0:'3009',1:town,4:target,8:'2811'})[step]
  const point=h=>map[h].x+','+map[h].y
  const button=(key,title,cls='')=>'<button type="button" class="'+cls+'" data-lesson="'+key+'">'+title+'</button>'
  const action=(key,title)=>button(key,title,'teachDo')
  function field(){
    // lobster-trace: hh.lesson.march
    const focus=expected()
    const cells={'3009':'七纵','3007':step>=3?'邳县 · 已占领':'邳县','2809':'一纵','2810':step>=11?'一纵挺进':'守军','2811':'退路'}
    let lines=''
    const line=(points,color,dash='')=>'<polyline points="'+points.map(point).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="6" stroke-dasharray="'+dash+'" stroke-linecap="round"/>'
    if(step>=1)lines+=line(['3009',...route.path],step<3?'#ab3921':'#ad6149','9 9')
    if(step>=4&&step<=9)lines+=line(['2809',target],'#aa3525')
    if(step>=9)lines+=line([target,'2811'],'#22568a','7 8')
    if(step>=11)lines+=line(['2809',target],'#aa3525','9 7')
    let ink=''
    for(const h of fieldKeys){
      const us=game.at(state,h),left=h.startsWith('28')
      const active=h===focus,side=us[0]?.side
      const label=us.length?(h==='2811'?'守军':cells[h])+(us.length>1?' ×'+us.length:''):h===town?'邳县':h===target?'阵地':h==='2811'?'退路':'出发地'
      const fill=side==='PLA'?'#962f23':side==='KMT'?'#225582':'#293d3d'
      ink+='<g transform="translate('+point(h)+')" data-lesson="'+h+'" role="button" tabindex="0" aria-label="'+label+' '+h+'" class="teachCell'+(active?' aim':'')+'">'+
        '<polygon points="60,0 30,52 -30,52 -60,0 -30,-52 30,-52" fill="'+(active?'#ffe18a99':'#ffffff01')+'" stroke="'+(active?'#ffbd26':fill)+'" stroke-width="'+(active?6:2)+'"/>'+
        us.map((u,i)=>'<g transform="translate('+((i-(us.length-1)/2)*32)+' 0) scale(1.14)">'+thumb(u,true)+'</g>').join('')+
        '<rect x="'+(left?-66:56)+'" y="-22" width="12" height="44" fill="#ffffff01"/>'+
        '<g transform="translate('+(left?-182:66)+' -22)"><rect width="116" height="44" rx="5" fill="'+fill+'"/><text x="58" y="18">'+label+'</text><text x="58" y="36">'+h+(step>=7&&us.length?' · '+us.reduce((n,u)=>n+u.steps,0)+' 步':'')+'</text></g>'+
        (active?'<path d="M-12 -75H12L0 -57Z" fill="#ffcb42" stroke="#634000" stroke-width="2"/>':'')+'</g>'
    }
    return '<svg class="teachBoard" viewBox="2350 655 760 640" aria-label="邳县演练地图"><use href="#reviewMap" pointer-events="none"/>'+lines+ink+'</svg>'
  }
  function renderLesson(){
    // lobster-trace: hh.lesson.march
    // lobster-trace: hh.lesson.battle
    // lobster-trace: hh.lesson.finish
    const chapter=step<4?0:step<7?1:step<13?2:step<14?3:4
    const odds=step===5&&joined.length?game.odds(state,joined,target,{},{}):null
    const cards=()=>team.map((id,i)=>{
      const u=state.units[id],selected=joined.includes(id)&&step===5
      return button(i?'b':'a',thumb(u)+'<span>'+(selected?'✓ ':'')+esc(u.name)+'<small>兵力 '+u.steps+' 步　攻击 '+game.stat(u,'attack')+'</small></span>','teachUnit'+(selected?' chosen':''))
    }).join('')
    const ask=(h,t)=>action(h,'定位并选择 '+t)
    let title,text,controls
    switch(step){
      case 0:
        title='选择七纵';text='你指挥红方解放军。先向北占领邳县，再用另一支部队攻下南面的蓝军阵地。点击地图右侧金框里的七纵（3009）。'
        controls=ask('3009','七纵');break
      case 1:
        title='沿虚线北上';text='算子底部的三个数依次是攻、防、移。七纵的移动力为 4。点击北面空着的邳县（3007），先看看要花多少移动力。'
        controls=ask(town,'邳县');break
      case 2:
        title='确认行军路线';text='从 3009 经 '+route.path.join(' → ')+'，消耗 '+route.cost+' 点移动力。现在只是预览，右键可以取消预选。确认后部队才会移动。'
        controls=action('move','确认移动')+button('cancel','取消预选');break
      case 3:
        title='邳县已占领';text='七纵剩余 '+state.units[column].mp+' 点移动力。转入战斗后不能再移动，移动过的编制也不能参战。所以我们把一纵留在了原地。'
        controls=action('combat','转入战斗');break
      case 4:
        title='先点敌人';text='战斗时先选目标。点击一纵正南方的蓝色守军（2810），系统会列出相邻且有资格进攻的部队。'
        controls=ask(target,'守军');break
      case 5:
        title='集中两支部队';text='点选下方两枚一纵算子，合计攻击力。再点可取消。战比越高，通常越有利，但攻击也可能遭受损失。'
        controls=cards()+'<div class="teachOdds">'+(odds?'攻防 '+odds.attack+' 对 '+odds.defense+'　战比 '+odds.column:'已选 0 / 2　守方防御 3')+'</div>'+(joined.length===2?action('attack','交给守方确认'):'');break
      case 6:
        title='换到守方掷骰';text='现在代蓝方确认。这里不加支援，按 2 比 1 裁决。为了方便反复练习，本关固定掷出 4。正式对局的结果由实际骰点和修正决定。'
        controls=action('defend','掷骰裁决')+button('cancel','取消交战');break
      case 7:
        title='分配进攻损失';text='骰点 '+state.last.roll+'，战果 '+state.last.result+'。斜线前为攻方损失，后为守方损失，末尾下划线表示守军须撤退；双方各损失 1 步。按顺序先扣攻方再扣守军，请点选一支红军，让它从 2 步降到 1 步。'
        controls=cards();break
      case 8:
        title='替守方选择退路';text='战果末尾的下划线表示守军要撤退。实战可从合法退路中选一格。本次请点击南面的 2811。'
        controls=ask('2811','退路');break
      case 9:
        title='撤出阵地';text='蓝军退往 2811 后，2810 将会空出来。撤退是守方必须处理的战斗结果。'
        controls=action('retreat','确认前往 2811')+button('cancel','取消预选');break
      case 10:
        title='乘胜挺进';text='回到红方。挺进是可选的。现在选一支一纵部队进入 2810，另一支留守。可以优先选兵力完整的部队。'
        controls=cards();break
      case 11:
        title='留下一支部队';text='红军已经进入 2810。另一支还可以挺进，但我们要留守 2809。点击「结束挺进」保留当前部署。'
        controls=action('skip','结束挺进');break
      case 12:
        title='交出行动权';text='七纵占领邳县，一纵拿下 2810。战斗裁决已经处理完毕。结束行动后，本阶段未使用的行动机会会放弃。'
        controls=action('next','结束行动 →');break
      case 13:
        title='轮到蒋军行动';text='假如邳县旁边也有敌军，为什么七纵占镇后仍不能在这个行动阶段发起进攻？'
        controls=button('wrong','七纵已经用完移动力')+button('right','移动过的编制本阶段不能进攻');break
      case 14:
        title='演练完成';text='答对了！先安排谁移动、谁留在原地，再转入战斗。正式游戏还要处理部署、后勤与增援，遇到待决提示时请先完成裁决。'
        complete()
        controls='<div class="teachOdds">✓ 七纵占领邳县　✓ 一纵进入 2810<br>双方各损失 1 步 · 不计入正式战绩</div>'+action('continue','下一课 · 部署')+button('exit','返回原棋盘')+button('again','再练一次');break
    }
    tip.textContent=''
    const stages=['占领邳县','协同进攻','处理战果','结束行动']
    body.innerHTML='<div class="teachMap">'+field()+'<div class="teachLegend">红 · 解放军　蓝 · 蒋军　金框 · 下一步</div></div>'+
      '<div class="teachPanel"><div class="teachSteps">'+stages.map((v,i)=>'<span class="'+(i===chapter?'now':i<chapter?'past':'')+'">'+(i<chapter?'✓ ':'')+v+'</span>').join('')+'</div>'+
      '<div class="teachCount">'+(step===14?'已完成':'第 '+(step+1)+' / 14 步')+'　·　'+(step===13?'规则小结':step===6||step===8||step===9?'蒋军':'解放军')+'</div>'+
      '<h2 aria-live="polite">'+title+'</h2><p>'+text+'</p><div class="teachChoices">'+controls+'</div></div>'
  }
  function act(key){
    // lobster-trace: hh.lesson.march
    // lobster-trace: hh.lesson.battle
    // lobster-trace: hh.lesson.finish
    if(advanced)return advanced.act(key)
    if(key==='continue'&&step===14)return nextCourse()
    if(key==='cancel')return cancel()
    if(key==='exit')return close()
    if(key==='again')return restart()
    if(fieldKeys.includes(key)){
      if(expected()!==key){
        tip.textContent=expected()?({0:'先选择七纵（3009），暂时不要进攻。',1:'请点北面的邳县（3007）。',4:'先选蓝方目标（2810），再选攻击部队。',8:'这次请选择南面的 2811。'})[step]:'请先完成指令区的当前操作。'
        return
      }
      playSound('pick')
    }else if(key==='a'||key==='b'){
      const id=team[key==='a'?0:1]
      if(step===5){
        joined=joined.includes(id)?joined.filter(v=>v!==id):[...joined,id]
        playSound('pick');renderLesson();return
      }
      if(step!==7&&step!==10)return
      send('choose',{value:id})
    }else if(step===2&&key==='move')send('move',{id:column,path:route.path})
    else if(step===3&&key==='combat')send('combat')
    else if(step===5&&key==='attack'&&joined.length===2)send('attack',{ids:joined,to:target})
    else if(step===6&&key==='defend')send('defend')
    else if(step===9&&key==='retreat')send('choose',{value:'2811'})
    else if(step===11&&key==='skip')send('choose',{value:'skip'})
    else if(step===12&&key==='next')send('next')
    else if(step===13&&key==='wrong'){tip.textContent='七纵还有 2 点移动力。想想转入战斗时，哪些编制能参战？';return}
    else if(step!==13||key!=='right')return
    step++;renderLesson()
  }
  body.onclick=e=>{
    const key=e.target.closest('[data-lesson]')?.dataset.lesson
    if(key)act(key)
    else if(e.target.closest('svg.teachBoard'))tip.textContent=advanced?'请点金框或按照指令区的提示操作。':expected()?'请点金框里的格子，或用指令区的按钮选择。':'请先完成指令区的当前操作。'
  }
  body.onkeydown=e=>{
    if(['Enter',' '].includes(e.key)&&e.target.classList?.contains('teachCell')){
      e.preventDefault();act(e.target.dataset.lesson)
    }
  }
  $('lessonReset').onclick=restart
  $('lessonExit').onclick=close
  $('tutorial').onclick=open
  return {open,cancel}
}
