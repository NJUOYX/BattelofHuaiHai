import { recordReview, validateReview } from './history.mts'
import { createOpening } from './opening.mts'
import { createField } from './field.mts'
import { createGame } from './tactics.mts'
import { createEvents } from './events.mts'
import { createFullRules } from './fullrules.mts'
import { SCENARIO_SPECS, getScenarioCalendar, evaluateScenarioVictory } from '../scenarios/catalog.mts'
export function createCampaign(data: any, script: number[] = [], scenarioId = 'scen_3') {
  // lobster-trace: hh.release.game
  // lobster-trace: hh.release.offline
  // lobster-trace: hh.scenarios.switcher
  const map = data.map
  const spec = SCENARIO_SPECS[scenarioId] ?? SCENARIO_SPECS.scen_3
  const pack = data.scenarios?.[scenarioId] ?? (scenarioId === 'scen_3' ? {
    initialDeployments: data.initialDeployments,
    forts: data.forts,
    control: data.control,
    initialSupply: data.initialSupply,
    formationOverrides: {},
    stepLosses: {},
    initialFormationLosses: {},
    queue: data.queue,
    waves: [],
    earlyFlankEligible: [],
    partyAssetsId: null,
  } : null)
  if (!pack) throw Error('未找到剧本数据: ' + scenarioId)
  const calendar = scenarioId === 'scen_3' ? data.calendar : getScenarioCalendar(spec)
  const phases = ['准备', '后勤', '增援', '解放军第一行动', '蒋军第一行动', '解放军第二行动', '蒋军第二行动', '结束', '解放军第三行动', '蒋军第三行动']
  const army: Record<string, string> = { PLA: '解放军', KMT: '蒋军' }
  const enemy = (f: string) => (f === 'PLA' ? 'KMT' : 'PLA')
  const side = (s: any) => ([3, 5, 8].includes(s.phase) ? 'PLA' : [4, 6, 9].includes(s.phase) ? 'KMT' : null)
  const list = (s: any): any[] => Object.values(s.units)
  const at = (s: any, h: string) => list(s).filter(u => u.hex === h && h)
  const dir = (a: string, b: string) => Object.keys(map[a].n).find(k => map[a].n[k] === b)
  const adjacent = (h: string): string[] => Object.values(map[h].n)
  const dist = (a: string, b: string) => { const x = map[a].q - map[b].q, y = map[a].r - map[b].r; return Math.max(Math.abs(x), Math.abs(y), Math.abs(x + y)) }
  const check = (ok: any, msg = '操作不合法') => { if (!ok) throw Error(msg) }
  const stat = (u: any, k: string) => (u.status >= 2 ? (k === 'attack' ? 0 : 1) : Math.floor((u[k] ?? 0) / (u.status ? 2 : 1)))
  function add(s: any, text: string) {
    // lobster-trace: hh.session.journal
    s.log.push('第 ' + s.turn + ' 回合（' + s.date.days + '）· ' + phases[s.phase] + ' ｜ ' + text)
  }
  function participants(s: any, attackers: string[], defenders: string[]) {
    // lobster-trace: hh.session.journal
    const names=(ids: string[])=>ids.map(id=>s.units[id].name).join('、')
    return ' · 攻方 '+names(attackers)+' · 守方 '+names(defenders)
  }
  const armor = (u: any) => ['armor', 'mech_infantry', 'armored_car'].includes(u.type)
  const hasRoadEdge = (a: string, d: string) => map[a].road.includes(d) || map[a].rail.includes(d)
  const group = (s: any, ids: string[]) => { check(Array.isArray(ids) && new Set(ids).size === ids.length && ids.every(k => Object.hasOwn(s.units, k) && s.units[k].hex), '单位无效或重复'); return ids.map(k => s.units[k]) }

  function corridorBlocked(s: any, fromHex: string, toHex: string) {
    // lobster-trace: hh.release.game
    return events.isRoadBlockedByRefugees(s, fromHex, toHex)
  }

  function start(seed = Date.now()) {
    // lobster-trace: hh.release.game
    // lobster-trace: hh.release.offline
    // lobster-trace: hh.scenarios.scen12
    // lobster-trace: hh.scenarios.scen4
    // lobster-trace: hh.scenarios.scen56
    const units = structuredClone(data.units)
    for (const [uid, form] of Object.entries(pack.formationOverrides ?? {})) {
      if (units[uid]) units[uid].formation = form
    }
    for (const dep of pack.initialDeployments) {
      if (units[dep.counterId]) units[dep.counterId].hex = dep.hex
    }
    for (const [uid, loss] of Object.entries(pack.stepLosses ?? {}) as Array<[string, number]>) {
      const u = units[uid]
      if (!u) continue
      u.steps = Math.max(0, u.steps - loss)
      if (u.steps === 0) u.hex = null
    }
    const opts: any = { airdroppedOrder: false }
    if (spec.family === 'early') {
      opts.assembly = false
      opts.partyAssets = false
      if (spec.stalemate === 'shorten5') opts.campaignStalemate = false
      if (spec.stalemate === 'truce4') opts.strategicStalemate = false
    }
    return {
      schema: 2,
      rules: scenarioId === 'scen_3' ? 'HH-0.1-SCEN3' : 'HH-0.1-' + scenarioId.toUpperCase(),
      scenarioId,
      turn: 1,
      maxTurns: spec.turns,
      date: structuredClone(calendar[0]),
      phase: spec.initialPhase ?? 0,
      rev: 0,
      units,
      seed: seed >>> 0,
      cursor: 0,
      air: 0,
      replacements: spec.initialReplacements ?? 6,
      rail: 2,
      vp: { PLA: 0, KMT: 0 },
      liquidation: spec.initialLiquidation ?? 0,
      supplyMax: structuredClone(data.supplyMax),
      supply: structuredClone(pack.initialSupply ?? data.initialSupply),
      options: opts,
      events: {
        haizhouRefugees: true,
        mainForcePhobia: spec.mainForcePhobia ?? true,
        duYumingReplaced: spec.id === 'scen_4',
        xubengDefeat: !!spec.xubengDefeat,
        xuzhouRefugeesTurn: null,
        xuzhouCapturedTurn: null,
        liaoYunzhou: false,
        wangZhang: false,
        huaiheRetreat: false,
      },
      queue: structuredClone(pack.queue ?? data.queue),
      reserveUsed: [] as string[],
      wavesDone: [] as string[],
      earlyFlankUsed: false,
      reserve35Done: false,
      kmtReorgReady: [] as any[],
      tankTrack: [] as any[],
      transportUsed: false,
      tempSupplied: [] as string[],
      skipActions: false,
      breakoutHexes: [] as string[],
      truceVotes: { PLA: false, KMT: false },
      sunYuanliang: null as string | null,
      combat: false,
      moving: null,
      formations: [] as string[],
      control: structuredClone(pack.control ?? data.control),
      forts: structuredClone(pack.forts ?? data.forts),
      pending: null as any,
      battle: null as any,
      last: null as any,
      undo: null as any,
      outcome: null as any,
      ledger: [] as any[],
      formationLosses: structuredClone(pack.initialFormationLosses ?? {}),
      surroundedSince: {} as Record<string, number>,
      siegeTriggers: [] as any[],
      broken: [] as string[],
      log: spec.initialPhase === 5 ? ['第 1 回合（' + calendar[0].days + '）· 准备 ｜ 突然打响：直接从解放军第二行动阶段开始'] : [],
    }
  }

  function roll(s: any) {
    // lobster-trace: hh.release.game
    s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0
    return script[s.cursor++] ?? (1 + Math.floor((s.seed * 6) / 4294967296))
  }

  function hasSupplyLine(fromHex: string, toHex: string, blocked: Set<string>, maxDist = Infinity) {
    // lobster-trace: hh.release.game
    if (!map[fromHex] || !map[toHex] || map[fromHex].water || map[toHex].water) return false
    if (fromHex === toHex) return true
    const q: Array<[string, number]> = [[fromHex, 0]]
    const seen = new Set<string>([fromHex])
    while (q.length) {
      const [cur, d] = q.shift()!
      if (d >= maxDist) continue
      for (const nxt of adjacent(cur)) {
        if (seen.has(nxt) || map[nxt].water) continue
        if (nxt === toHex) return true
        if (blocked.has(nxt)) continue
        seen.add(nxt)
        q.push([nxt, d + 1])
      }
    }
    return false
  }

  function zoc(s: any, faction: string) {
    // lobster-trace: hh.release.game
    // lobster-trace: hh.fullrules.campaign_opts
    const set = new Set<string>()
    const weight: Record<string, number> = {}
    for (const u of list(s)) if (u.hex && !u.small && u.side === faction) weight[u.hex] = (weight[u.hex] ?? 0) + u.steps
    for (const [h, total] of Object.entries(weight)) {
      if (total >= 4 && !s.forts[h]) {
        for (const [d, t] of Object.entries(map[h].n) as Array<[string, string]>) {
          if (!map[t].water && !s.forts[t] && (!map[h].river.includes(d) || hasRoadEdge(h, d))) set.add(t)
        }
      }
    }
    if (s.options?.maintainTraffic && faction === 'PLA') {
      for (const src of ['2424', '2016', '4117']) {
        if (at(s, src).some(u => u.side === 'KMT' && !u.small)) set.delete(src)
      }
    }
    return set
  }

  function capacity(s: any, h: string, us: any[]) {
    // lobster-trace: hh.release.game
    const stack = [...at(s, h).filter(u => !us.includes(u)), ...us]
    const mult = s.forts[h] && us[0].side === 'KMT' ? 3 : 1
    return stack.every(u => u.side === us[0].side) &&
      stack.filter(u => u.small).length <= 3 * mult &&
      stack.reduce((sum, u) => sum + (u.small ? 0 : u.steps), 0) <= 6 * mult
  }

  function runSupplyPhase(s: any) {
    // lobster-trace: hh.release.game
    const plaZ = zoc(s, 'PLA')
    const kmtZ = zoc(s, 'KMT')
    const plaOcc = new Set(list(s).filter(u => u.hex && u.side === 'PLA').map(u => u.hex))
    const kmtOcc = new Set(list(s).filter(u => u.hex && u.side === 'KMT').map(u => u.hex))
    const plaBlocked = new Set<string>([...kmtZ, ...kmtOcc])
    const kmtBlocked = new Set<string>([...plaZ, ...plaOcc])

    const plaSources = Object.keys(map).filter(id => map[id].source)
    const plaHqs: Record<string, any> = {}
    for (const u of list(s)) if (u.hex && u.side === 'PLA' && u.type === 'hq') plaHqs[u.formation] = u
    const plaHqSup: Record<string, boolean> = {}
    for (const [f, hq] of Object.entries(plaHqs)) plaHqSup[f] = plaSources.some(src => hasSupplyLine(hq.hex, src, plaBlocked, 80))

    for (const u of list(s)) {
      if (!u.hex || u.side !== 'PLA') continue
      if (u.type === 'militia') { u.isolated = false; continue }
      if (u.type === 'hq') { u.isolated = !plaHqSup[u.formation]; continue }
      const hq = plaHqs[u.formation]
      if (!hq) u.isolated = !plaSources.some(src => hasSupplyLine(u.hex, src, plaBlocked, 80))
      else u.isolated = !(plaHqSup[u.formation] && hasSupplyLine(u.hex, hq.hex, plaBlocked, hq.range ?? 3))
    }

    const kmtHqs: Record<string, any> = {}
    const suppliedHqs: any[] = []
    for (const u of list(s)) if (u.hex && u.side === 'KMT' && u.type === 'hq') kmtHqs[u.formation] = u
    for (const [f, hq] of Object.entries(kmtHqs)) {
      const cur = s.supply[f] ?? 0
      if (cur > 0) {
        s.supply[f] = cur - 1
        hq.isolated = false
        suppliedHqs.push(hq)
      } else {
        hq.isolated = true
      }
    }
    const tempSup = new Set<string>(s.tempSupplied ?? [])
    for (const u of list(s)) {
      if (!u.hex || u.side !== 'KMT' || u.type === 'hq') continue
      if (tempSup.has(u.hex)) { u.isolated = false; continue }
      if (u.formation === '徐州剿总') {
        u.isolated = !suppliedHqs.some(hq => hasSupplyLine(u.hex, hq.hex, kmtBlocked, hq.range ?? 3))
      } else {
        const hq = kmtHqs[u.formation]
        u.isolated = !hq || hq.isolated || !hasSupplyLine(u.hex, hq.hex, kmtBlocked, hq.range ?? 3)
      }
    }
    // Track surrounded status for 2nd/7th/12th Army Groups (including active railway supply sources per 1.22)
    const kmtSources = [...events.kmtRailwaySources(s)]
    for (const f of ['第二兵团', '第七兵团', '十二兵团']) {
      const hq = kmtHqs[f]
      const linked = hq && kmtSources.some(src => hasSupplyLine(hq.hex, src, kmtBlocked, 9))
      if (hq && !linked) { if (s.surroundedSince[f] === undefined) s.surroundedSince[f] = s.turn }
      else delete s.surroundedSince[f]
    }
    add(s, '完成双方后勤与孤立检查')
  }

  function checkImmediate(s: any) {
    // lobster-trace: hh.release.game
    if (s.outcome) return
    if (s.liquidation >= 20) { s.outcome = { winner: 'PLA', reason: 'liquidation_20', clause: '淮1.44', breakdown: breakdown(s) }; return }
    if (s.control['2424'] === 'PLA') { s.outcome = { winner: 'PLA', reason: 'bengbu_captured', clause: '淮通用胜利1.24', breakdown: breakdown(s) }; return }
    const pla = list(s).filter(u => u.hex && u.side === 'PLA')
    const kmt = list(s).filter(u => u.hex && u.side === 'KMT')
    if (!pla.length && kmt.length) s.outcome = { winner: 'KMT', reason: 'empty_board', clause: '淮通用胜利1.24', breakdown: breakdown(s) }
    else if (!kmt.length && pla.length) s.outcome = { winner: 'PLA', reason: 'empty_board', clause: '淮通用胜利1.24', breakdown: breakdown(s) }
    else if (pla.length && pla.every(u => u.isolated)) s.outcome = { winner: 'KMT', reason: 'all_isolated', clause: '淮通用胜利1.24', breakdown: breakdown(s) }
    else if (kmt.length && kmt.every(u => u.isolated)) s.outcome = { winner: 'PLA', reason: 'all_isolated', clause: '淮通用胜利1.24', breakdown: breakdown(s) }
  }

  function breakdown(s: any) {
    // lobster-trace: hh.release.game
    let xuzhou = 0, validTowns = 0
    const peripheral = new Set(data.peripheralTowns)
    for (const [h, owner] of Object.entries(s.control)) {
      if (owner !== 'PLA') continue
      if (h === '2310') xuzhou = 2
      else if (!peripheral.has(h)) validTowns++
    }
    return {
      vpPLA: s.vp.PLA,
      vpKMT: s.vp.KMT,
      townBonus: xuzhou + Math.floor(validTowns / 4),
      validTowns,
      xuzhou,
      liquidation: s.liquidation,
      ledgerCount: s.ledger.length,
      ledger: structuredClone(s.ledger),
    }
  }

  function finishCampaign(s: any) {
    // lobster-trace: hh.session.order
    // lobster-trace: hh.release.game
    // lobster-trace: hh.scenarios.scen12
    // lobster-trace: hh.scenarios.scen4
    // lobster-trace: hh.scenarios.scen56
    checkImmediate(s)
    if (s.outcome) return
    events.applyTreeBark(s)
    const bd = breakdown(s)
    if (bd.townBonus && !s.ledger.some((e: any) => e.id === 'final_towns')) {
      s.vp.PLA += bd.townBonus
      s.ledger.push({ id: 'final_towns', turn: s.turn, side: 'PLA', delta: bd.townBonus, clause: '淮通用胜利1.21' })
    }
    if (s.options.airdroppedOrder) {
      if (s.liquidation > 0) {
        s.vp.PLA += s.liquidation
        s.ledger.push({ id: 'airdrop_liq', turn: s.turn, side: 'PLA', delta: s.liquidation, clause: '淮4.42' })
      }
    } else if (s.liquidation > 0) {
      let rerolls = 0
      for (let i = 0; i < s.liquidation; i++) if (roll(s) === 1) rerolls++
      for (let i = 0; i < rerolls; i++) {
        if (roll(s) === 1) {
          s.outcome = { winner: 'PLA', reason: 'liquidation_reroll', clause: '淮1.44', breakdown: breakdown(s) }
          add(s, '终局清算重掷出现 1，解放军直接获胜')
          return
        }
      }
    }
    const diff = s.vp.PLA - s.vp.KMT
    const res = evaluateScenarioVictory(spec, diff)
    s.outcome = { winner: res.winner, major: res.major, label: res.label, reason: 'vp', diff, clause: spec.id === 'scen_3' ? '淮4.6' : '淮' + spec.id.slice(-1) + '.6', breakdown: breakdown(s) }
    add(s, '剧本终局：解放军 ' + s.vp.PLA + ' : 蒋军 ' + s.vp.KMT + ' → ' + res.label)
  }

  function nextPhase(s: any) {
    // lobster-trace: hh.session.order
    // lobster-trace: hh.release.game
    // lobster-trace: hh.events.campaign
    // lobster-trace: hh.scenarios.scen4
    // lobster-trace: hh.fullrules.phases
    const ct = s.date?.campaignTurn ?? s.turn
    if (s.phase === 0) {
      const baseDice = s.date?.airDice ?? (s.date?.month === '12月' ? 1 : 2)
      const dropMax = !!(s.events.xuzhouCapturedTurn && s.turn > s.events.xuzhouCapturedTurn)
      const rolls = Array.from({ length: baseDice + (dropMax ? 1 : 0) }, () => roll(s))
      const kept = dropMax ? [...rolls].sort((a, b) => a - b).slice(0, baseDice) : rolls
      s.air = Math.min(12, kept.reduce((n, v) => n + v, 0))
      add(s, s.date.month + '空军点重置 · ' + rolls.join(' + ') + (dropMax ? '（占领徐州去最大）' : '') + ' = ' + s.air)
      if (s.date.days === '11-12日' && !s.events.duYumingReplaced && s.units[data.ids.liuZhi]?.hex) {
        const lz = s.units[data.ids.liuZhi], dy = s.units[data.ids.duYuming]
        dy.hex = lz.hex; lz.hex = null
        s.events.duYumingReplaced = true; s.events.mainForcePhobia = false
        add(s, '事件 · 杜聿明于 ' + dy.hex + ' 替换刘峙，主力恐惧症失效')
      }
      events.onPrep(s)
    }
    if (s.phase === 1) {
      runSupplyPhase(s)
      checkImmediate(s)
      if (s.outcome) return
    }
    if (s.phase === 2) {
      s.reserveUsed=[]
      if (spec.roll296Threshold && ct >= (spec.roll296FromCampaignTurn ?? 1) && s.queue.reinforcement296.length) {
        const r = roll(s)
        const id = s.queue.reinforcement296[0]
        const occ = at(s, '2424')
        if (r >= spec.roll296Threshold && !occ.some(u => u.side === 'PLA') && capacity(s, '2424', [s.units[id]])) {
          s.units[id].hex = '2424'
          s.queue.reinforcement296 = []
          add(s, '增援 · 52军296师骰 ' + r + '，于 2424 入场')
        } else {
          add(s, '增援 · 52军296师骰 ' + r + '，未入场')
        }
      }
    }
    if (s.phase === 7) {
      for (const u of list(s)) if (!u.isolated) u.spent = false
      for (const h of Object.keys(s.forts)) if (!at(s, h).some(u => u.side === 'KMT')) delete s.forts[h]
      for (const f of ['第二兵团', '第七兵团', '十二兵团']) {
        const since = s.surroundedSince[f]
        if (since !== undefined && since < s.turn) {
          const r = roll(s)
          const besieged = new Set(list(s).filter(u => u.side === 'KMT' && u.formation === f && u.hex).map(u => u.hex))
          const allies = list(s).filter(u => u.side === 'KMT' && u.hex && u.formation !== f && (u.formation !== '徐州剿总' || ['72', '107'].includes(String(u.parentCode))) && adjacent(u.hex).some(n => besieged.has(n))).length
          if (r + allies <= 4) { s.liquidation++; add(s, '南京电令 · ' + f + ' 骰 ' + r + '+' + allies + '，清算 +1（' + s.liquidation + '）') }
          else add(s, '南京电令 · ' + f + ' 骰 ' + r + '+' + allies + '，未清算')
        }
      }
      if (s.options.airdroppedOrder) {
        const adj = new Set(adjacent('2910'))
        if (list(s).some(u => u.side === 'KMT' && ['第二兵团', '十三兵团'].includes(u.formation) && u.hex && adj.has(u.hex))) {
          s.vp.KMT += 2
          s.ledger.push({ id: 'airdrop_bonus:T' + s.turn, turn: s.turn, side: 'KMT', delta: 2, clause: '淮4.42' })
          add(s, '空投手谕 · 蒋军邻接碾庄集 +2 VP')
        }
      }
      events.onEndTurn(s)
      full.tickTankTrack(s)
      s.tempSupplied = []; s.transportUsed = false; s.skipActions = false; s.breakoutHexes = []
      checkImmediate(s)
      if (s.outcome) return
      if (s.turn >= (s.maxTurns ?? spec.turns)) { finishCampaign(s); return }
      s.turn++
      s.date = structuredClone(calendar[s.turn - 1])
    }
    if (s.phase === 2 && s.skipActions) s.phase = 7
    else if (s.options?.fullRules && s.phase === 6) s.phase = 8
    else if (s.phase === 8) s.phase = 9
    else if (s.phase === 9) s.phase = 7
    else s.phase = (s.phase + 1) % 8
    if (s.phase === 2 && spec.bonusReplacementsTurn && s.turn === spec.bonusReplacementsTurn) {
      s.replacements = Math.min(19, s.replacements + 2)
      add(s, '增援 · 11月25-26日解放军补员点数 +2')
    }
    s.rail = 2; s.combat = false; s.formations = []; s.moving = null
    for (const u of list(s)) { u.done = false; u.mp = stat(u, 'move'); u.walked = 0 }
    if ([3, 4, 5, 6, 8, 9].includes(s.phase)) events.onActionStart(s, s.phase)
    add(s, '进入' + phases[s.phase] + '阶段')
  }

  // Share the M2 action state machine while keeping scenario scoring and D4 roads.
  const full=createFullRules({pack,spec,get setup(){return setup},occupy:(s:any,u:any)=>tactics.occupy(s,u),data,map,list,at,dist,zoc,hasSupplyLine,capacity,roll,damage:applyStepLoss,check,add,cell:(f:string,c:string,r:number)=>tactics.cell(f,c,r),column:(a:number,d:number,sh=0,ft=0)=>tactics.column(a,d,sh,ft)})
  const field=createField({data,list,at,side,adjacent,zoc,capacity,hasSupplyLine,check,add,roll,damage:applyStepLoss,addFatigue:full.addFatigue})
  const setup=createOpening({data,start,list,at,capacity,dist,zoc,roll,damage:applyStepLoss,check,add})
  const events=createEvents({data,map,list,at,adjacent,dist,zoc,hasSupplyLine,capacity,roll,damage:applyStepLoss,check,add,spec,breakdown})
  const tactics = createGame({map, units:data.units, ...data.tables},script,{
    onEnter:(s:any,u:any,h:string)=>{setup.checkAssembly(s,u,h);events.onUnitEnter(s,u,h)},
    onOccupy:events.onOccupy,
    onBattleRoll:events.onBattleRoll,
    siegeBonus:events.siegeBonus,
    breakout:(s:any,attackers:any[])=>attackers.some(u=>(s.breakoutHexes??[]).includes(u.hex)),
    addFatigue:full.addFatigue,
    restFull:full.restFull,
    coordination:full.checkCoordination,
    tacticalOptions:full.applyTacticalOptions,
    add,participants,damage:applyStepLoss, roadBlocked:corridorBlocked,stackCheck:true,delay:field.delay,evade:field.evade
  })
  const {eligible, supporters, odds, routes} = tactics

  function applyStepLoss(s: any, u: any) {
    // lobster-trace: hh.release.game
    u.steps--
    add(s,u.name+(u.steps?' 损 1，余 '+u.steps:' 被移除'))
    if (u.side === 'KMT') {
      s.formationLosses[u.formation] = (s.formationLosses[u.formation] ?? 0) + 1
      const entry = data.tables.scoringTable.corps.find((c: any) => c.name === u.formation)
      if (entry) {
        const hk = 'heavy:' + u.formation
        if (s.formationLosses[u.formation] >= entry.heavyDamageReq && !s.ledger.some((e: any) => e.id === hk)) {
          s.vp.PLA += entry.heavyDamageVP; s.ledger.push({ id: hk, turn: s.turn, side: 'PLA', delta: entry.heavyDamageVP, clause: '淮1.22' })
        }
        const ak = 'annih:' + u.formation
        if (s.formationLosses[u.formation] >= entry.annihilationReq && !s.ledger.some((e: any) => e.id === ak)) {
          s.vp.PLA += entry.annihilationVP; s.ledger.push({ id: ak, turn: s.turn, side: 'PLA', delta: entry.annihilationVP, clause: '淮1.22' })
          s.kmtReorgReady = [...(s.kmtReorgReady ?? []), { availableTurn: s.turn + 1, from: u.formation }]
          add(s, '解锁整编师 · ' + u.formation + ' 被全歼，下回合增援阶段可部署')
        }
      }
    }
    if (u.steps <= 0) {
      u.hex = null
      events.captureAssetsCheck(s, u)
      full.recordTankKill(s, u)
      if (u.side==='KMT' && (u.small||u.type==='hq'||u.setup.formation==='徐州剿总'||u.setup.formation==='整编')){
        s.vp.PLA++
        s.ledger.push({id:'elim:'+u.id,turn:s.turn,side:'PLA',delta:1,clause:'淮1.22'})
      }
      if (u.side === 'PLA' && u.type !== 'militia') {
        const pts = u.type === 'hq' || !u.small ? 2 : 1
        s.vp.KMT += pts; s.ledger.push({ id: 'elim:' + u.id, turn: s.turn, side: 'KMT', delta: pts, clause: '淮1.23' })
      }
      if (u.type === 'hq') {
        s.broken.push(u.formation)
        for (const v of list(s)) if (v.formation === u.formation) v.status = 2
      }
    }
    if (!s.opening) events.checkXubengDefeat(s)
  }

  function settleBattle(s: any) {
    // lobster-trace: hh.release.game
    const b = s.battle
    const alive = (ids: string[]) => ids.map(k => s.units[k]).filter(u => u && u.hex)
    while (b.queue.length) {
      const job = b.queue[0], us = alive(job.ids)
      if (!us.length) { b.queue.shift(); continue }
      if (job.remaining > 0) {
        const rank = (u: any) => u.steps * 100 + (b.power[u.id] ?? 0)
        const max = Math.max(...us.map(rank))
        const choices = us.filter(u => rank(u) === max)
        if (choices.length > 1) { s.pending = { kind: 'loss', side: us[0].side, options: choices.map(u => u.id) }; return }
        applyStepLoss(s, choices[0]); job.remaining--; continue
      }
      for (const u of us) {
        if (job.effect.disorganize) u.status = 2
        else if (job.effect.fatigue) { if (u.status === 2) applyStepLoss(s, u); else u.status++ }
      }
      b.queue.shift()
    }
    s.battle = null
    checkImmediate(s)
  }

  function apply(state:any,cmd:any){
    // lobster-trace: hh.review.record
    // Keep the journal outside the engine's deep clones and single-step undo snapshot.
    const {review,...position}=state
    const extra:any={}
    const next=resolveCommand(position,cmd,extra)
    return recordReview(state,next,cmd,extra)
  }

  function resolveCommand(state: any, cmd: any, extra:any) {
    // lobster-trace: hh.session.order
    // lobster-trace: hh.release.game
    check(!state.outcome, 'FINISHED · 对局已结束')
    check(cmd.version === state.rev, 'STALE · 局面已更新')
    if(state.opening){
      if(cmd.type==='toggleOption' && state.opening.stage==='KMT' && ['fullRules','coordination','maintainTraffic','xuzhouTransfer','tankReplenish','marchingChaos','reinforceCombat','tacticalOptions'].includes(cmd.key)){
        const s=structuredClone(state);s.rev++;s.options[cmd.key]=!s.options[cmd.key]
        add(s,'规则选项 · '+cmd.key+(s.options[cmd.key]?' 开启':' 关闭'))
        return s
      }
      return setup.apply(state,cmd)
    }
    if (state.pending) check(cmd.type === 'choose' || (state.pending.kind === 'defend' && ['defend', 'cancel'].includes(cmd.type)), 'PENDING · 请先完成裁决')
    const legacyLoss = cmd.type==='choose' && state.pending?.kind==='loss' && !state.battle?.origins
    if(!legacyLoss && ['move','rail','attack','cancel','defend','choose','combat','rest','undo'].includes(cmd.type)){
      const result=tactics.apply(state,cmd)
      if(!result.pending || result.pending.kind==='advance') checkImmediate(result)
      if(result.outcome){result.pending=null;result.battle=null;result.undo=null}
      return result
    }
    const s = structuredClone(state)
    s.rev++; s.undo = null
    switch (cmd.type) {
      case 'order':
        check(s.turn===1 && s.phase===0 && s.options.assembly===undefined,'空投手谕只能在首回合准备阶段选择')
        s.options.airdroppedOrder=!s.options.airdroppedOrder
        add(s,'空投手谕 · '+(s.options.airdroppedOrder?'开启':'关闭'))
        break
      case 'toggleOption':
        check(s.turn===1 && ['partyAssets','campaignStalemate','strategicStalemate','assembly','fullRules','coordination','maintainTraffic','xuzhouTransfer','tankReplenish','marchingChaos','reinforceCombat','tacticalOptions'].includes(cmd.key),'开局选项已锁定')
        s.options[cmd.key]=!s.options[cmd.key]
        if(cmd.key==='partyAssets' && pack.partyAssetsId){
          const pa=s.units[pack.partyAssetsId]
          if(s.options.partyAssets){pa.hex='4206';pa.steps=1;add(s,'党产物资随第 44 军于 4206 初设')}
          else{pa.hex=null;add(s,'已移除党产物资')}
        }
        break
      case 'promote': full.promoteMilitia(s, cmd.militiaId, cmd.targetId); break
      case 'transferSupply': full.transferXuzhouSupply(s, cmd.formation, cmd.amount ?? 1); break
      case 'restoreTank': full.restorePlaTank(s, cmd.hex); break
      case 'reserveRest': full.reserveRest(s,cmd.id); break
      case 'reinforceCombat': extra.reserve=full.reinforceCombat(s, cmd); break
      case 'transport': events.transportDetach(s, cmd.hex); break
      case 'reorg': events.deployReorg(s, cmd); break
      case 'exitBoard': events.exitBoard(s, cmd.id); break
      case 'truce':
        check(spec.stalemate==='truce4' && s.options.strategicStalemate && s.phase===0 && ['PLA','KMT'].includes(cmd.side),'战略僵持未启用')
        s.truceVotes[cmd.side]=!s.truceVotes[cmd.side]
        add(s,army[cmd.side]+(s.truceVotes[cmd.side]?'宣告休战':'取消休战'))
        break
      case 'wave':
      case 'reinforce': {
        const w=full.reserveFor(s,cmd.id,cmd.type==='wave'?cmd.hex:'2424')
        check(w.key===(cmd.type==='wave'?cmd.key:'bengbu'),'非本波次待援单位')
        const target=cmd.type==='wave'?(cmd.hex??w.hexes[0]):'2424'
        const u=s.units[cmd.id]
        check(capacity(s,target,[u]),'目标增援格不可放置')
        full.finishReserve(s,w,u,target)
        break
      }
      case 'earlyFlank': {
        check(s.phase===2 && s.date?.campaignTurn===2 && !s.earlyFlankUsed,'仅限 11 月 7-8 日提前急进一个纵队')
        const valid=(pack.earlyFlankEligible??[]).filter((id:string)=>s.units[id].formation===cmd.formation && !s.units[id].hex)
        check(valid.length>0,'所选纵队无效或已入场')
        const target=cmd.hex && ['0018','0019','0020','0021','0022','0023','0024'].includes(cmd.hex)?cmd.hex:'0020'
        for(const id of valid){const u=s.units[id];u.hex=target;u.status=1}
        s.earlyFlankUsed=true
        add(s,'中野提前急进 · '+cmd.formation+' 带疲惫于 '+target+' 入场')
        break
      }
      case 'next': nextPhase(s); break
      case 'flip':case 'build':case 'demolish':case 'politics':case 'sweep':case 'rebuild':
        field.execute(s,cmd)
        if(s.phase!==2)checkImmediate(s)
        if(s.cursor===state.cursor&&!s.outcome)s.undo={...structuredClone(state),undo:null}
        break
      // Finish an earlier v2 save already waiting for casualty allocation.
      case 'choose': {
        const p = s.pending
        check(p?.options?.includes(cmd.value), '无效选择')
        s.pending = null
        if (p.kind === 'loss') { applyStepLoss(s, s.units[cmd.value]); s.battle.queue[0].remaining-- }
        settleBattle(s)
        break
      }
      case 'repair': {
        check(s.phase === 2 && s.replacements >= 2, '补员仅限增援阶段且需 2 点')
        const u = s.units[cmd.id]
        check(u?.hex && u.side === 'PLA' && u.type === 'infantry' && u.steps < u.maxSteps, '不可补员')
        u.steps++; s.replacements -= 2; add(s, u.name + ' 补员 +1'); break
      }
      case 'airdrop': {
        check(s.phase === 1, '空投仅限后勤阶段')
        const hq = list(s).find(u => u.hex && u.side === 'KMT' && u.formation === cmd.formation && u.type === 'hq')
        check(hq, '未找到在场指挥部')
        const cost = zoc(s, 'PLA').has(hq.hex) ? 2 : 1
        check(s.air >= cost, '空军点不足')
        s.air -= cost
        const r = roll(s)
        if (r === 6) s.supply[cmd.formation] = Math.min(s.supplyMax[cmd.formation], (s.supply[cmd.formation] ?? 0) + 1)
        add(s, '空投补给 ' + cmd.formation + ' · 骰 ' + r + (r === 6 ? ' 成功' : ' 失败'))
        break
      }
      default: throw Error('未知命令')
    }
    return s
  }

  function selectHex(state: any, hexId: string) {
    // lobster-trace: hh.release.offline
    const h = map[hexId]
    check(h, '格号无效: ' + hexId)
    return { hex: h, control: state.control[hexId] ?? 'KMT', fort: state.forts[hexId] ?? 0, units: at(state, hexId) }
  }

  function restore(raw: string) {
    // lobster-trace: hh.release.reject
    // lobster-trace: hh.release.export
    let parsed: any
    try { parsed = JSON.parse(raw) } catch { throw Error('JSON 解析失败：文件截断或格式损坏') }
    const s = parsed?.state ?? parsed
    if (parsed?.schemaVersion !== undefined && parsed.schemaVersion !== 2) throw Error('存档版本不兼容：schemaVersion=' + parsed.schemaVersion)
    if (s?.schema !== 2 || s?.scenarioId !== scenarioId) throw Error('存档版本或剧本不兼容：期望 ' + scenarioId + '，实际 ' + String(s?.scenarioId))
    if (scenarioId === 'scen_3' && s?.rules !== 'HH-0.1-SCEN3') throw Error('存档版本不兼容：非剧本 3 v2 格式')
    if (!Number.isInteger(s.turn) || s.turn < 1 || s.turn > (s.maxTurns ?? spec.turns)) throw Error('回合越界：' + s.turn)
    if (!Number.isInteger(s.phase) || !phases[s.phase]) throw Error('阶段无效：' + s.phase)
    if (!s.units || typeof s.units !== 'object') throw Error('单位数据缺失')
    for (const id of Object.keys(s.units)) {
      if (!Object.hasOwn(data.units, id)) throw Error('不存在的单位 ID：' + id)
      const u = s.units[id], base=data.units[id]
      check(u?.id===id && Number.isInteger(u.steps) && u.steps>=0 && u.steps<=base.maxSteps, '单位状态无效：'+id)
      const keepDynamic=base.setup?.formation==='整编' || (base.setup?.armyGroup==='中野'&&base.setup?.formation==='十一纵') || Object.hasOwn(pack.formationOverrides??{},id)
      for(const key of ['name','type','side','attack','defense','maxSteps','move','quality','range','support','sprite','small','independent','setup','parentCode','perpetual']) u[key]=base[key]
      u.fatigue = u.fatigue ?? 0
      check(Number.isInteger(u.fatigue) && u.fatigue >= 0 && u.fatigue <= 4, '疲劳值无效：' + id)
      if(!keepDynamic)u.formation=base.formation
      if (u.hex !== null && (!Object.hasOwn(map,u.hex)||map[u.hex].water)) throw Error('格号无效：' + id + '@' + u.hex)
    }
    for (const id of Object.keys(data.units)) {
      if (!Object.hasOwn(s.units, id)) throw Error('缺少单位 ID：' + id)
    }
    check(s.date?.days===calendar[s.turn-1].days && s.date?.month===calendar[s.turn-1].month&&
      (s.date.campaignTurn===undefined||s.date.campaignTurn===calendar[s.turn-1].campaignTurn),'存档日期不匹配')
    s.date=structuredClone(calendar[s.turn-1])
    check(Array.isArray(s.log)&&Array.isArray(s.ledger)&&Array.isArray(s.formations)&&Array.isArray(s.broken),'存档记录不完整')
    field.migrate(s)
    s.kmtReorgReady=Array.isArray(s.kmtReorgReady)?s.kmtReorgReady:[]
    s.tankTrack=Array.isArray(s.tankTrack)?s.tankTrack:[]
    s.reserveUsed??=[]
    check(Array.isArray(s.reserveUsed)&&new Set(s.reserveUsed).size===s.reserveUsed.length&&s.reserveUsed.every((id:string)=>s.phase===2&&Object.hasOwn(s.units,id)),'增援行动记录无效')
    s.wavesDone=Array.isArray(s.wavesDone)?s.wavesDone:[]
    s.tempSupplied=Array.isArray(s.tempSupplied)?s.tempSupplied:[]
    s.breakoutHexes=Array.isArray(s.breakoutHexes)?s.breakoutHexes:[]
    s.truceVotes=s.truceVotes??{PLA:false,KMT:false}
    check([s.rev,s.seed,s.cursor,s.air,s.replacements,s.liquidation,s.vp?.KMT].every(n=>Number.isSafeInteger(n)&&n>=0) && Number.isSafeInteger(s.vp?.PLA),'存档计数无效')
    check(s.queue && Array.isArray(s.queue.bengbu) && Array.isArray(s.queue.reinforcement296),'缺少增援队列')
    const queue=[...s.queue.bengbu,...s.queue.reinforcement296]
    check(new Set(queue).size===queue.length && queue.every(k=>Object.hasOwn(s.units,k)&&!s.units[k].hex),'无效增援队列')
    check(s.forts && s.control && s.supply && s.supplyMax && s.events && s.options,'存档缺少战役数据')
    check(typeof s.options.airdroppedOrder==='boolean','空投手谕选项无效')
    if(s.opening)setup.validate(s)
    else if(spec.hasOpening && s.options.assembly!==undefined)check(s.cursor>=5,'缺少开局记录')
    if(s.options.assembly!==undefined)check(typeof s.options.assembly==='boolean','组建完毕选项无效')
    if(s.assemblyRemoved)check(s.options.assembly&&Array.isArray(s.assemblyRemoved)&&!s.queue.bengbu.length,'蚌埠移除记录冲突')
    const p=s.pending
    if(p){
      check(['loss','advance','retreat','reroll','defend','evade'].includes(p.kind)&&side(s)&&['PLA','KMT'].includes(p.side),'待决类型无效')
      if(p.kind==='defend') odds(s,p.ids,p.to,p.off)
      else {
        check(Array.isArray(p.options)&&p.options.length>0,'待决选项缺失')
        if(p.kind==='evade'){
          const m=s.units[p.id]
          check(m?.hex&&m.type==='militia'&&m.mode==='M'&&p.side==='PLA'&&side(s)==='KMT'&&
            JSON.stringify(p.options)===JSON.stringify(field.escapeSites(s,m)),'提前转移存档损坏')
        }else if(p.kind==='reroll')check(s.units[p.id]?.hex&&map[p.to]&&p.options.every((k:string)=>['retry','stop'].includes(k)),'渡河存档损坏')
        else {
          check(s.battle && map[s.battle.to] && Array.isArray(s.battle.queue),'无效战斗存档')
          check(p.options.every((k:string)=>p.kind==='retreat'?map[k]?.water===false:k==='skip'&&p.kind==='advance'||Object.hasOwn(s.units,k)),'未知待决选项')
        }
      }
    }
    validateReview(s,map)
    if(s.undo){
      check(!p&&!s.undo.undo&&s.cursor===s.undo.cursor&&s.phase===s.undo.phase&&s.turn===s.undo.turn,'撤销状态无效')
      s.undo=restore(JSON.stringify(s.undo))
    }
    return s
  }

  return { scenarioId, spec, pack, opening:setup.opening,setup,field,events,full, cell:tactics.cell, start, apply, restore, routes, odds, eligible, supporters, selectHex, phases, army, side, enemy, stat, list, at, dist, zoc, capacity, breakdown }
}

export function exportSave(state: any) {
  // lobster-trace: hh.release.export
  const sid = state?.scenarioId ?? 'scen_3'
  return JSON.stringify({
    schemaVersion: 2,
    rulesVersion: state?.rules ?? (sid === 'scen_3' ? 'HH-0.1-SCEN3' : 'HH-0.1-' + sid.toUpperCase()),
    dataVersion: '1.0.0',
    scenarioId: sid,
    state,
  })
}

export function importSave(raw: string, game: any, expectedScenarioId?: string) {
  // lobster-trace: hh.release.export
  // lobster-trace: hh.release.reject
  // lobster-trace: hh.scenarios.switcher
  let env: any
  try { env = JSON.parse(raw) } catch { throw Error('JSON 解析失败：文件截断或格式损坏') }
  const target = expectedScenarioId ?? game?.scenarioId ?? 'scen_3'
  if (!env || typeof env !== 'object' || env.schemaVersion !== 2 || env.scenarioId !== target) {
    throw Error('存档版本或剧本不兼容：schemaVersion=' + String(env?.schemaVersion) + ' scenarioId=' + String(env?.scenarioId))
  }
  return game.restore(raw)
}

export function safeImportSave(raw: string, currentState: any, store: any, game: any) {
  // lobster-trace: hh.release.reject
  try {
    const loaded = importSave(raw, game)
    if (store && typeof store.save === 'function' && store.save(loaded)===false) throw Error('写入失败，未覆盖存档')
    return { ok: true, state: loaded, error: '' }
  } catch (err: any) {
    return { ok: false, state: currentState, error: String(err?.message ?? err) }
  }
}

export function createCampaignStorage(db: any, game: any, scenarioId = game?.scenarioId ?? 'scen_3') {
  // lobster-trace: hh.release.export
  // lobster-trace: hh.release.reject
  // lobster-trace: hh.preflight.matrix
  // lobster-trace: hh.release.viewer
  // lobster-trace: hh.scenarios.switcher
  const slot = scenarioId === 'scen_3' ? 'huaihai.scen3.v2' : 'huaihai.' + scenarioId + '.v2'
  return {
    slot,
    save(state: any) {
      try {
        const raw = exportSave(state)
        game.restore(raw)
        db.setItem(slot, raw)
        return true
      } catch {
        return false
      }
    },
    load() {
      const raw = db.getItem(slot)
      return raw === null ? null : importSave(raw, game, scenarioId)
    },
  }
}
