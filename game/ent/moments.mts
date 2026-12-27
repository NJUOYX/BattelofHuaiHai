// E19: Read-only battlefield facts, supply/encirclement & battle moment detection, branch tracking, and failure isolation.
// Zero write access to GameState, RNG, AI sessions, or core saves.

const ENT_SETTINGS_KEY = 'huaihai.ent.settings.v1'
const ENT_SESSIONS_KEY = 'huaihai.ent.sessions.v1'
let entMatchSeq = 0

export function entSafeCall(label: string, fn: any, fallback: any = null, onWarn?: (msg: string) => void) {
  // lobster-trace: hh.moments.failure
  try {
    return fn()
  } catch (err: any) {
    const msg = '娱乐模块暂不可用（' + label + '）：' + String(err?.message ?? err)
    if (typeof onWarn === 'function') {
      try { onWarn(msg) } catch { /* ignore warning sink errors */ }
    }
    return fallback
  }
}

export function entDefaultSettings() {
  // lobster-trace: hh.moments.rules
  return {
    version: 1,
    enabled: true,
    cues: true,
    medals: true,
    career: true,
    honours: true,
    archive: true,
    contrast: true,
    film: true,
    ambience: true,
    hall: true,
    collection: true,
    showHallOnLaunch: false,
    reducedMotion: false,
    dateBriefings: true,
  }
}

export function entLoadSettings(store: any) {
  // lobster-trace: hh.moments.rules
  // lobster-trace: hh.moments.failure
  const base = entDefaultSettings()
  return entSafeCall('settings.load', () => {
    const raw = store?.getItem?.(ENT_SETTINGS_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) return base
    const merged: any = { ...base }
    for (const k of Object.keys(base)) {
      if (k !== 'version' && typeof parsed[k] === 'boolean') merged[k] = parsed[k]
    }
    return merged
  }, base)
}

export function entSaveSettings(store: any, patch: any) {
  // lobster-trace: hh.moments.rules
  // lobster-trace: hh.moments.failure
  const current = entLoadSettings(store)
  const next: any = { ...current, version: 1 }
  if (patch && typeof patch === 'object') {
    for (const k of Object.keys(next)) {
      if (k !== 'version' && typeof patch[k] === 'boolean') next[k] = patch[k]
    }
  }
  const ok = entSafeCall('settings.save', () => {
    if (!store?.setItem) return false
    store.setItem(ENT_SETTINGS_KEY, JSON.stringify(next))
    return true
  }, false)
  return { ok, settings: next }
}

export function entNextMatchId() {
  // lobster-trace: hh.moments.branch
  entMatchSeq += 1
  return 'm-' + Date.now().toString(36) + '-' + entMatchSeq.toString(36)
}

export function entFreezeSnapshot(val: any) {
  // lobster-trace: hh.moments.rules
  if (!val || typeof val !== 'object') return val
  const clone = structuredClone(val)
  return Object.freeze(clone)
}

export function entCreateBus(opts: any = {}) {
  // lobster-trace: hh.moments.rules
  // lobster-trace: hh.moments.ai
  // lobster-trace: hh.moments.failure
  const listeners = new Set<any>()
  const warned = new Set<string>()
  const warnings: string[] = []
  let enabled = opts.enabled !== false
  let cuesEnabled = opts.cues !== false
  let observerCalls = 0
  const warnOnce = (msg: string) => {
    if (warned.has(msg)) return
    warned.add(msg)
    warnings.push(msg)
    if (typeof opts.onWarn === 'function') {
      try { opts.onWarn(msg) } catch { /* ignore */ }
    }
  }
  return {
    subscribe(fn: any) {
      if (typeof fn === 'function') listeners.add(fn)
      return () => listeners.delete(fn)
    },
    setEnabled(flag: boolean) { enabled = !!flag },
    isEnabled() { return enabled },
    setCuesEnabled(flag: boolean) { cuesEnabled = !!flag },
    isCuesEnabled() { return cuesEnabled },
    getStats() { return { observerCalls, warningCount: warnings.length, warnings: warnings.slice() } },
    _listeners: listeners,
    _warnOnce: warnOnce,
    _inc() { observerCalls += 1 },
  }
}

export function entObserveCommit(bus: any, before: any, after: any, cmd: any, meta: any = {}) {
  // lobster-trace: hh.moments.rules
  // lobster-trace: hh.moments.ai
  // lobster-trace: hh.moments.failure
  if (!bus || !bus.isEnabled()) return { observed: false, reason: 'disabled' }
  const source = meta.source ?? 'live'
  if (source !== 'live' && source !== 'load' && source !== 'replay' && source !== 'import') {
    return { observed: false, reason: 'invalid_source' }
  }
  // Never leak RNG seed/cursor/undo into subscribers' mutable handles.
  const safeBefore = before ? entFreezeSnapshot({
    scenarioId: before.scenarioId, turn: before.turn, maxTurns: before.maxTurns, phase: before.phase,
    rev: before.rev, date: before.date, vp: before.vp, liquidation: before.liquidation,
    control: before.control, forts: before.forts, supply: before.supply, pending: before.pending,
    battle: before.battle, last: before.last, opening: before.opening, outcome: before.outcome,
    units: before.units, ledger: before.ledger, options: before.options,
  }) : null
  const safeAfter = after ? entFreezeSnapshot({
    scenarioId: after.scenarioId, turn: after.turn, maxTurns: after.maxTurns, phase: after.phase,
    rev: after.rev, date: after.date, vp: after.vp, liquidation: after.liquidation,
    control: after.control, forts: after.forts, supply: after.supply, pending: after.pending,
    battle: after.battle, last: after.last, opening: after.opening, outcome: after.outcome,
    units: after.units, ledger: after.ledger, options: after.options,
  }) : null
  const safeCmd = entFreezeSnapshot(cmd ?? {})
  const safeMeta = entFreezeSnapshot({ source, isAi: !!meta.isAi, frameIndex: meta.frameIndex ?? null, activeBattleId: meta.activeBattleId ?? null })
  bus._inc()
  let failed = 0
  for (const fn of bus._listeners) {
    entSafeCall('observer', () => fn(safeBefore, safeAfter, safeCmd, safeMeta), null, (m: string) => {
      failed += 1
      bus._warnOnce(m)
    })
  }
  return { observed: true, source, failed }
}

function entUnitRole(u: any) {
  // lobster-trace: hh.moments.facts
  return u ? { id: u.id, side: u.side, formation: u.formation || '直属', hex: u.hex ?? null, name: u.name || u.id } : null
}

export function entExtractStepFacts(map: any, before: any, after: any, cmd: any, meta: any = {}) {
  // lobster-trace: hh.moments.facts
  if (!before || !after || !cmd || meta.rejected) return null
  const kind = cmd.type === 'choose' ? (before.pending?.kind ?? 'choose') : cmd.type
  if (kind === 'cancel') return null
  if (kind === 'attack' && after.pending?.kind === 'defend') return null
  if (kind === 'defend' && after.pending?.kind === 'evade') return null
  if (cmd.type === 'undo') {
    return {
      frameIndex: meta.frameIndex ?? after.rev,
      rev: after.rev,
      turn: after.turn,
      phase: after.phase,
      kind: 'undo',
      source: meta.source ?? 'live',
      isUndo: true,
      evidenceComplete: true,
      attackers: [], defenders: [], unitLosses: [], controlChanges: [], supplyChanges: [], ledgerEntries: [], paths: [],
      fight: null, battleId: null, outcome: after.outcome ?? null,
    }
  }

  const prevLedgerLen = Array.isArray(before.ledger) ? before.ledger.length : 0
  const newLedger = (Array.isArray(after.ledger) ? after.ledger.slice(prevLedgerLen) : [])
    .filter((e: any) => e && typeof e === 'object')
    .map((e: any) => ({ id: e.id, turn: e.turn, side: e.side, delta: e.delta, clause: e.clause ?? '' }))

  const unitLosses: any[] = []
  const paths: any[] = []
  const supplyChanges: any[] = []
  const withdrawn = kind === 'promote' || kind === 'exitBoard' || (kind === 'seal' && before.opening?.stage === 'KMT')

  for (const id of Object.keys(after.units ?? {})) {
    const u = after.units[id], v = before.units?.[id]
    if (!v) continue
    const isPartyAssetExit = id === 'SHEET2_KMT_R00C07' && Array.isArray(cmd.path) && cmd.path.includes('2424')
    if (!withdrawn && !isPartyAssetExit && v.steps > u.steps && (v.hex || (kind === 'reinforceCombat' && Array.isArray(cmd.ids) && cmd.ids.includes(id)))) {
      unitLosses.push({
        id,
        side: u.side,
        formation: v.formation || '直属',
        hex: v.hex ?? u.hex ?? null,
        lostSteps: v.steps - u.steps,
        eliminated: u.hex === null || u.steps === 0,
        reason: kind === 'seal' ? 'opening_attrition' : 'combat_or_attrition',
      })
    }
    if (v.hex && u.hex && v.hex !== u.hex && !before.opening) {
      const end = cmd.id === id && Array.isArray(cmd.path) ? cmd.path.indexOf(u.hex) : -1
      const route = end < 0 ? [v.hex, u.hex] : [v.hex, ...cmd.path.slice(0, end + 1)]
      paths.push({ id, side: u.side, formation: v.formation || '直属', kind, path: route, edges: Math.max(0, route.length - 1) })
    }
    if (typeof v.isolated === 'boolean' && typeof u.isolated === 'boolean' && v.isolated !== u.isolated && v.hex && u.hex) {
      const cleanForm = (!v.formation || v.independent || /^SHEET\d+_/.test(v.formation)) ? '直属' : v.formation
      supplyChanges.push({
        id,
        name: u.name || v.name || id,
        side: u.side,
        formation: cleanForm,
        hex: u.hex,
        fromIsolated: v.isolated,
        toIsolated: u.isolated,
      })
    }
  }

  const controlChanges: any[] = []
  const allHexes = new Set([...Object.keys(before.control ?? {}), ...Object.keys(after.control ?? {})])
  for (const h of allHexes) {
    const prev = before.control?.[h] ?? 'KMT'
    const next = after.control?.[h] ?? 'KMT'
    if (prev !== next) {
      controlChanges.push({ hex: h, from: prev, to: next, isTown: !!map?.[h]?.town, name: map?.[h]?.name ?? h })
    }
  }

  let fight: any = null
  let attackers: any[] = []
  let defenders: any[] = []
  let battleId: string | null = meta.activeBattleId ?? null
  let evidenceComplete = true

  if (kind === 'defend' && after.last?.to === before.pending?.to && Array.isArray(before.pending?.ids)) {
    const r = after.last
    attackers = before.pending.ids.map((id: string) => entUnitRole(before.units[id])).filter(Boolean)
    defenders = Object.values(before.units).filter((u: any) => u.hex === r.to && u.side !== r.side).map(entUnitRole)
    battleId = 'b-' + after.turn + '-' + after.rev + '-' + r.to
    fight = {
      battleId,
      hex: r.to,
      side: r.side,
      attack: r.attack,
      defense: r.defense,
      raw: r.raw,
      roll: r.roll,
      column: r.column,
      result: r.result,
      settled: !after.pending,
    }
    if (!defenders.length) evidenceComplete = false
  } else if (kind === 'reinforceCombat' && Array.isArray(cmd.ids) && cmd.to) {
    attackers = cmd.ids.map((id: string) => entUnitRole(before.units[id])).filter(Boolean)
    defenders = Object.values(before.units).filter((u: any) => u.hex === cmd.to && u.side !== attackers[0]?.side).map(entUnitRole)
    battleId = 'b-' + after.turn + '-' + after.rev + '-' + cmd.to
    const r = after.last ?? {}
    fight = {
      battleId,
      hex: cmd.to,
      side: attackers[0]?.side ?? 'PLA',
      attack: r.attack ?? 0,
      defense: r.defense ?? 0,
      raw: r.roll ?? 0,
      roll: r.roll ?? 0,
      column: r.column ?? '',
      result: r.result ?? '',
      settled: !after.pending,
    }
    if (!defenders.length) evidenceComplete = false
  } else if (!['loss', 'retreat', 'advance'].includes(kind)) {
    battleId = null
  }

  return {
    frameIndex: meta.frameIndex ?? after.rev,
    rev: after.rev,
    turn: after.turn,
    phase: after.phase,
    date: after.date ? { ...after.date } : null,
    kind,
    source: meta.source ?? 'live',
    opening: !!after.opening,
    wasOpening: !!before.opening,
    isUndo: false,
    battleId,
    fight,
    attackers,
    defenders,
    unitLosses,
    controlChanges,
    supplyChanges,
    ledgerEntries: newLedger,
    paths,
    outcome: after.outcome ? { winner: after.outcome.winner, reason: after.outcome.reason, clause: after.outcome.clause } : null,
    evidenceComplete: meta.evidenceComplete === false ? false : evidenceComplete,
  }
}

function entCanReachExitOrSupply(map: any, state: any, startHexes: string[], side: string, respectBlockade: boolean) {
  // lobster-trace: hh.moments.supply
  const enemy = side === 'PLA' ? 'KMT' : 'PLA'
  const enemyUnits = new Set<string>()
  const enemyZoc = new Set<string>()
  const ownUnits = new Set<string>()
  for (const u of Object.values(state?.units ?? {}) as any[]) {
    if (!u?.hex || !map?.[u.hex]) continue
    if (u.side === enemy) {
      enemyUnits.add(u.hex)
      if (u.type !== 'militia' && u.type !== 'hq' && u.steps > 0) {
        for (const n of Object.values(map[u.hex].n ?? {}) as string[]) enemyZoc.add(n)
      }
    } else if (u.side === side) {
      ownUnits.add(u.hex)
    }
  }
  const supplySet = new Set<string>(side === 'PLA'
    ? Object.values(map ?? {}).filter((h: any) => h.source).map((h: any) => h.id)
    : ['2424', '2016', '4117'])
  const visited = new Set<string>()
  const q: string[] = []
  for (const h of startHexes) {
    if (!map?.[h] || map[h].water) continue
    visited.add(h)
    q.push(h)
  }
  while (q.length) {
    const cur = q.shift()!
    const h = map[cur]
    if (!h) continue
    if (supplySet.has(cur) && (!respectBlockade || !enemyUnits.has(cur))) return true
    if (side === 'PLA' && (h.col === 0 || h.col === 46 || h.row === 1 || h.row === 24) && (!respectBlockade || !enemyUnits.has(cur))) {
      return true
    }
    for (const next of Object.values(h.n ?? {}) as string[]) {
      if (visited.has(next)) continue
      const nh = map[next]
      if (!nh || nh.water) continue
      if (respectBlockade) {
        if (enemyUnits.has(next)) continue
        if (enemyZoc.has(next) && !ownUnits.has(next)) continue
      }
      visited.add(next)
      q.push(next)
    }
  }
  return false
}

export function entDetectSupplyMoments(map: any, before: any, after: any, facts: any, prevEncircled: any = {}) {
  // lobster-trace: hh.moments.supply
  const moments: any[] = []
  const nextEncircled: Record<string, boolean> = {}
  if (!facts || facts.opening || facts.isUndo) return { moments, nextEncircled: { ...prevEncircled } }

  // 1) Explicit unit supply flip events
  for (const sc of facts.supplyChanges ?? []) {
    const cleanForm = (!sc.formation || /^SHEET\d+_/.test(sc.formation)) ? '直属' : sc.formation
    const who = (cleanForm !== '直属' ? cleanForm + ' ' : '') + (sc.name || sc.id)
    if (sc.toIsolated) {
      moments.push({
        id: 'sup-cut-' + facts.frameIndex + '-' + sc.id,
        type: 'supply_cut',
        priority: 1,
        turn: facts.turn,
        startFrame: facts.frameIndex,
        endFrame: facts.frameIndex,
        side: sc.side,
        hex: sc.hex,
        formation: cleanForm,
        unitIds: [sc.id],
        title: '补给中断',
        detail: who + ' 失去补给',
        evidenceRefs: ['supply:' + sc.id],
      })
    } else if (sc.fromIsolated && !sc.toIsolated) {
      moments.push({
        id: 'sup-res-' + facts.frameIndex + '-' + sc.id,
        type: 'supply_restored',
        priority: 1,
        turn: facts.turn,
        startFrame: facts.frameIndex,
        endFrame: facts.frameIndex,
        side: sc.side,
        hex: sc.hex,
        formation: cleanForm,
        unitIds: [sc.id],
        title: '通路恢复',
        detail: who + ' 恢复补给（未推断功劳归属）',
        evidenceRefs: ['supply:' + sc.id],
      })
    }
  }

  // 2) Formation-level encirclement check (requires ALL in-field combat units isolated + HQ present + closed ONLY by enemy blockade)
  const byForm = new Map<string, any[]>()
  for (const u of Object.values(after?.units ?? {}) as any[]) {
    if (!u?.hex || !u.formation || u.independent) continue
    const key = u.side + ':' + u.formation
    if (!byForm.has(key)) byForm.set(key, [])
    byForm.get(key)!.push(u)
  }

  for (const [key, units] of byForm) {
    const combatUnits = units.filter((u: any) => u.type !== 'hq' && u.type !== 'militia' && u.steps > 0)
    const hasHq = units.some((u: any) => u.type === 'hq' && u.steps > 0)
    if (!combatUnits.length || !hasHq) continue
    const side = combatUnits[0].side
    const formation = combatUnits[0].formation
    const allIsolated = combatUnits.every((u: any) => u.isolated === true)
    const hexes = [...new Set(combatUnits.map((u: any) => u.hex))]
    const blockedNow = allIsolated && !entCanReachExitOrSupply(map, after, hexes, side, true)
    const openWithoutEnemy = entCanReachExitOrSupply(map, after, hexes, side, false)
    const encircled = blockedNow && openWithoutEnemy
    nextEncircled[key] = encircled
    const wasEncircled = !!prevEncircled?.[key]

    if (encircled && !wasEncircled) {
      moments.push({
        id: 'enc-' + facts.frameIndex + '-' + key,
        type: 'encirclement',
        priority: 4,
        turn: facts.turn,
        startFrame: facts.frameIndex,
        endFrame: facts.frameIndex,
        side: side === 'PLA' ? 'KMT' : 'PLA',
        targetSide: side,
        hex: hexes[0],
        formation,
        unitIds: combatUnits.map((u: any) => u.id),
        title: '完成合围',
        detail: formation + ' 全部在场战斗单位失联且无通道突围',
        evidenceRefs: ['encircle:' + key],
      })
    } else if (!encircled && wasEncircled) {
      const movedOut = (facts.paths ?? []).some((p: any) => p.side === side && p.formation === formation)
      const reliefAction = (facts.paths ?? []).some((p: any) => p.side === side && p.formation !== formation) || (facts.fight?.side === side)
      const kind = movedOut ? 'breakout' : reliefAction ? 'relief' : 'supply_restored'
      const title = kind === 'breakout' ? '突围成功' : kind === 'relief' ? '外援解围' : '通路恢复'
      moments.push({
        id: kind + '-' + facts.frameIndex + '-' + key,
        type: kind,
        priority: kind === 'supply_restored' ? 1 : 4,
        turn: facts.turn,
        startFrame: facts.frameIndex,
        endFrame: facts.frameIndex,
        side,
        hex: hexes[0],
        formation,
        unitIds: combatUnits.map((u: any) => u.id),
        title,
        detail: formation + ' · ' + (kind === 'supply_restored' ? '封锁解除（无明确移动/外援证据）' : title),
        evidenceRefs: ['encircle_end:' + key],
      })
    }
  }
  return { moments, nextEncircled }
}

const ENT_MOMENT_PRIORITY: Record<string, number> = {
  annihilation: 5,
  encirclement: 4,
  breakout: 4,
  relief: 4,
  heavy_damage: 3,
  town_capture: 2,
  underdog_victory: 1,
  supply_cut: 1,
  supply_restored: 1,
}

export function entDetectBattleMoments(map: any, before: any, after: any, facts: any, activeBattle: any = null) {
  // lobster-trace: hh.moments.battle
  const items: any[] = []
  if (!facts || facts.wasOpening || facts.isUndo) return items

  // 1) Town captures: one record per town ownership change.
  for (const cc of facts.controlChanges ?? []) {
    if (!cc.isTown) continue
    items.push({
      id: 'town-' + facts.frameIndex + '-' + cc.hex,
      type: 'town_capture',
      priority: ENT_MOMENT_PRIORITY.town_capture,
      turn: facts.turn,
      startFrame: facts.frameIndex,
      endFrame: facts.frameIndex,
      side: cc.to,
      hex: cc.hex,
      name: cc.name,
      unitIds: (facts.paths ?? []).map((p: any) => p.id),
      title: '重镇易手 · ' + cc.name,
      detail: cc.from + ' → ' + cc.to,
      evidenceRefs: ['control:' + cc.hex],
    })
  }

  // 2) Heavy damage & annihilation strictly from rule ledger (never invent thresholds; exits never emit annihilation).
  for (const entry of facts.ledgerEntries ?? []) {
    const [prefix, target] = String(entry.id ?? '').split(':')
    if (prefix === 'annih') {
      items.push({
        id: 'annih-' + facts.frameIndex + '-' + target,
        type: 'annihilation',
        priority: ENT_MOMENT_PRIORITY.annihilation,
        turn: facts.turn,
        startFrame: facts.frameIndex,
        endFrame: facts.frameIndex,
        side: entry.side,
        hex: activeBattle?.hex ?? facts.fight?.hex ?? null,
        formation: target,
        unitIds: [],
        title: '歼灭 · ' + target,
        detail: '账本记分 +' + entry.delta + ' VP（' + (entry.clause || '规则账本') + '）',
        evidenceRefs: ['ledger:' + entry.id],
      })
    } else if (prefix === 'heavy') {
      items.push({
        id: 'heavy-' + facts.frameIndex + '-' + target,
        type: 'heavy_damage',
        priority: ENT_MOMENT_PRIORITY.heavy_damage,
        turn: facts.turn,
        startFrame: facts.frameIndex,
        endFrame: facts.frameIndex,
        side: entry.side,
        hex: activeBattle?.hex ?? facts.fight?.hex ?? null,
        formation: target,
        unitIds: [],
        title: '重创 · ' + target,
        detail: '账本记分 +' + entry.delta + ' VP（' + (entry.clause || '规则账本') + '）',
        evidenceRefs: ['ledger:' + entry.id],
      })
    }
  }

  // 3) Underdog victory: only when attack < defense AND defender actual loss > attacker actual loss.
  if (activeBattle && activeBattle.settled && activeBattle.attack < activeBattle.defense) {
    const atkSide = activeBattle.side
    const defSide = atkSide === 'PLA' ? 'KMT' : 'PLA'
    const atkLoss = activeBattle.loss?.[atkSide] ?? 0
    const defLoss = activeBattle.loss?.[defSide] ?? 0
    if (defLoss > atkLoss) {
      items.push({
        id: 'underdog-' + activeBattle.startFrame + '-' + activeBattle.hex,
        type: 'underdog_victory',
        priority: ENT_MOMENT_PRIORITY.underdog_victory,
        turn: facts.turn,
        startFrame: activeBattle.startFrame,
        endFrame: facts.frameIndex,
        side: atkSide,
        hex: activeBattle.hex,
        unitIds: activeBattle.attackers?.map((a: any) => a.id) ?? [],
        title: '以少胜多',
        detail: '攻 ' + activeBattle.attack + ' 对防 ' + activeBattle.defense + ' · 守损 ' + defLoss + ' > 攻损 ' + atkLoss,
        evidenceRefs: ['battle:' + activeBattle.battleId],
      })
    }
  }

  items.sort((a, b) => (b.priority - a.priority) || (a.startFrame - b.startFrame))
  return items
}

export function entMergePrimaryCard(events: any[]) {
  // lobster-trace: hh.moments.battle
  if (!events?.length) return null
  const sorted = [...events].sort((a, b) => (b.priority - a.priority) || (a.startFrame - b.startFrame))
  return { primary: sorted[0], details: sorted.slice(1) }
}

export function entCreateBranchTracker(store: any) {
  // lobster-trace: hh.moments.branch
  // lobster-trace: hh.moments.failure
  const sessions: Record<string, any> = entSafeCall('sessions.load', () => {
    const raw = store?.getItem?.(ENT_SESSIONS_KEY)
    return raw ? JSON.parse(raw) : {}
  }, {}) ?? {}
  let current: any = {
    matchId: entNextMatchId(),
    branchId: 'br-0',
    branchSeq: 0,
    scenarioId: 'scen_3',
    legacy: false,
    hadUndo: false,
    facts: [],
    moments: [],
    shownIds: [],
    pendingQueue: [],
    prevEncircled: {},
    activeBattle: null,
    suppressPopups: false,
    activeMs: 0,
  }

  const persist = () => entSafeCall('sessions.save', () => {
    if (!store?.setItem) return false
    sessions[current.matchId] = {
      matchId: current.matchId,
      branchId: current.branchId,
      scenarioId: current.scenarioId,
      hadUndo: current.hadUndo,
      shownIds: current.shownIds.slice(-200),
      activeMs: current.activeMs,
      revCount: current.facts.length,
    }
    store.setItem(ENT_SESSIONS_KEY, JSON.stringify(sessions))
    return true
  }, false)

  return {
    getCurrent() { return current },
    getSessionMeta(matchId: string) { return sessions[matchId] ?? null },
    startNew(scenarioId: string, meta: any = {}) {
      current = {
        matchId: entNextMatchId(),
        branchId: 'br-0',
        branchSeq: 0,
        scenarioId,
        legacy: false,
        hadUndo: false,
        facts: [],
        moments: [],
        shownIds: [],
        pendingQueue: [],
        prevEncircled: {},
        activeBattle: null,
        suppressPopups: false,
        activeMs: 0,
        configSnapshot: meta.configSnapshot ?? null,
        selectedChallenges: Array.isArray(meta.selectedChallenges) ? [...meta.selectedChallenges] : [],
      }
      persist()
      return current
    },
    attachLoad(state: any, knownMatchId?: string | null) {
      const legacy = !knownMatchId && (!state?.review || state.review.start > 0)
      const id = knownMatchId || entNextMatchId()
      const saved = sessions[id]
      current = {
        matchId: id,
        branchId: saved?.branchId ?? 'br-0',
        branchSeq: 0,
        scenarioId: state?.scenarioId ?? 'scen_3',
        legacy,
        hadUndo: !!saved?.hadUndo,
        facts: [],
        moments: [],
        shownIds: Array.isArray(saved?.shownIds) ? [...saved.shownIds] : [],
        pendingQueue: [],
        prevEncircled: {},
        activeBattle: null,
        suppressPopups: true,
        activeMs: saved?.activeMs ?? 0,
        configSnapshot: null,
        selectedChallenges: [],
      }
      return current
    },
    recordStep(map: any, before: any, after: any, cmd: any, meta: any = {}) {
      if (cmd?.type === 'undo') {
        current.hadUndo = true
        if (current.facts.length > 0) current.facts.pop()
        const maxFrame = current.facts.length ? current.facts.at(-1).frameIndex : -1
        current.moments = current.moments.filter((m: any) => m.startFrame <= maxFrame && m.endFrame <= maxFrame)
        current.pendingQueue = []
        current.branchSeq += 1
        current.branchId = 'br-' + current.branchSeq
        current.activeBattle = null
        persist()
        return { undone: true, moments: [], merged: null }
      }
      const frameIndex = current.facts.length + 1
      const facts = entExtractStepFacts(map, before, after, cmd, {
        ...meta,
        frameIndex,
        activeBattleId: current.activeBattle?.battleId ?? null,
      })
      if (!facts) return { undone: false, moments: [], merged: null }
      current.facts.push(facts)

      if (facts.fight) {
        current.activeBattle = {
          ...facts.fight,
          startFrame: facts.frameIndex,
          attackers: facts.attackers,
          defenders: facts.defenders,
          loss: { PLA: 0, KMT: 0 },
          settled: !after?.pending || !!after?.outcome,
        }
      }
      if (current.activeBattle) {
        for (const ul of facts.unitLosses) {
          current.activeBattle.loss[ul.side] = (current.activeBattle.loss[ul.side] ?? 0) + ul.lostSteps
        }
        if (!after?.pending || after?.outcome) current.activeBattle.settled = true
      }

      const sup = entDetectSupplyMoments(map, before, after, facts, current.prevEncircled)
      current.prevEncircled = sup.nextEncircled
      const bat = entDetectBattleMoments(map, before, after, facts, current.activeBattle)
      const fresh = [...bat, ...sup.moments]
      if (current.activeBattle?.settled && !after?.pending) current.activeBattle = null

      current.moments.push(...fresh)
      const suppress = current.suppressPopups || meta.source !== 'live'
      if (meta.source === 'live') current.suppressPopups = false
      const toShow = suppress ? [] : fresh.filter((m: any) => !current.shownIds.includes(m.id))
      if (toShow.length) {
        for (const m of toShow) current.shownIds.push(m.id)
        current.pendingQueue.push(...toShow)
      }
      const merged = entMergePrimaryCard(toShow)
      persist()
      return { undone: false, facts, moments: fresh, merged }
    },
    markShown(ids: string[]) {
      for (const id of ids) if (!current.shownIds.includes(id)) current.shownIds.push(id)
      current.pendingQueue = current.pendingQueue.filter((m: any) => !ids.includes(m.id))
      persist()
    },
    clearPendingQueue() { current.pendingQueue = [] },
    addActiveTime(ms: number) {
      if (Number.isFinite(ms) && ms > 0) {
        current.activeMs += ms
        persist()
      }
    },
    persist,
  }
}
