// Campaign passive events (#1-#15), logistics extras (1.22-1.24), and reorganized units (WP).
export function createEvents(ctx: any) {
  // lobster-trace: hh.events.campaign
  const { data, map, list, at, adjacent, dist, zoc, hasSupplyLine, capacity, roll, damage, check, add, spec } = ctx

  function kmtRailwaySources(s: any) {
    // lobster-trace: hh.events.logistics
    const plaZ = zoc(s, 'PLA')
    const plaOcc = new Set(list(s).filter((u: any) => u.hex && u.side === 'PLA').map((u: any) => u.hex))
    const active = new Set<string>()
    const queue: string[] = []
    for (const id of ['2424', '2016', '4117']) {
      if (!map[id] || map[id].water) continue
      if ((s.control[id] ?? 'KMT') === 'PLA' || plaOcc.has(id) || plaZ.has(id)) continue
      active.add(id)
      queue.push(id)
    }
    while (queue.length) {
      const cur = queue.shift()!
      for (const dir of map[cur].rail) {
        const nxt = map[cur].n[dir]
        if (!nxt || active.has(nxt) || !map[nxt] || map[nxt].water) continue
        if ((s.control[nxt] ?? 'KMT') === 'PLA' || plaOcc.has(nxt) || plaZ.has(nxt)) continue
        active.add(nxt)
        queue.push(nxt)
      }
    }
    return active
  }

  function transportDetach(s: any, hex: string) {
    // lobster-trace: hh.events.logistics
    check(s.phase === 1 && !s.transportUsed, '独立运输支队仅限后勤阶段使用一次')
    const unitsHere = at(s, hex)
    check(unitsHere.some((u: any) => u.side === 'KMT'), '目标格无蒋军单位')
    const plaOcc = new Set(list(s).filter((u: any) => u.hex && u.side === 'PLA').map((u: any) => u.hex))
    const blocked = new Set<string>([...zoc(s, 'PLA'), ...plaOcc])
    const sources = kmtRailwaySources(s)
    check([...sources].some(src => hasSupplyLine(hex, src, blocked, 80)), '无法与蒋军补给源建立运输线')
    s.transportUsed = true
    const raw = roll(s)
    if (raw >= 4) {
      s.tempSupplied = [...new Set([...(s.tempSupplied ?? []), hex])]
      add(s, '独立运输支队 · ' + hex + ' 骰 ' + raw + ' 成功，临时有补给')
    } else {
      add(s, '独立运输支队 · ' + hex + ' 骰 ' + raw + ' 失败')
    }
  }

  function onUnitEnter(s: any, u: any, hex: string) {
    // lobster-trace: hh.events.logistics
    // lobster-trace: hh.events.refugees
    // lobster-trace: hh.scenarios.scen12
    if (!hex || !map[hex]) return
    const isXuzhouHq = [data.ids.liuZhi, data.ids.duYuming].includes(u.id)
    if (isXuzhouHq && hex !== '2310') {
      if ((s.supplyMax['徐州剿总'] ?? 0) > 9) {
        s.supplyMax['徐州剿总'] = 9
        s.supply['徐州剿总'] = Math.min(s.supply['徐州剿总'] ?? 0, 9)
        add(s, '徐州剿总离开徐州，搭载补给上限降至 9')
      }
      if (!s.events.xuzhouRefugeesTurn) {
        s.events.xuzhouRefugeesTurn = s.turn
        add(s, '事件 · 徐州难民触发，1–4 回合内徐州—蚌埠道路无效')
      }
    }
    if (s.events.mainForcePhobia && u.side === 'PLA' && dist(hex, '2310') === 1 && !s.outcome) {
      s.outcome = { winner: 'PLA', reason: 'main_force_phobia', clause: '淮1.3', breakdown: ctx.breakdown(s) }
      add(s, '事件 · 主力恐惧症触发，解放军进入徐州邻格获胜')
    }
    if (u.id === 'SHEET2_KMT_R00C07' && u.hex && hex === '2424') {
      u.hex = null; u.steps = 0
      s.vp.KMT += 3
      s.ledger.push({ id: 'party_assets_kmt', turn: s.turn, side: 'KMT', delta: 3, clause: '淮2.43' })
      add(s, '党产物资撤抵蚌埠，蒋军 +3 VP')
    }
  }

  function captureAssetsCheck(s: any, u: any) {
    // lobster-trace: hh.scenarios.scen12
    if (u.id === 'SHEET2_KMT_R00C07' && u.steps <= 0 && !s.ledger.some((e: any) => e.id.startsWith('party_assets'))) {
      s.liquidation++
      s.ledger.push({ id: 'party_assets_pla', turn: s.turn, side: 'PLA', delta: 0, clause: '淮2.43' })
      add(s, '党产物资被缴获，清算点数 +1（' + s.liquidation + '）')
    }
  }

  function checkXubengDefeat(s: any) {
    // lobster-trace: hh.events.xubeng
    if (s.events.xubengDefeat) return
    const conds = [
      s.control['2016'] === 'PLA',
      s.control['2310'] === 'PLA',
      s.control['2424'] === 'PLA',
      s.ledger.some((e: any) => e.id === 'annih:第七兵团'),
      s.ledger.some((e: any) => e.id === 'annih:第二兵团'),
      s.ledger.some((e: any) => e.id === 'annih:十二兵团'),
    ].filter(Boolean).length
    if (conds >= 2) {
      s.events.xubengDefeat = true
      const bd = ctx.breakdown(s)
      if (bd.townBonus && !s.ledger.some((e: any) => e.id === 'final_towns')) {
        s.vp.PLA += bd.townBonus
        s.ledger.push({ id: 'final_towns', turn: s.turn, side: 'PLA', delta: bd.townBonus, clause: '淮1.3' })
      }
      add(s, '事件 · 徐蚌会战失利触发，立即结算重镇占领 +' + bd.townBonus + ' VP，取消俘虏素质修正')
    }
  }

  function onOccupy(s: any, u: any, hex: string, prevOwner: string) {
    // lobster-trace: hh.events.campaign
    // lobster-trace: hh.events.xubeng
    if (!map[hex]?.town) return
    if (u.side === 'KMT' && prevOwner === 'PLA' && s.liquidation > 0) {
      s.liquidation = Math.max(0, s.liquidation - 1)
      add(s, '事件 · 电报大捷，夺回 ' + (map[hex].name ?? hex) + '，清算 -1（' + s.liquidation + '）')
    }
    if (u.side === 'PLA' && hex === '2310' && !s.events.xuzhouCapturedTurn) {
      s.events.xuzhouCapturedTurn = s.turn
      add(s, '事件 · 占领徐州，下回合起蒋军空军多掷 1 骰去最大，解放军行动阶段恢复炮兵')
    }
    checkXubengDefeat(s)
  }

  function onBattleRoll(s: any, faction: string, raw: number, hasFort: boolean) {
    // lobster-trace: hh.events.xubeng
    s.siegeTriggers = s.siegeTriggers ?? []
    if (faction === 'PLA' && hasFort && raw === 1 && s.siegeTriggers.length < 2) {
      s.siegeTriggers.push({ triggeredTurn: s.turn, activeFromTurn: s.turn + 1 })
      add(s, '事件 · 迫近作业触发（第 ' + s.siegeTriggers.length + ' 次），下回合起攻工事骰点 +' + s.siegeTriggers.length)
    }
  }

  function siegeBonus(s: any, faction: string, to: string) {
    // lobster-trace: hh.events.xubeng
    if (faction !== 'PLA' || !(s.forts[to] > 0)) return 0
    return (s.siegeTriggers ?? []).filter((t: any) => s.turn >= t.activeFromTurn).length
  }

  function onPrep(s: any) {
    // lobster-trace: hh.events.campaign
    // lobster-trace: hh.scenarios.scen4
    // lobster-trace: hh.scenarios.scen56
    const ct = s.date?.campaignTurn ?? s.turn
    // #10 张克侠、何基沣
    const thirdPac = list(s).filter((u: any) => u.hex && u.side === 'KMT' && u.formation === '第三绥区')
    if (thirdPac.some((u: any) => adjacent(u.hex).some((h: string) => at(s, h).some((v: any) => v.side === 'PLA')))) {
      for (const target of thirdPac) {
        if (!target.hex || target.steps <= 0) continue
        const raw = roll(s)
        const die = Math.max(1, Math.min(7, raw + 1 - (target.quality ?? 0) + (target.status > 0 ? 1 : 0)))
        const row = data.tables.prisoner[die - 1]?.cells?.['政攻']
        if (row?.prisoners > 0) {
          const take = Math.min(target.steps, row.prisoners)
          for (let i = 0; i < take; i++) damage(s, target)
          s.replacements = Math.min(19, s.replacements + take)
        } else if (row?.fatigue && target.hex) {
          if (target.status >= 2) damage(s, target)
          else target.status++
        }
        add(s, '事件 · 张克侠/何基沣政攻 ' + target.name + ' 骰 ' + raw + '+1 → ' + die)
      }
    }
    // #11 廖运周
    if (!s.events.liaoYunzhou) {
      const k12 = list(s).filter((u: any) => u.hex && u.side === 'KMT' && u.formation === '十二兵团')
      if (k12.some((u: any) => adjacent(u.hex).some((h: string) => at(s, h).some((v: any) => v.side === 'PLA')))) {
        const victim = k12.find((u: any) => ['14', '85'].includes(String(u.parentCode)) && u.type === 'infantry')
        if (victim) {
          s.events.liaoYunzhou = true
          while (victim.steps > 0) damage(s, victim)
          s.replacements = Math.min(19, s.replacements + 1)
          add(s, '事件 · 廖运周起义，移除 ' + victim.name + '，解放军补员 +1')
        }
      }
    }
    // #12 王张十一纵
    if (ct >= 16 && !s.events.wangZhang && !s.ledger.some((e: any) => e.id === 'annih:十二兵团')) {
      s.events.wangZhang = true
      const zy11 = list(s).filter((u: any) => u.setup?.armyGroup === '中野' && u.setup?.formation === '十一纵')
      for (const u of zy11) u.formation = '华野十一纵'
      add(s, '事件 · 王张十一纵，中野十一纵改归华野编制')
    }
    if (s.events.wangZhang && s.ledger.some((e: any) => e.id === 'annih:十二兵团')) {
      s.events.wangZhang = false
      const zy11 = list(s).filter((u: any) => u.setup?.armyGroup === '中野' && u.setup?.formation === '十一纵')
      for (const u of zy11) u.formation = '中野十一纵'
    }
    // Stalemate rules for Scenarios 4/5/6
    s.skipActions = false
    if (spec.stalemate === 'fixed5') {
      const r = roll(s)
      if (r >= 5) { s.skipActions = true; add(s, '僵持不下 · 骰 ' + r + '，本回合跳过所有行动阶段') }
      else add(s, '僵持不下判定 · 骰 ' + r + '，正常行动')
    } else if (spec.stalemate === 'shorten5' && s.options.campaignStalemate) {
      const r = roll(s)
      if (r >= 5 && s.maxTurns > s.turn) { s.maxTurns--; add(s, '战役僵持 · 骰 ' + r + '，终局提前至第 ' + s.maxTurns + ' 回合') }
      else add(s, '战役僵持判定 · 骰 ' + r)
    } else if (spec.stalemate === 'truce4' && s.options.strategicStalemate) {
      const count = (s.truceVotes?.PLA ? 1 : 0) + (s.truceVotes?.KMT ? 1 : 0)
      const r = roll(s)
      if (r + count >= 4) { s.skipActions = true; add(s, '战略僵持 · 骰 ' + r + '+' + count + '，本回合休战跳过行动阶段') }
      else add(s, '战略僵持判定 · 骰 ' + r + '+' + count + '，未休战')
      s.truceVotes = { PLA: false, KMT: false }
    }
  }

  function onActionStart(s: any, phase: number) {
    // lobster-trace: hh.events.xubeng
    // lobster-trace: hh.events.campaign
    if (s.events.xuzhouCapturedTurn && [3, 5].includes(phase)) {
      for (const u of list(s)) if (u.hex && u.side === 'PLA' && u.type.startsWith('artillery')) u.spent = false
    }
    s.breakoutHexes = []
    if (s.events.xubengDefeat && phase === 4) {
      const fortHexes = Object.keys(s.forts)
      for (const h of fortHexes) {
        const garrison = at(s, h).filter((u: any) => u.side === 'KMT')
        if (!garrison.length) continue
        const forms = new Set(garrison.map((u: any) => u.formation))
        const isSurrounded = [...forms].some(f => s.surroundedSince[f] !== undefined)
        if (!isSurrounded) continue
        const mod = garrison.some((u: any) => u.formation === '十六兵团') ? -1 : garrison.some((u: any) => ['第二兵团', '第七兵团', '十二兵团', '十三兵团', '徐州剿总'].includes(u.formation)) ? 1 : 0
        const r = roll(s)
        if (r + mod >= 5) {
          delete s.forts[h]
          s.breakoutHexes.push(h)
          add(s, '事件 · 自行突围 ' + h + ' 骰 ' + r + (mod >= 0 ? '+' : '') + mod + '，移除工事，须发起突围进攻')
        } else {
          add(s, '自行突围判定 ' + h + ' 骰 ' + r + (mod >= 0 ? '+' : '') + mod + '，未触发')
        }
      }
    }
    if (phase === 6) {
      const hq16 = list(s).find((u: any) => u.hex && u.side === 'KMT' && u.formation === '十六兵团' && u.type === 'hq')
      if (hq16 && list(s).some((u: any) => u.hex && u.side === 'PLA' && dist(u.hex, hq16.hex) <= 6)) {
        const xzHq = list(s).find((u: any) => u.hex && u.side === 'KMT' && u.formation === '徐州剿总' && u.type === 'hq')
        const target = !at(s, '2016').some((u: any) => u.side === 'PLA') ? '2016' : (xzHq?.hex ?? '2310')
        s.sunYuanliang = target
        add(s, '事件 · 孙飞将军元良，十六兵团指挥部须向 ' + target + ' 撤退')
      } else {
        s.sunYuanliang = null
      }
    }
  }

  function onEndTurn(s: any) {
    // lobster-trace: hh.events.campaign
    // #8 南北对进
    const plaZ = zoc(s, 'PLA')
    const line = data.corridors.xuzhouBengbu
    const clean = line.every((h: string) => !at(s, h).some((u: any) => u.side === 'PLA') && !plaZ.has(h))
    if (clean) {
      const key = 'south_north:T' + s.turn
      if (!s.ledger.some((e: any) => e.id === key)) {
        const pts = s.events.xubengDefeat ? 5 : 1
        s.vp.KMT += pts
        s.ledger.push({ id: key, turn: s.turn, side: 'KMT', delta: pts, clause: '淮1.3' })
        add(s, '事件 · 南北对进，徐蚌补给线畅通，蒋军 +' + pts + ' VP')
      }
    }
    // #9 转进淮河
    if (s.events.xubengDefeat && !s.events.huaiheRetreat) {
      const corps = ['第二兵团', '第六兵团', '第七兵团', '第八兵团', '十二兵团', '十三兵团', '十六兵团', '第一绥区', '第三绥区']
      const intact = corps.filter(f => !s.ledger.some((e: any) => e.id === 'heavy:' + f || e.id === 'annih:' + f)).length
      if (intact <= 2) {
        s.events.huaiheRetreat = true
        add(s, '事件 · 转进淮河开启，蒋军单位可从边界格脱离计分')
      }
    }
  }

  function exitBoard(s: any, id: string) {
    // lobster-trace: hh.events.campaign
    check(s.events.huaiheRetreat && s.phase === 6, '转进淮河未开启或非蒋军移动阶段')
    const u = s.units[id]
    check(u?.hex && u.side === 'KMT' && !u.done, '单位不可脱离')
    const h = map[u.hex]
    check(h.col === 0 || h.col === 46 || h.row === 1 || h.row === 24, '单位不在边界格')
    const pts = u.type === 'hq' ? 1 : (u.small ? 0 : u.steps)
    u.hex = null; u.done = true
    if (pts > 0) {
      s.vp.KMT += pts
      s.ledger.push({ id: 'retreat:' + u.id, turn: s.turn, side: 'KMT', delta: pts, clause: '淮1.3' })
    }
    add(s, '转进淮河 · ' + u.name + ' 脱离战场，蒋军 +' + pts + ' VP')
  }

  function deployReorg(s: any, cmd: any) {
    // lobster-trace: hh.events.reorg
    check(s.phase === 2, '整编入场仅限增援阶段')
    const u = s.units[cmd.id]
    const hq = s.units[cmd.hqId]
    check(u && !u.hex && u.setup.formation === '整编', '非待命整编单位')
    check(hq?.hex && hq.type === 'hq' && hq.side === u.side, '目标不是在场己方指挥部')
    check(capacity(s, hq.hex, [u]), '指挥部所在格堆叠已满')
    if (u.side === 'PLA') {
      check(s.replacements >= 2, '解放军整编旅入场需 2 点补员')
      s.replacements -= 2
    } else {
      const idx = (s.kmtReorgReady ?? []).findIndex((e: any) => e.availableTurn <= s.turn)
      check(idx >= 0, '暂无解锁且到达可用回合的蒋军整编师名额')
      s.kmtReorgReady.splice(idx, 1)
    }
    u.steps = u.maxSteps
    u.hex = hq.hex
    u.formation = hq.formation
    u.independent = false
    u.done = false
    add(s, '整编入场 · ' + u.name + ' 并入 ' + hq.formation + '（' + hq.hex + '）')
  }

  function applyTreeBark(s: any) {
    // lobster-trace: hh.scenarios.scen56
    if (!spec.treeBark) return
    const plaZ = zoc(s, 'PLA'), kmtZ = zoc(s, 'KMT')
    const plaOcc = new Set(list(s).filter((u: any) => u.hex && u.side === 'PLA').map((u: any) => u.hex))
    const kmtOcc = new Set(list(s).filter((u: any) => u.hex && u.side === 'KMT').map((u: any) => u.hex))
    const plaBlocked = new Set<string>([...kmtZ, ...kmtOcc])
    const kmtBlocked = new Set<string>([...plaZ, ...plaOcc])
    const plaSources = Object.keys(map).filter(id => map[id].source)
    const kmtSources = [...kmtRailwaySources(s)]
    let count = 0
    for (const u of list(s)) {
      if (!u.hex) continue
      const sources = u.side === 'PLA' ? plaSources : kmtSources
      const blocked = u.side === 'PLA' ? plaBlocked : kmtBlocked
      const linked = sources.some(src => hasSupplyLine(u.hex, src, blocked, 80))
      if (!linked) {
        while (u.steps > 0) damage(s, u)
        count++
      }
    }
    if (count) add(s, '树皮充饥 · 移除 ' + count + ' 枚无补给联络线单位')
  }

  function isRoadBlockedByRefugees(s: any, fromHex: string, toHex: string) {
    // lobster-trace: hh.events.refugees
    const onLine = (line: string[]) => {
      for (let i = 0; i < line.length - 1; i++) {
        if ((line[i] === fromHex && line[i + 1] === toHex) || (line[i] === toHex && line[i + 1] === fromHex)) return true
      }
      return false
    }
    const cal = s.date
    if (cal?.roadsDisabled?.lianyungangXuzhou && onLine(data.corridors.lianyungangXuzhou)) return true
    if (cal?.roadsDisabled?.xuzhouBengbu && onLine(data.corridors.xuzhouBengbu)) return true
    if (s.events.xuzhouRefugeesTurn && s.turn - s.events.xuzhouRefugeesTurn < 4 && onLine(data.corridors.xuzhouBengbu)) return true
    return false
  }

  return {
    kmtRailwaySources,
    transportDetach,
    onUnitEnter,
    captureAssetsCheck,
    checkXubengDefeat,
    onOccupy,
    onBattleRoll,
    siegeBonus,
    onPrep,
    onActionStart,
    onEndTurn,
    exitBoard,
    deployReorg,
    applyTreeBark,
    isRoadBlockedByRefugees,
  }
}
