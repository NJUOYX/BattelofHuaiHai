// Each visit owns a fresh scenario and a private command stream.
function createTraining({course,map,thumb,esc,tip,body,playSound,button,action,complete,nextCourse,restart,close}){
  // lobster-trace: hh.training.courses
  const dice=course===1?[4,3,3,3,...Array(180).fill(3)]:course===2?[6]:Array(50).fill(3)
  const game=window.campaignApi.createCampaign(campaignData,dice,'scen_3')
  const hq='SHEET2_KMT_R04C00',division='SHEET2_KMT_R04C01',red='SHEET1_PLA_R00C01'
  const army='第七兵团'
  let s=course===1?game.opening(7):game.start(7)
  let i=0,chosen,baseline,previous,crew,waiting,originalCount
  const unit=id=>s.units[id]
  const send=(type,args={})=>{
    s=game.apply(s,{type,...args,version:s.rev})
  }
  const point=h=>map[h].x+','+map[h].y
  const pin=(h,title,id)=>({h,title,id})
  const choice=(key,label,run)=>({key,label,run})
  const pick=(id,key,run)=>choice(key,thumb(unit(id))+'<span>'+esc(unit(id).name)+' · '+unit(id).steps+' 步</span>',run)
  const command=(key,label,type,args)=>choice(key,label,()=>send(type,args))
  const quiz=(text,yes,no,why,flip=false)=>{
    const answers=[choice('correct',yes),choice('wrong',no)]
    return {title:'检验一下',text,why,options:flip?answers.reverse():answers}
  }
  const end=(text)=>({title:'本课完成',text,done:true})
  const backToStart=()=>{previous=s;s=baseline}
  const prep=()=>{
    if(course===2||course===3){
      s.phase=course===2?1:3;s.forts={}
      for(const u of game.list(s))u.hex=null
      unit(hq).hex='2809'
      unit(division).hex=course===2?'2810':'2809'
      if(course===2){
        s.air=2;s.supply[army]=0
        unit('SHEET2_KMT_R00C09').hex='2109'
        unit(red).hex='3007'
      }else{
        crew=['01','02','03','05','06','07'].map(n=>'SHEET1_PLA_R00C'+n)
        const ring=['2807','2909','2910','2810','2710','2709']
        crew.forEach((id,n)=>unit(id).hex=ring[n])
      }
      baseline=s
    }
    if(course===4){
      s.phase=2;unit(red).steps=1
      waiting=game.full.reserves(s).find(w=>w.key==='bengbu').ids.slice(0,2)
      originalCount=s.queue.bengbu.length
    }
  }
  function deployment(){
    // lobster-trace: hh.training.deploy
    const count=Object.keys(s.control).length
    const damage=s.opening?.stage==='damage'
    const marks=i>=6
    const scene=marks?[pin('2905',s.control['2905']?'兰陵镇 · 已标记':'兰陵镇'),pin('3007',s.control['3007']?'邳县 · 已标记':'邳县')]:
      [pin('2809','25 军',i<3?division:'SHEET2_KMT_R04C02'),pin('2910','碾庄集',i>=3?division:null)]
    const status=marks?'解放军占领标记 '+count+' / 15'+(s.control['3007']?'　邳县已标记':''):damage?'四军初损骰 '+s.opening.dice.join(' · '):'蒋军第 25 军 · 40 师位于 '+unit(division).hex
    const choices=()=>game.list(s).filter(u=>game.setup.eligible(u,s.opening.due[0])).map((u,n)=>pick(u.id,'loss'+n,()=>{chosen=u.id;send('assign',{id:u.id})}))
    const pages=[
      {title:'从预设阵地开始',text:'先替蒋军布防。开局同一格可能叠有多支部队，先点 2809，再从驻军中选出要调整的师。本课只画出相关算子。',focus:'2809'},
      {title:'选出第 40 师',text:'部署时可以在本部队允许的区域内调整位置，不消耗行动阶段的移动力。这次只调整 25 军的 40 师。',options:[pick(division,'pick')]},
      {title:'增守碾庄集',text:'请点右下方的碾庄集（2910）。部署要符合部队的部署区和堆叠限制，不能随意放到整张地图上。',focus:'2910'},
      {title:'落实部署',text:'将 40 师从 2809 部署到 2910，其余部队沿用预设。右键可以取消目的地。',options:[command('place','确认部署到 2910','place',{id:division,to:'2910'})]},
      {title:'锁定蒋军阵地',text:'40 师已就位。正式对局中，确认部署后将锁定开局选项并掷骰，不能撤销。本课固定初损骰以演示分配。',options:[command('seal','确认蒋军部署，判定初损','seal')]},
      damage?{title:'为 25 军分配初损',text:'25 军掷出 4，需要承担 1 步损失。请选择下列一支符合条件的部队。其余三个军本次不用分损。',options:choices()}:null,
      {title:'腾出一枚占领标记',text:(chosen?unit(chosen).name+' 现有 '+unit(chosen).steps+' 步。':'')+'现在轮到解放军。预设已用满 15 枚标记，先点兰陵镇（2905）移除一枚。',focus:'2905',run:()=>send('mark',{to:'2905'})},
      {title:'把标记放到邳县',text:'还差一枚。请选择邳县（3007）。开局标记只能放在规定范围内的合法重镇，标记表示控制权，不会移动部队。',focus:'3007',run:()=>send('mark',{to:'3007'})},
      {title:'确认红方部署',text:'标记已满。正式开局还会检查邻敌部队的初损。本课后续教学骰为 3，确认后进入第 1 回合。',options:[command('finishDeploy','确认解放军部署，判定初损','seal')]},
      quiz('已放满 15 枚标记，还想改占一座重镇，该怎么做？','先移除旧标记，再放到合法重镇','直接放第 16 枚','总数必须保持 15 枚，先腾出一枚再换。',true),
      end('双方部署已锁定，进入第 '+s.turn+' 回合的'+game.phases[s.phase]+'阶段。正式对局也可以保留预设部署，按提示处理初损。')
    ]
    return {scene,status,...pages[i]}
  }
  function logistics(){
    // lobster-trace: hh.training.supply
    const supplied=i===2||i>=5
    const scene=[pin('2809','第七兵团 HQ',hq),pin('2810','40 师',division)]
    const status='空军 '+s.air+'　库存 '+s.supply[army]+(supplied?'　'+(unit(division).isolated?'部队孤立':'部队有补给'):'')
    const pages=[
      {title:'找到缺粮的指挥部',text:'现在是后勤阶段。蓝方第七兵团库存为零，附近的 40 师依靠它获得补给。点 2809 的指挥部（HQ），试一试空投能改变什么。',focus:'2809'},
      {title:'先试不空投',text:'40 师和指挥部相邻，但指挥部没有库存。先推进后勤，看看只靠距离够不够。稍后可以回到这一步。',options:[command('pass','不空投，结算后勤','next')]},
      {title:'相邻也会孤立',text:'指挥部无库存，无法向部队补给。地图上的线表示隶属关系，不能保证有物资。现在回到刚才的后勤阶段试另一种做法。',options:[choice('retry','回到空投前',backToStart)]},
      {title:'空投给第七兵团',text:'此格不在敌方控制区，消耗 1 点空军。若在敌方控制区则需 2 点。掷出 6 才增加 1 点库存，本次教学固定为 6。',options:[command('drop','空投 第七兵团','airdrop',{formation:army})]},
      {title:'物资已送达',text:'空军点已扣除，库存增加 1。现在推进，观察后勤结算时这份物资如何被消耗。',options:[command('next','推进至增援阶段','next')]},
      quiz('库存又变为 0，为什么这次 40 师仍有补给？','指挥部已消耗库存，且补给线畅通','相邻的单位不需要物资','对照第一次：同样相邻，指挥部没有物资时仍会孤立。'),
      end('不空投时'+(previous?.units[division].isolated?'部队孤立':'部队有补给')+'，本次消耗了 1 点库存。看补给状态时，要同时检查物资与通路。')
    ]
    return {scene,status,links:[['2809','2810']],broken:i===2,...pages[i]}
  }
  function encircle(){
    // lobster-trace: hh.training.ring
    const settle=()=>{
      // Finish both sides' remaining actions without further movement, then resolve logistics.
      for(let n=0;n<10&&!(s.turn===2&&s.phase===2)&&!s.outcome;n++)send('next')
      if(s.turn!==2||s.phase!==2)throw Error('本次未到达第二回合增援阶段，请重练本课。')
    }
    const result=v=>v.surroundedSince[army]?'第 '+v.surroundedSince[army]+' 回合被围':'未被围'
    const scene=[pin('2809','第七兵团',hq),...crew.map((id,n)=>pin(unit(id).hex,n?'':'七纵',id))]
    if(unit(red).hex!=='2808')scene.push(pin('2808','缺口'))
    const status=i===2||i>=7?result(s)+'　'+(unit(hq).isolated?'指挥部孤立':'指挥部有补给'):'相邻六格 · 已占 '+crew.filter(id=>game.dist(unit(id).hex,'2809')===1).length+' / 6'
    const pages=[
      {title:'找出包围圈的缺口',text:'蓝方第七兵团指挥部在 2809。红方已经占住周围五格。先点中央蓝军，看看它还能从哪一侧联系外界。',focus:'2809'},
      {title:'验证北面的通路',text:'北面 2808 仍有通路。这里检验的是指挥部能否在 9 格内连到有效铁路补给源。演练将略过双方剩余行动，推进到下回合后勤结算。',options:[choice('check','留出缺口，查看判定',settle)]},
      {title:'还没有封死',text:'即使五面受敌，留出的通路仍能让第七兵团联系补给源。回到红方行动，再试一次。',options:[choice('retry','回到封口前',backToStart)]},
      {title:'调动北侧七纵',text:'请选择最北面的七纵 19 师（2807），用它封住蓝方最后一条通路。',focus:'2807'},
      {title:'占住最后一格',text:'点击正南方的 2808。这里离出发地只有一格，进入后六个方向将全部由红方占据。',focus:'2808'},
      {title:'完成合围动作',text:'确认行军到 2808。站稳阵地后，还需要等到后勤检查才能看见正式被围判定。',options:[command('move','确认移动','move',{id:red,path:i===5?game.routes(s,red)['2808'].path:[]})]},
      {title:'检查铁路联系',text:'六格已全部封闭。现在与第一次一样略过剩余行动，推进到第 2 回合后勤结算。',options:[choice('settle','推进并检查包围',settle)]},
      quiz('第七兵团已被围，为什么指挥部仍有补给？','它还能消耗原有库存','被围后会自动得到空投','被围看铁路联系，指挥部的补给还要看库存。',true),
      end('留口时'+(previous?result(previous):'')+'，封口后'+result(s)+'。指挥部还剩 '+s.supply[army]+' 点库存。实战中请分别检查包围和孤立状态。')
    ]
    return {scene,status,links:i>=3&&i<=5?[['2807','2808']]:[],ring:true,...pages[i]}
  }
  function reserve(){
    // lobster-trace: hh.training.reserve
    const onBoard=chosen&&unit(chosen).hex==='2424'
    const scene=i<5?[pin('2424','蚌埠',onBoard?chosen:'SHEET2_KMT_R03C00')]:[pin('2305','七纵 19 师',red)]
    const status='补员 '+s.replacements+'　'+(i>=5?'兵力 '+unit(red).steps+' / '+unit(red).maxSteps:'蚌埠待援 '+s.queue.bengbu.length+' 枚'+(onBoard?'　已入场 '+unit(chosen).hex:''))
    const pages=[
      {title:'打开本期待援名单',text:'增援阶段有两件不同的事。先替蓝方调入一支新部队，再帮红方补充在场的受损步兵。点开蚌埠波次。',options:[choice('pool','蚌埠待援 · 展开名单')]},
      {title:'挑选一支援军',text:'这里只列出本波次的两支可选部队。任选一支，它会从待援队列进入地图。',options:waiting.map((id,n)=>pick(id,'unit'+n,()=>{chosen=id}))},
      {title:'找到入场点',text:(chosen?unit(chosen).name:'')+' 属于蚌埠波次。点地图南缘的蚌埠（2424），不能随意放到前线。',focus:'2424'},
      {title:'确认入场',text:'当前入口没有敌军，堆叠容量也足够。正式局中可在增援面板直接点击对应部队的入场命令。',options:[command('wave','派入蚌埠 2424','wave',{key:'bengbu',id:chosen,hex:'2424'})]},
      {title:'援军已到，转看补员',text:(chosen?unit(chosen).name:'')+' 已在蚌埠入场。待援名单从 '+originalCount+' 枚减至 '+s.queue.bengbu.length+' 枚，没有花费补员点。点下方按钮转到红方步兵所在格。',options:[choice('2305','查看 2305 的七纵 19 师')]},
      {title:'补回一步兵力',text:'19 师仍在场，现有 1 步，满编 2 步。花费 2 点补员恢复 1 步，不会增加新算子。',options:[command('repair','七纵 19 师 · 补员（耗 2 点）','repair',{id:red})]},
      {title:'完成增援阶段',text:'19 师已经满编。检查本期待援和补员操作后，再推进到第一行动。',options:[command('next','推进至下一阶段','next')]},
      quiz('要恢复一支仍在场的受损步兵，应该选哪个操作？','给该部队补员','再派一支援军入场','增援派来新部队，补员恢复已有步兵的兵力。'),
      end('新援军留在蚌埠，七纵 19 师恢复满编。现在进入'+game.phases[s.phase]+'。回到正式局时，记得在推进前查看当期波次。')
    ]
    return {scene,status,edge:i<5,...pages[i]}
  }
  function draw(page){
    // lobster-trace: hh.training.courses
    const points=page.scene.map(p=>map[p.h])
    const mid=k=>(Math.min(...points.map(p=>p[k]))+Math.max(...points.map(p=>p[k])))/2
    const x=mid('x'),y=page.edge?2400:mid('y')
    const width=page.ring?650:600,height=page.ring?550:500
    let ink=''
    for(const {h,title,id} of page.scene){
      const u=id&&unit(id),active=h===page.focus
      const fill=u?(u.side==='PLA'?'#a13727':'#225581'):'#274240'
      const label=(title?title+' ':'')+h
      ink+='<g transform="translate('+point(h)+')" class="teachCell'+(active?' aim':'')+'" role="button" tabindex="0" aria-label="'+esc(label)+'" data-lesson="'+h+'">'+
        '<polygon points="60,0 30,52 -30,52 -60,0 -30,-52 30,-52" fill="'+(active?'#ffe68ca8':fill+'2b')+'" stroke="'+(active?'#ffbc21':fill)+'" stroke-width="'+(active?6:2)+'"/>'+
        (u?'<g transform="translate(0 -10) scale(1.05)">'+thumb(u,true)+'</g>':'')+
        (page.ring&&!u&&title?'<rect x="-32" y="-15" width="64" height="24" rx="4" fill="#9c3828"/><text y="2">'+esc(title)+'</text>':'')+
        '<rect x="-43" y="18" width="86" height="22" rx="4" fill="'+fill+'"/><text y="34">'+h+'</text>'+
        (title&&!page.ring?'<rect x="'+(map[h].x<x?-63:57)+'" y="-14" width="8" height="28" fill="#ffffff01"/><g transform="translate('+(map[h].x<x?-119:119)+' 0)"><rect x="-60" y="-14" width="120" height="28" rx="4" fill="'+fill+'"/><text y="5">'+esc(title)+'</text></g>':'')+
        (active?'<path d="M-10 -57H10L0 -43Z" fill="#ffcf49" stroke="#83540a" stroke-width="2"/>':'')+'</g>'
    }
    ink+=(page.links||[]).map(path=>'<g pointer-events="none"><polyline points="'+path.map(point).join(' ')+'" fill="none" stroke="#fff8e8" stroke-width="11" stroke-linecap="round"/><polyline points="'+path.map(point).join(' ')+'" fill="none" stroke="'+(page.broken?'#ab3826':'#186355')+'" stroke-width="6" stroke-dasharray="9 5" stroke-linecap="round"/></g>').join('')
    return '<svg class="teachBoard" viewBox="'+[x-width/2,y-height/2,width,height].join(' ')+'" aria-label="进阶演练局部地图"><use href="#reviewMap" pointer-events="none"/>'+ink+'</svg>'
  }
  let page
  const render=()=>{
    page=[null,deployment,logistics,encircle,reserve][course]()
    tip.textContent=''
    const steps=[0,10,6,8,8][course]
    if(page.done)complete()
    const controls=page.done?(course<4?action('continue','下一课 · '+['','','补给','包围','增援'][course+1]):action('exit','返回原棋盘'))+button('again','重练本课'):
      page.focus?action(page.focus,'选择 '+page.focus):page.options.map(o=>button(o.key,o.label,o.label.includes('<svg')?'teachUnit':page.options.length===1?'teachDo':'')).join('')
    body.innerHTML='<div class="teachMap">'+draw(page)+'<div class="teachLegend">局部示意 · 只显示本课相关单位</div></div>'+
      '<div class="teachPanel"><progress class="trainingProgress" max="'+steps+'" value="'+Math.min(i+1,steps)+'"></progress>'+
      '<div class="teachCount">'+(page.done?'已完成':'第 '+(i+1)+' / '+steps+' 步')+'　·　'+(s.opening?({KMT:'蒋军部署',damage:'初损分配',PLA:'解放军部署'})[s.opening.stage]:game.phases[s.phase])+'</div>'+
      '<h2 aria-live="polite">'+page.title+'</h2><p>'+esc(page.text)+'</p><div class="teachOdds">'+esc(page.status)+'</div><div class="teachChoices">'+controls+'</div></div>'
  }
  const act=key=>{
    if(key==='again')return restart()
    if(key==='exit')return close()
    if(key==='continue'&&page.done)return nextCourse()
    if(key==='wrong'){tip.textContent=page.why;return}
    const selected=page.options?.find(o=>o.key===key)
    if(!selected&&(!page.focus||key!==page.focus)){
      tip.textContent=page.focus?'请选金框里的 '+page.focus+'。':'请按指令区的提示操作。'
      return
    }
    const before=s
    try{(selected?.run||page.run)?.()}catch(e){s=before;tip.textContent=e.message;return}
    playSound(key==='retry'?'undo':s===before?'pick':key==='move'?'move':'phase')
    i++;render()
  }
  const cancel=()=>{
    const from=[[],[1,2,3], [1], [4,5], [1,2,3]][course]
    const guard=[[],[4,5,6,7,8],[2,3,4],[1,2,3,6],[4,5,6]][course]
    if(from.includes(i)){
      if(course===4&&i===2)chosen=null
      i--;render();return
    }
    if(guard.includes(i)){tip.textContent='当前步骤正在演练中，请按提示完成，或点右上角「退出教程」。';return}
    return close()
  }
  prep();render()
  return {act,cancel}
}
