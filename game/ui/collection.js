// E20-E25 & E28 UI: Unified modal renderer for Medals, Career, Honours, Archive, Contrast, Film, Collection & Settings.
function createEntPanelsUI(ctx){
  // lobster-trace: hh.collection.goals
  // lobster-trace: hh.collection.notes
  const {$,esc,getGame,getState,getBranch,getProfile,getSettings,saveSettings,getAmbience,getCollection,onOpenReview,onLocateHex,onNote,onStartRematch,onSettingsChanged}=ctx
  const dialog=()=>$('entDialog')
  const close=()=>{const d=dialog();if(d?.open)d.close()}
  const isOpen=()=>!!dialog()?.open
  const show=(title,html,bind)=>{
    const d=dialog()
    if(!d)return
    d.innerHTML='<div class="ent-head"><strong>'+esc(title)+'</strong><button id="entClose">关闭</button></div><div class="ent-body">'+html+'</div>'
    d.showModal()
    d.oncancel=e=>{e.preventDefault();close()}
    d.onclick=e=>{if(e.target===d)close()}
    if($('entClose'))$('entClose').onclick=close
    if(typeof bind==='function')bind(d)
  }
  const openView=view=>{
    const api=window.entApi,g=getGame(),s=getState(),br=getBranch(),prof=getProfile(),set=getSettings()
    if(!api)return
    if(view==='review'){close();onOpenReview?.();return}
    if(view==='medals'){
      const gal=api.entBuildMedalGallery(prof,()=>false)
      const html='<p>已解锁 <b>'+gal.unlockedCount+' / '+gal.total+'</b> 枚纯展示勋章（无规则奖励）。</p><div class="ent-grid">'+
        gal.items.map(m=>'<div class="ent-card '+(m.unlocked?'on':'')+'"><b>'+esc(m.name)+'</b><small>'+esc(m.category)+'</small><p>'+esc(m.description)+'</p>'+(m.missingReason?'<small>'+esc(m.missingReason)+'</small>':'')+'</div>').join('')+'</div>'
      show('勋章陈列室',html);return
    }
    if(view==='career'){
      const sum=api.entSummarizeCareer(prof)
      const seat=ctx.getSeat?ctx.getSeat():'PLA'
      const grade=api.entEvaluateGrade(s.scenarioId,seat,br,s,window.campaignData?.map)
      const outcomeLine=s.outcome?(s.outcome.winner==='DRAW'?'平局':g.army[s.outcome.winner]+'获胜'):'进行中'
      const html='<div class="ent-card"><h4>原胜负：'+esc(outcomeLine)+'</h4><p>评价席位：'+esc(g.army[seat]||seat)+' · 总评：'+(grade.grade?esc(grade.grade)+'（'+grade.total+' 分）':'记录不全，暂不授等级')+'</p><small>版本 '+esc(grade.ratingVersion)+'</small></div>'+
        '<div class="ent-card"><h4>本地累计战绩</h4><p>有效登记 '+sum.total+' 局 · 胜 '+sum.wins+' / 平 '+sum.draws+' / 负 '+sum.losses+' · 胜率 '+esc(sum.winRateText)+'</p><p>有效时长：'+(sum.totalActiveMs===null?'暂无':Math.round(sum.totalActiveMs/1000)+' 秒')+'</p></div>'+
        '<div class="ent-actions"><button id="entExportProf">导出个人档案</button></div>'
      show('战绩与战役评价',html,()=>{
        if($('entExportProf'))$('entExportProf').onclick=()=>{
          const a=document.createElement('a')
          a.download='huaihai-profile.json'
          a.href=URL.createObjectURL(new Blob([api.entExportProfile(prof)],{type:'application/json'}))
          a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
        }
      });return
    }
    if(view==='honours'){
      const svc=api.entBuildUnitService(br,window.campaignData?.units,s)
      const boards=api.entComputeHonourBoards(svc,br.moments||[])
      const fmt=rows=>rows.length?rows.map(r=>esc(r.name)+'（'+r.value+'）').join('、'):'暂无样本'
      const html='<p>称号仅作展示，不修改单位属性。'+(svc.legacyMissingDefenders?'<br><b>提示：部分旧帧缺少守方明细。</b>':'')+'</p>'+
        '<ul class="ent-list"><li>进攻榜：'+fmt(boards.offense)+'</li><li>防御榜：'+fmt(boards.defense)+'</li><li>机动榜：'+fmt(boards.mobility)+'</li><li>阻击榜：'+fmt(boards.holding)+'</li><li>功勋兵团：'+fmt(boards.meritCorps)+'</li><li>重大损失：'+fmt(boards.heavyLoss)+'</li></ul>'
      show('部队战史与功勋',html);return
    }
    if(view==='archive'){
      const items=api.entLookupArchive('',s.scenarioId)
      const html='<div class="ent-search"><input id="entArchQ" placeholder="搜索人物、部队、地点"><button id="entArchGo">查询</button></div><div id="entArchList">'+
        items.map(e=>'<div class="ent-card"><b>'+esc(e.title)+'</b>'+(e.disambig?' <small>'+esc(e.disambig)+'</small>':'')+'<p>'+esc(e.summary)+'</p><small>来源：'+esc(e.source)+' · '+esc(e.locator)+' · 日期 '+esc(e.dateRange.join('～'))+'</small>'+(e.hex?' <button data-hex="'+esc(e.hex)+'">定位</button>':'')+'</div>').join('')+'</div>'
      show('历史百科与战役档案馆',html,d=>{
        for(const b of d.querySelectorAll('[data-hex]')||[])b.onclick=()=>{close();onLocateHex?.(b.dataset.hex)}
        if($('entArchGo'))$('entArchGo').onclick=()=>{
          const list=api.entLookupArchive($('entArchQ').value||'',s.scenarioId)
          $('entArchList').innerHTML=list.length?list.map(e=>'<div class="ent-card"><b>'+esc(e.title)+'</b><p>'+esc(e.summary)+'</p><small>'+esc(e.source)+' · '+esc(e.locator)+'</small></div>').join(''):'<p>未找到已核验条目</p>'
        }
      });return
    }
    if(view==='contrast'){
      const sum=api.entBuildContrastSummary(g.spec,br,api.entArchiveCatalog())
      const html='<p class="hall-muted">'+esc(sum.disclaimer)+'</p><ul class="ent-list">'+
        sum.entries.map(e=>'<li><b>'+esc(e.title)+'</b> · '+esc(e.statusLabel)+' <small>'+esc(e.note)+'</small></li>').join('')+'</ul>'
      show('历史对照与改写历史',html);return
    }
    if(view==='film'){
      const picks=api.entPickFilmHighlights(br,5)
      const html='<p>当前分支精选 <b>'+picks.length+'</b> 个代表事件（上限 5 件，不凑数）。</p><ul class="ent-list">'+
        (picks.length?picks.map(m=>'<li>第 '+m.turn+' 回合 · '+esc(m.title)+'（'+esc(m.detail||'')+'）</li>').join(''):'<li>暂无重大事件，可前往 M18 完整复盘。</li>')+'</ul>'+
        '<div class="ent-actions"><button id="entFilmFull">M18 完整复盘</button><button id="entExpScore">战果长图 SVG</button><button id="entExpPoster">纪念海报 SVG</button><button id="entExpNews">战役号外 HTML</button><button id="entExpBook">纪念册 HTML</button><button id="entExpShare">只读分享 JSON</button></div>'
      show('战役纪实与纪念导出',html,()=>{
        const dl=(name,mime,content)=>{
          const a=document.createElement('a')
          a.download=name
          a.href=URL.createObjectURL(new Blob([content],{type:mime}))
          a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
        }
        const payload={title:g.spec.shortTitle,scenarioTitle:g.spec.title,resultLabel:s.outcome?(s.outcome.winner==='DRAW'?'平局':g.army[s.outcome.winner]+'获胜'):'进行中',vpText:'VP '+s.vp.PLA+' / '+s.vp.KMT,highlights:picks}
        if($('entFilmFull'))$('entFilmFull').onclick=()=>{close();onOpenReview?.()}
        if($('entExpScore'))$('entExpScore').onclick=()=>{const r=api.entRenderKeepsake('scorecard',payload);dl('huaihai-scorecard.'+r.ext,r.mime,r.content)}
        if($('entExpPoster'))$('entExpPoster').onclick=()=>{const r=api.entRenderKeepsake('poster',payload);dl('huaihai-poster.'+r.ext,r.mime,r.content)}
        if($('entExpNews'))$('entExpNews').onclick=()=>{const r=api.entRenderKeepsake('newspaper',payload);dl('huaihai-news.'+r.ext,r.mime,r.content)}
        if($('entExpBook'))$('entExpBook').onclick=()=>{const r=api.entRenderKeepsake('booklet',payload);dl('huaihai-booklet.'+r.ext,r.mime,r.content)}
        if($('entExpShare'))$('entExpShare').onclick=()=>{
          try{const res=api.entExportShareReplay(s,br,{title:g.spec.shortTitle});dl('huaihai-share.json','application/json',res.raw)}
          catch(e){onNote?.(e.message)}
        }
      });return
    }
    if(view==='collection'){
      const col=getCollection(),data=col.list()
      const cat=api.entChallengeCatalog(s.scenarioId,true)
      const evalRes=api.entEvaluateChallenges(br.selectedChallenges||[],br,s,null,'PLA')
      const matches=Object.values(data.matches||{})
      const html='<h4>自选挑战（不影响原胜负）</h4><ul class="ent-list">'+cat.map(c=>'<li><b>'+esc(c.title)+'</b>：'+esc(c.rule)+'</li>').join('')+'</ul>'+
        (evalRes.results.length?'<p>本局挑战：'+evalRes.results.map(r=>esc(r.title)+'='+esc(r.status)).join('，')+'</p>':'')+
        '<h4>本地收藏（'+matches.length+'）</h4><div class="ent-actions"><button id="entSaveBm">收藏当前对局</button></div>'+
        '<ul class="ent-list">'+matches.map(m=>'<li>'+esc(m.title)+'（'+esc(m.scenarioId)+'）</li>').join('')+'</ul>'+
        '<h4>添加回合笔记</h4><div class="ent-search"><input id="entNoteTxt" placeholder="输入笔记（纯文本显示）"><button id="entNoteAdd">保存</button></div>'+
        '<ul class="ent-list">'+(data.notes||[]).map(n=>'<li>'+esc(n.text)+' <small>'+esc(n.frameIndex!==null?'帧 #'+n.frameIndex:'不可定位')+'</small></li>').join('')+'</ul>'
      show('自选挑战与战役收藏',html,()=>{
        if($('entSaveBm'))$('entSaveBm').onclick=()=>{
          col.bookmarkMatch({matchId:br.matchId,scenarioId:s.scenarioId,rules:s.rules,title:g.spec.shortTitle+' T'+s.turn,vp:s.vp,outcome:s.outcome,initialConfig:br.configSnapshot})
          openView('collection')
        }
        if($('entNoteAdd'))$('entNoteAdd').onclick=()=>{
          const v=$('entNoteTxt').value||''
          if(v.trim()){col.addNote(br.matchId,br.branchId,br.facts.length||null,v.trim());openView('collection')}
        }
      });return
    }
    if(view==='settings'){
      const amb=getAmbience()?.getPref?.()||{masterMuted:false,ambient:0,battle:45,music:0}
      const chk=(k,t)=>'<label class="ent-toggle"><input type="checkbox" data-set="'+k+'" '+(set[k]?'checked':'')+'> '+t+'</label>'
      const html=chk('enabled','启用娱乐增强总开关（关闭后保留已有档案与 M18 复盘）')+
        chk('cues','战果轻提示与卡片')+chk('medals','勋章陈列室与预览')+chk('career','战绩档案与评价')+
        chk('honours','部队战史与功勋')+chk('archive','历史百科与日期简报')+chk('contrast','历史对照')+
        chk('film','战役纪实与导出')+chk('ambience','视听装饰层')+chk('hall','指挥部大厅入口')+
        chk('showHallOnLaunch','下次启动先进入指挥部大厅')+chk('reducedMotion','减弱动态效果')+
        '<h4>分路音频控制</h4><p>环境音量 '+amb.ambient+'% · 战斗音效 '+amb.battle+'% · 原创音乐 '+amb.music+'%</p>'
      show('娱乐增强与视听设置',html,d=>{
        for(const inp of d.querySelectorAll('[data-set]')||[]){
          inp.onchange=()=>{
            const next=saveSettings({[inp.dataset.set]:!!inp.checked})
            onSettingsChanged?.(next)
          }
        }
      })
    }
  }
  return {openView,close,isOpen}
}
