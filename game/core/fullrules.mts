// Full Rules (fatigue, perpetual motion, slow march, full rest, promote militia,
// optional tactical & campaign modifiers, off-board reinforcement combat) (WQ).
export function createFullRules(ctx: any) {
  // lobster-trace: hh.fullrules.fatigue
  const { data, map, list, at, dist, zoc, hasSupplyLine, capacity, roll, damage, check, add, cell, column } = ctx
  const PLA_TANK_ID = 'SHEET1_PLA_R07C04'

  function addFatigue(s: any, u: any, amount = 1, source = 'other') {
    // lobster-trace: hh.fullrules.fatigue
    if (!s.options?.fullRules || !u || u.steps <= 0 || u.type === 'militia') return
    if (u.perpetual && source !== 'combat') return
    for (let i = 0; i < amount; i++) {
      if (u.steps <= 0) break
      if (u.status === 2) {
        damage(s, u)
      } else if (u.status === 1) {
        u.status = 2
        u.fatigue = 0
        add(s, u.name + ' 疲惫再加疲劳 → 失能')
      } else {
        u.fatigue = (u.fatigue ?? 0) + 1
        if (u.fatigue > (u.quality ?? 0)) {
          u.status = 1
          u.fatigue = 0
          add(s, u.name + ' 疲劳超过素质 ' + (u.quality ?? 0) + ' → 疲惫')
        } else {
          add(s, u.name + ' 疲劳值 +1（当前 ' + u.fatigue + '/' + (u.quality ?? 0) + '）')
        }
      }
    }
  }

  function restFull(s: any, u: any) {
    // lobster-trace: hh.fullrules.rest
    const foe = u.side === 'PLA' ? 'KMT' : 'PLA'
    if (zoc(s, foe).has(u.hex)) {
      const r = roll(s)
      if (r < 4) {
        u.done = true
        add(s, u.name + ' 敌前休整骰 ' + r + ' 失败')
        return
      }
      add(s, u.name + ' 敌前休整骰 ' + r + ' 成功')
    }
    if (u.status === 2) {
      u.status = 1
      u.fatigue = 0
      add(s, u.name + ' 休整：失能 → 疲惫')
    } else if (u.status === 1) {
      u.status = 0
      u.fatigue = u.quality ?? 0
      add(s, u.name + ' 休整：疲惫 → 疲劳 ' + u.fatigue)
    } else if ((u.fatigue ?? 0) >= 3) {
      u.fatigue = 1
      add(s, u.name + ' 休整：疲劳 3 → 1')
    } else if ((u.fatigue ?? 0) > 0) {
      u.fatigue = 0
      add(s, u.name + ' 休整：清除疲劳')
    } else {
      throw Error('单位无疲劳或负面状态，无需休整')
    }
    u.done = true
  }

  function promotionPairs(s: any) {
    // lobster-trace: hh.preflight.promote
    if(!s.options.fullRules || s.phase!==2 || s.replacements<1)return []
    return list(s).filter((m:any)=>m.hex&&m.side==='PLA'&&m.type==='militia').flatMap((m:any)=>
      at(s,m.hex).filter((t:any)=>t.side==='PLA'&&t.type==='infantry'&&t.steps>0&&t.steps<t.maxSteps)
        .map((t:any)=>({m,t})))
  }

  function promoteMilitia(s: any, militiaId: string, targetId: string) {
    // lobster-trace: hh.fullrules.rest
    check(s.options?.fullRules && s.phase === 2 && s.replacements >= 1, '荣升主力仅限完整规则增援阶段且需 1 点补员')
    const m = s.units[militiaId]
    const t = s.units[targetId]
    check(m?.hex && m.side === 'PLA' && m.type === 'militia', '请选择在场解放军民兵')
    check(promotionPairs(s).some((pair:any)=>pair.m===m&&pair.t===t), '同格无受损步兵单位')
    m.hex = null; m.steps = 0
    t.steps++
    s.replacements--
    add(s, '荣升主力 · 移除民兵使 ' + t.name + ' 恢复 1 级兵力')
  }

  function transferXuzhouSupply(s: any, targetFormation: string, amount = 1) {
    // lobster-trace: hh.fullrules.campaign_opts
    check(s.options?.xuzhouTransfer && s.phase === 1, '未开启徐州剿总物资供给或非后勤阶段')
    check(targetFormation !== '徐州剿总' && Number.isInteger(amount) && amount >= 1, '目标兵团或数量无效')
    const xzHq = list(s).find((u: any) => u.hex && u.side === 'KMT' && u.formation === '徐州剿总' && u.type === 'hq')
    const dstHq = list(s).find((u: any) => u.hex && u.side === 'KMT' && u.formation === targetFormation && u.type === 'hq')
    check(xzHq && dstHq, '未找到在场指挥部')
    check((s.supply['徐州剿总'] ?? 0) >= amount, '徐州剿总搭载补给不足')
    const maxDst = s.supplyMax[targetFormation] ?? 0
    check((s.supply[targetFormation] ?? 0) + amount <= maxDst, '超出目标兵团补给上限')
    const plaOcc = new Set(list(s).filter((u: any) => u.hex && u.side === 'PLA').map((u: any) => u.hex))
    const blocked = new Set<string>([...zoc(s, 'PLA'), ...plaOcc])
    check(hasSupplyLine(xzHq.hex, dstHq.hex, blocked, xzHq.range ?? 3), '目标指挥部不在徐州剿总指挥范围或运输线被阻')
    s.supply['徐州剿总'] -= amount
    s.supply[targetFormation] = (s.supply[targetFormation] ?? 0) + amount
    add(s, '徐州剿总物资供给 · 向 ' + targetFormation + ' 转配 ' + amount + ' 点补给')
  }

  function canTransferSupply(s: any, targetFormation: string, amount = 1) {
    // lobster-trace: hh.fullrules.campaign_opts
    if (!s.options?.xuzhouTransfer || s.phase !== 1) return false
    if (targetFormation === '徐州剿总' || !Number.isInteger(amount) || amount < 1) return false
    const xzHq = list(s).find((u: any) => u.hex && u.side === 'KMT' && u.formation === '徐州剿总' && u.type === 'hq')
    const dstHq = list(s).find((u: any) => u.hex && u.side === 'KMT' && u.formation === targetFormation && u.type === 'hq')
    if (!xzHq || !dstHq) return false
    if ((s.supply['徐州剿总'] ?? 0) < amount) return false
    const maxDst = s.supplyMax[targetFormation] ?? 0
    if ((s.supply[targetFormation] ?? 0) + amount > maxDst) return false
    const plaOcc = new Set(list(s).filter((u: any) => u.hex && u.side === 'PLA').map((u: any) => u.hex))
    const blocked = new Set<string>([...zoc(s, 'PLA'), ...plaOcc])
    return hasSupplyLine(xzHq.hex, dstHq.hex, blocked, xzHq.range ?? 3)
  }

  function recordTankKill(s: any, u: any) {
    // lobster-trace: hh.fullrules.campaign_opts
    if (!s.options?.tankReplenish || u.side !== 'KMT' || u.steps > 0) return
    if (!['armor', 'mech_infantry', 'armored_car'].includes(u.type)) return
    s.tankTrack = [...(s.tankTrack ?? []), { id: u.id, pos: 3 }]
    add(s, '坦克大队补充 · ' + u.name + ' 放入综合进度条 3 格')
  }

  function tickTankTrack(s: any) {
    // lobster-trace: hh.fullrules.campaign_opts
    if (!s.options?.tankReplenish || !s.tankTrack?.length) return
    for (const item of s.tankTrack) item.pos = Math.max(0, item.pos - 1)
  }

  function restorePlaTank(s: any, hex?: string) {
    // lobster-trace: hh.fullrules.campaign_opts
    check(s.options?.tankReplenish && s.phase === 2, '未开启坦克大队补充或非增援阶段')
    const idx = (s.tankTrack ?? []).findIndex((x: any) => x.pos === 0)
    check(idx >= 0, '进度条暂无抵达 0 格的蒋军装甲单位')
    const tank = s.units[PLA_TANK_ID]
    check(tank, '未找到解放军坦克大队')
    if (tank.hex) {
      check(tank.flipped || tank.steps < tank.maxSteps || tank.status > 0, '坦克大队已处于完好状态')
      tank.flipped = false; tank.status = 0; tank.steps = tank.maxSteps
      add(s, '坦克大队补充 · 解放军坦克大队翻回正面')
    } else {
      const target = hex && map[hex]?.source && capacity(s, hex, [{ ...tank, steps: 1 }])
        ? hex
        : Object.keys(map).find(h => map[h].source && capacity(s, h, [{ ...tank, steps: 1 }]))
      check(target, '无合法解放军补给源格可放置坦克大队')
      tank.hex = target; tank.steps = Math.max(1, tank.maxSteps); tank.flipped = true; tank.status = 0
      add(s, '坦克大队补充 · 解放军坦克大队背面朝上于 ' + target + ' 增援进场')
    }
    s.tankTrack.splice(idx, 1)
  }

  function checkCoordination(s: any, attackers: any[]) {
    // lobster-trace: hh.fullrules.campaign_opts
    if (!s.options?.coordination || !attackers.length) return 0
    const faction = attackers[0].side
    if (faction === 'KMT') {
      const forms = new Set(attackers.filter(u => u.formation !== '徐州剿总').map(u => u.formation))
      if (forms.size <= 1) return 0
      const raw = roll(s)
      if (raw > forms.size) { add(s, '协同判定 · 骰 ' + raw + ' > ' + forms.size + ' 通过'); return 0 }
      add(s, '协同判定 · 骰 ' + raw + ' ≤ ' + forms.size + ' 失败，修正 −' + raw)
      return -raw
    }
    const forms = new Set(attackers.map(u => u.formation))
    const armies = new Set(attackers.map(u => u.setup?.armyGroup).filter(Boolean))
    if (forms.size <= 1 && armies.size <= 1) return 0
    const raw = roll(s)
    if (raw > 2) { add(s, '协同判定 · 骰 ' + raw + ' > 2 通过'); return 0 }
    add(s, '协同判定 · 骰 ' + raw + ' ≤ 2 失败，修正 −' + raw)
    return -raw
  }

  function applyTacticalOptions(s: any, p: any, off: any, rawDie: number) {
    // lobster-trace: hh.fullrules.tactics
    const res = {
      die: rawDie,
      mod: 0,
      minAtkLoss: 0,
      minDefLoss: 0,
      isolatedDefenders: null as string[] | null,
      leadId: null as string | null,
      clearShifts: false,
    }
    if (!s.options?.tacticalOptions) return res
    const attackers = p.attackers.map((id: string) => s.units[id])
    const faction = attackers[0]?.side ?? 'PLA'
    if (off.nightRaid) {
      const crossers = attackers.filter((u: any) => p.reasons?.some((r: string) => r.includes(u.name + ' 跨河'))).length
      const nr = roll(s)
      const adj = nr - crossers
      const need = faction === 'PLA' ? 5 : 6
      if (adj >= need) {
        const chosen = off.nightTarget && p.defenders.includes(off.nightTarget) ? off.nightTarget : p.defenders[0]
        res.isolatedDefenders = [chosen]
        res.clearShifts = true
        add(s, '夜袭 · 骰 ' + nr + (crossers ? '−' + crossers : '') + ' 成功，单挑 ' + s.units[chosen].name + ' 并忽略修正')
      } else {
        res.mod -= 1
        add(s, '夜袭 · 骰 ' + nr + (crossers ? '−' + crossers : '') + ' 失败，战斗骰 −1')
      }
    }
    if (off.melee) {
      check(attackers.some((u: any) => (u.quality ?? 0) >= 3), '白刃肉搏需要至少 1 枚素质 3 单位')
      const mr = roll(s)
      res.minAtkLoss = 1
      if (mr >= 4) {
        res.minDefLoss = 1
        add(s, '白刃肉搏 · 骰 ' + mr + ' 成功，双方各至少损 1')
      } else {
        add(s, '白刃肉搏 · 骰 ' + mr + ' 失败，攻方至少损 1')
      }
    }
    if (off.echelon) {
      check(off.leadId && p.attackers.includes(off.leadId), '梯次攻势须指定主攻单位')
      const lead = s.units[off.leadId]
      res.leadId = off.leadId
      if (rawDie === 2 || rawDie === 3) res.die = 1
      else if (rawDie === 4 || rawDie === 5) res.die = 6
      if (lead.perpetual) res.mod += 1
      else if ((lead.quality ?? 0) === 0) res.mod -= 1
      add(s, '梯次攻势 · 主攻 ' + lead.name + '，骰 ' + rawDie + ' → ' + res.die + (res.mod ? '（修正 ' + (res.mod > 0 ? '+' : '') + res.mod + '）' : ''))
    }
    return res
  }

  function reserves(s:any) {
    // lobster-trace: hh.preflight.access
    if(s.phase!==2)return []
    const waves=[...(ctx.pack.waves??[])]
    if(!waves.some(w=>w.key==='bengbu')&&ctx.spec.hasOpening){
      waves.push({key:'bengbu',side:'KMT',label:'蚌埠待援',hexes:['2424'],campaignTurn:2,ids:ctx.pack.queue.bengbu})
    }
    const ct=s.date.campaignTurn??s.turn
    return waves.filter(w=>ct>=w.campaignTurn&&!s.wavesDone.includes(w.key)).map(w=>{
      const roster=w.key==='bengbu'?s.queue.bengbu:w.ids
      return {...w,ids:roster.filter((id:string)=>{
        const u=s.units[id]
        return u&&!u.hex&&u.steps>0&&u.side===w.side&&!s.assemblyRemoved?.includes(id)&&
          (w.key!=='bengbu'||w.ids.includes(id)||ctx.setup.pool(u))
      })}
    }).filter(w=>w.ids.length)
  }

  function reserveFor(s:any,id:string,to?:string){
    // lobster-trace: hh.preflight.access
    const wave=reserves(s).find(w=>w.ids.includes(id))
    check(wave,'非本阶段待援单位或尚未到达')
    check(!s.reserveUsed?.includes(id),'本阶段已经进攻或休整')
    if(to!==undefined)check(wave.hexes.includes(to),'目标不属于该单位增援格')
    return wave
  }

  function reserveRest(s:any,id:string){
    // lobster-trace: hh.preflight.resolve
    check(s.options.reinforceCombat&&s.options.fullRules,'请开启完整规则和增援战斗')
    reserveFor(s,id)
    restFull(s,s.units[id])
    ;(s.reserveUsed??=[]).push(id)
  }

  function finishReserve(s:any,w:any,u:any,hex?:string){
    // lobster-trace: hh.preflight.resolve
    if(w.vpPenalty&&!s.reserve35Done){
      s.reserve35Done=true
      s.vp.PLA-=w.vpPenalty
      s.ledger.push({id:'reserve35',turn:s.turn,side:'PLA',delta:-w.vpPenalty,clause:'淮6.51'})
      add(s,'预备第 35 军启用，解放军 VP -'+w.vpPenalty)
    }
    if(hex&&u.steps>0){
      u.hex=hex
      ctx.occupy(s,u)
      add(s,'增援 · '+u.name+' 于 '+hex+' 入场')
    }
    if(w.key==='bengbu'&&(u.hex||!u.steps))s.queue.bengbu=s.queue.bengbu.filter((id:string)=>id!==u.id)
    if(!s.wavesDone.includes(w.key)&&!reserves(s).some(x=>x.key===w.key))s.wavesDone.push(w.key)
  }

  function reinforceCombat(s: any, cmd: any) {
    // lobster-trace: hh.fullrules.reinforce_combat
    check(s.options?.reinforceCombat && s.phase === 2, '未开启增援战斗或非增援阶段')
    const ids: string[] = cmd.ids ?? []
    check(Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length, '请选择待援进攻单位')
    const waves=ids.map(id=>reserveFor(s,id,cmd.to))
    const attackers = ids.map(id => s.units[id])
    check(attackers.every(u => u && !u.hex && u.steps > 0), '参战单位须为场外待援单位')
    const faction = attackers[0].side
    check(attackers.every(u => u.side === faction), '不能混编不同阵营')
    const normalSum = attackers.reduce((n, u) => n + (u.small ? 0 : u.steps), 0)
    const smallSum = attackers.filter(u => u.small).length
    check(normalSum <= 6 && smallSum <= 3, '场外增援进攻超过单格堆叠上限')
    const to = cmd.to
    const defenders = at(s, to)
    check(map[to] && !map[to].water && defenders.length > 0 && defenders[0].side !== faction, '目标格无敌方单位')
    const atkPow = attackers.reduce((n, u) => n + (u.status >= 2 ? 0 : Math.floor(u.attack / (u.status ? 2 : 1))), 0)
    const defPow = defenders.reduce((n, u) => n + (u.status >= 2 ? 1 : Math.floor(u.defense / (u.status ? 2 : 1))), 0) + (map[to].village ? 1 : 0)
    const col = column(atkPow, defPow, map[to].terrain === 'mountain' ? -1 : 0, s.forts[to] ?? 0)
    s.reserveUsed=[...(s.reserveUsed??[]),...ids]
    const raw = roll(s)
    const outcome = cell(faction, col, raw)
    add(s, '增援战斗 · ' + to + ' · ' + atkPow + ' 对 ' + defPow + ' · ' + col + ' · 骰 ' + raw + ' · ' + outcome.raw)
    let aLoss = outcome.attacker.loss
    for (const u of attackers) {
      while (aLoss > 0 && u.steps > 0) { damage(s, u); aLoss-- }
      if (u.steps > 0) addFatigue(s, u, 1 + (outcome.attacker.fatigue ? 1 : 0), 'combat')
    }
    let dLoss = outcome.defender.loss
    for (const u of defenders) {
      while (dLoss > 0 && u.steps > 0) { damage(s, u); dLoss-- }
      if (u.steps > 0 && outcome.defender.fatigue) addFatigue(s, u, 1, 'combat')
    }
    const cleared = !at(s, to).length
    if(cleared)delete s.forts[to]
    attackers.forEach((u,i)=>finishReserve(s,waves[i],u,cleared?to:undefined))
    add(s,cleared?'增援战斗清空 '+to+'，幸存待援部队进场':'增援战斗未清空 '+to+'，幸存部队留待援池')
    return { cleared, attack:atkPow, defense:defPow, column: col, roll: raw, result: outcome.raw }
  }

  return {
    addFatigue,
    restFull,
    promotionPairs,reserves,reserveFor,reserveRest,finishReserve,
    promoteMilitia,
    transferXuzhouSupply,
    canTransferSupply,
    recordTankKill,
    tickTankTrack,
    restorePlaTank,
    checkCoordination,
    applyTacticalOptions,
    reinforceCombat,
  }
}
