// Pure events, Nanjing relief order (D3), airdropped order, scoring,
// sudden-victory checks, and final outcome resolution module (WK).

// Peripheral (outer-edge) towns verified against resources/map.jpg (dark grey names)
// Excluded from the 4-towns -> +1 VP occupation bonus per rules_huaihai.md 1.21 / rules_basic.md 4.42.
export const PERIPHERAL_TOWNS = new Set([
  '0002', // 考城
  '0601', // 定陶
  '0603', // 曹县
  '0206', // 民权
  '0108', // 睢县
  '0312', // 柘城
  '0824', // 阜阳
  '2201', // 滕县
  '3401', // 临沂
])

export function recordSiegeApproach(state: any, rawRoll: number, targetHasFort: boolean) {
  // lobster-trace: hh.score.siege
  const next = structuredClone(state)
  next.siegeTriggers = next.siegeTriggers ?? []
  if (targetHasFort && rawRoll === 1 && next.siegeTriggers.length < 2) {
    next.siegeTriggers.push({ triggeredTurn: next.turn, activeFromTurn: next.turn + 1 })
  }
  return next
}

export function getSiegeBonus(state: any) {
  // lobster-trace: hh.score.siege
  return (state.siegeTriggers ?? []).filter((t: any) => state.turn >= t.activeFromTurn).length
}

export function checkNanjingReliefOrder(state: any, map: Record<string, any>, formation: string, roll: number) {
  // lobster-trace: hh.score.order
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new Error(`无效骰点: ${roll}`)
  const eligible = ['第二兵团', '第七兵团', '十二兵团']
  if (!eligible.includes(formation)) throw new Error(`${formation} 不适用南京电令解围`)
  const since = state.surroundedSince?.[formation]
  if (since === undefined || since >= state.turn) {
    return { state: structuredClone(state), checked: false, allies: 0, modifiedRoll: roll, addedLiquidation: 0 }
  }
  const besiegedHexes = new Set(
    (Object.values(state.units) as any[])
      .filter(u => u.faction === 'KMT' && u.formation === formation && u.hex)
      .map(u => u.hex)
  )
  // D3 resolution: main rule text (1.43) => each qualifying adjacent allied unit adds +1 (making <= 4 less likely).
  let allies = 0
  for (const u of Object.values(state.units) as any[]) {
    if (u.faction !== 'KMT' || !u.hex || u.formation === formation) continue
    if (u.formation === '徐州剿总' && !['72', '107'].includes(String(u.parentCode))) continue
    const adj = Object.values(map[u.hex].neighbors ?? {}).some(n => besiegedHexes.has(n))
    if (adj) allies += 1
  }
  const next = structuredClone(state)
  const modifiedRoll = roll + allies
  let addedLiquidation = 0
  if (modifiedRoll <= 4) {
    next.liquidation = (next.liquidation ?? 0) + 1
    addedLiquidation = 1
  }
  return { state: checkImmediateVictory(next), checked: true, allies, modifiedRoll, addedLiquidation }
}

export function resolveAirdroppedOrderBonus(state: any, map: Record<string, any>) {
  // lobster-trace: hh.score.bonus
  const next = structuredClone(state)
  next.ledger = next.ledger ?? []
  if (!next.options?.airdroppedOrder) return { state: next, awarded: 0 }
  const eventKey = `airdrop_bonus:T${next.turn}`
  if (next.ledger.some((e: any) => e.id === eventKey)) return { state: next, awarded: 0 }
  const nianzhuangNeighbors = new Set(Object.values(map['2910']?.neighbors ?? {}) as string[])
  const hasAdjacent = (Object.values(next.units) as any[]).some(
    u => u.faction === 'KMT' && ['第二兵团', '十三兵团'].includes(u.formation) && u.hex && nianzhuangNeighbors.has(u.hex)
  )
  if (!hasAdjacent) return { state: next, awarded: 0 }
  next.vp.KMT += 2
  next.ledger.push({ id: eventKey, turn: next.turn, side: 'KMT', delta: 2, clause: '淮4.42' })
  return { state: next, awarded: 2 }
}

export function scoreTownControl(state: any, peripheralTowns: Set<string> = PERIPHERAL_TOWNS) {
  // lobster-trace: hh.score.town
  let xuzhouBonus = 0
  let validCount = 0
  for (const [hex, owner] of Object.entries(state.control ?? {})) {
    if (owner !== 'PLA') continue
    if (hex === '2310') {
      xuzhouBonus = 2
      continue
    }
    if (!peripheralTowns.has(hex)) validCount += 1
  }
  const bonus = Math.floor(validCount / 4)
  return { xuzhouBonus, validCount, bonus, total: xuzhouBonus + bonus }
}

export function recordFormationLossAndScore(state: any, scoringTable: any, formation: string, stepsLost: number) {
  // lobster-trace: hh.score.heavy
  const next = structuredClone(state)
  next.formationLosses = next.formationLosses ?? {}
  next.ledger = next.ledger ?? []
  const total = (next.formationLosses[formation] ?? 0) + stepsLost
  next.formationLosses[formation] = total
  const entry = scoringTable.corps?.find((c: any) => c.name === formation)
  if (!entry) return next

  const heavyKey = `heavy:${formation}`
  if (total >= entry.heavyDamageReq && !next.ledger.some((e: any) => e.id === heavyKey)) {
    next.vp.PLA += entry.heavyDamageVP
    next.ledger.push({ id: heavyKey, turn: next.turn, side: 'PLA', delta: entry.heavyDamageVP, clause: '淮1.22' })
  }
  const annihKey = `annih:${formation}`
  if (total >= entry.annihilationReq && !next.ledger.some((e: any) => e.id === annihKey)) {
    next.vp.PLA += entry.annihilationVP
    next.ledger.push({ id: annihKey, turn: next.turn, side: 'PLA', delta: entry.annihilationVP, clause: '淮1.22' })
  }
  return next
}

export function scoreKmtUnitElimination(state: any, eliminatedPlaUnit: any) {
  // lobster-trace: hh.score.enemy
  const next = structuredClone(state)
  if (eliminatedPlaUnit.faction !== 'PLA') return next
  if (eliminatedPlaUnit.unitType === 'militia') return next
  const pts = eliminatedPlaUnit.unitType === 'hq' || !eliminatedPlaUnit.smallScale ? 2 : 1
  next.vp.KMT += pts
  next.ledger = next.ledger ?? []
  next.ledger.push({ id: `elim:${eliminatedPlaUnit.id}`, turn: next.turn, side: 'KMT', delta: pts, clause: '淮1.23' })
  return next
}

export function checkImmediateVictory(state: any) {
  // lobster-trace: hh.score.empty
  // lobster-trace: hh.score.isolated
  // lobster-trace: hh.score.bengbu
  // lobster-trace: hh.score.twenty
  const next = structuredClone(state)
  if (next.outcome || String(next.phase ?? '').startsWith('setup')) return next

  if ((next.liquidation ?? 0) >= 20) {
    next.outcome = { winner: 'PLA', reason: 'liquidation_20', clause: '淮1.44' }
    return next
  }
  if (next.control?.['2424'] === 'PLA') {
    next.outcome = { winner: 'PLA', reason: 'bengbu_captured', clause: '淮通用胜利1.24' }
    return next
  }
  const plaUnits = (Object.values(next.units ?? {}) as any[]).filter(u => u.faction === 'PLA' && u.hex)
  const kmtUnits = (Object.values(next.units ?? {}) as any[]).filter(u => u.faction === 'KMT' && u.hex)
  if (plaUnits.length === 0 && kmtUnits.length > 0) {
    next.outcome = { winner: 'KMT', reason: 'empty_board', clause: '淮通用胜利1.24' }
    return next
  }
  if (kmtUnits.length === 0 && plaUnits.length > 0) {
    next.outcome = { winner: 'PLA', reason: 'empty_board', clause: '淮通用胜利1.24' }
    return next
  }
  if (plaUnits.length > 0 && plaUnits.every(u => u.isolated)) {
    next.outcome = { winner: 'KMT', reason: 'all_isolated', clause: '淮通用胜利1.24' }
    return next
  }
  if (kmtUnits.length > 0 && kmtUnits.every(u => u.isolated)) {
    next.outcome = { winner: 'PLA', reason: 'all_isolated', clause: '淮通用胜利1.24' }
    return next
  }
  return next
}

export function assertNotFinished(state: any) {
  // lobster-trace: hh.score.bengbu
  if (state.outcome) throw new Error(`FINISHED · 对局已结束（${state.outcome.reason}）`)
}

export function resolveFinalOutcome(state: any, rolls: number[] = []) {
  // lobster-trace: hh.score.points
  // lobster-trace: hh.score.reroll
  // lobster-trace: hh.score.final
  let next = checkImmediateVictory(state)
  if (next.outcome) return { state: next, rollsUsed: [] as number[] }

  const liq = next.liquidation ?? 0
  const rollsUsed: number[] = []
  if (next.options?.airdroppedOrder) {
    next.vp.PLA += liq
    next.ledger = next.ledger ?? []
    next.ledger.push({ id: 'airdrop_liquidation_vp', turn: next.turn, side: 'PLA', delta: liq, clause: '淮4.42' })
  } else if (liq > 0) {
    if (rolls.length < liq) throw new Error(`终局清算判定需要至少 ${liq} 枚骰点`)
    let cursor = 0
    let rerolls = 0
    for (let i = 0; i < liq; i++) {
      const r = rolls[cursor++]
      rollsUsed.push(r)
      if (r === 1) rerolls += 1
    }
    for (let i = 0; i < rerolls; i++) {
      if (cursor >= rolls.length) throw new Error('清算重掷骰点不足')
      const r = rolls[cursor++]
      rollsUsed.push(r)
      if (r === 1) {
        next.outcome = { winner: 'PLA', reason: 'liquidation_reroll', clause: '淮1.44' }
        return { state: next, rollsUsed }
      }
    }
  }

  const diff = (next.vp?.PLA ?? 0) - (next.vp?.KMT ?? 0)
  const winner = diff >= 1 ? 'PLA' : diff <= -1 ? 'KMT' : 'DRAW'
  next.outcome = { winner, reason: 'vp', diff, clause: '淮4.6' }
  return { state: next, rollsUsed }
}
