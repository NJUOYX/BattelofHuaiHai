// Position evaluation, exact 6-face CRT expectation, and stable candidate ordering (A2, A4).

export const AI_EVAL_WEIGHTS = {
  P: 0.50,
  S: 0.20,
  F: 0.15,
  C: 0.10,
  R: 0.05,
} as const

export function computeLiquidationRisk(liquidation: number) {
  // lobster-trace: hh.ai.score
  if (liquidation >= 20) return 1
  if (liquidation <= 0) return 0
  return 1 - Math.pow(35 / 36, liquidation)
}

export function evaluatePosition(game: any, state: any, faction: string) {
  // lobster-trace: hh.ai.score
  // lobster-trace: hh.ai.fair
  const sign = faction === 'PLA' ? 1 : -1
  if (state.outcome) {
    if (state.outcome.winner === 'DRAW') return 0
    return state.outcome.winner === faction ? 1 : -1
  }
  const bd = game.breakdown(state)
  const hasFinalTowns = (state.ledger ?? []).some((e: any) => e.id === 'final_towns')
  const pendingTowns = hasFinalTowns ? 0 : (bd.townBonus ?? 0)
  const diff = sign * ((state.vp?.PLA ?? 0) - (state.vp?.KMT ?? 0) + pendingTowns)
  const P = Math.tanh(diff / 4)

  const units = game.list(state) as any[]
  const plaOn = units.filter(u => u.hex && u.side === 'PLA')
  const kmtOn = units.filter(u => u.hex && u.side === 'KMT')
  const plaAllSteps = plaOn.reduce((n, u) => n + u.steps, 0)
  const kmtAllSteps = kmtOn.reduce((n, u) => n + u.steps, 0)
  const plaSupRatio = plaAllSteps ? plaOn.filter(u => !u.isolated).reduce((n, u) => n + u.steps, 0) / plaAllSteps : 0
  const kmtSupRatio = kmtAllSteps ? kmtOn.filter(u => !u.isolated).reduce((n, u) => n + u.steps, 0) / kmtAllSteps : 0
  const S = Math.max(-1, Math.min(1, sign * (plaSupRatio - kmtSupRatio)))

  const plaInitPow = units.filter(u => u.side === 'PLA').reduce((n, u) => n + (u.attack ?? 0) + (u.defense ?? 0), 0)
  const kmtInitPow = units.filter(u => u.side === 'KMT').reduce((n, u) => n + (u.attack ?? 0) + (u.defense ?? 0), 0)
  const plaCurPow = plaOn.reduce((n, u) => n + game.stat(u, 'attack') + game.stat(u, 'defense'), 0)
  const kmtCurPow = kmtOn.reduce((n, u) => n + game.stat(u, 'attack') + game.stat(u, 'defense'), 0)
  const F = Math.max(-1, Math.min(1, sign * ((plaInitPow ? plaCurPow / plaInitPow : 0) - (kmtInitPow ? kmtCurPow / kmtInitPow : 0))))

  const kmtSurr = Object.keys(state.surroundedSince ?? {}).length
  const C = Math.max(-1, Math.min(1, sign * Math.min(1, kmtSurr / 3)))
  const plaSup = plaOn.filter(u => u.support > 0 && !u.spent && !u.isolated).length
  const kmtSup = kmtOn.filter(u => u.support > 0 && !u.spent && !u.isolated).length
  const supDen = plaSup + kmtSup
  const R = supDen ? Math.max(-1, Math.min(1, sign * ((plaSup - kmtSup) / supDen))) : 0

  let V = AI_EVAL_WEIGHTS.P * P + AI_EVAL_WEIGHTS.S * S + AI_EVAL_WEIGHTS.F * F + AI_EVAL_WEIGHTS.C * C + AI_EVAL_WEIGHTS.R * R
  if (state.turn >= (state.maxTurns ?? game.spec?.turns ?? 4)) V = 0.8 * P + 0.2 * V
  const q = state.options?.airdroppedOrder ? 0 : computeLiquidationRisk(state.liquidation ?? 0)
  return (1 - q) * V + q * sign
}

export function evaluateAttackDist(game: any, state: any, ids: string[], to: string, off: any = {}, def: any = {}) {
  // lobster-trace: hh.ai.odds
  // lobster-trace: hh.ai.fair
  const probe = state.combat ? state : { ...state, combat: true }
  const atkSide = state.units[ids[0]].side
  const r = game.odds(probe, ids, to, off, def)
  let atkLoss = 0, defLoss = 0, atkFat = 0, defFat = 0, retreatMarks = 0
  const faces: string[] = []
  for (let n = 1; n <= 6; n++) {
    const die = Math.max(1, Math.min(7, n + r.modifier))
    const c = game.cell(atkSide, r.column, die)
    faces.push(c.raw)
    atkLoss += c.attacker.loss
    defLoss += c.defender.loss
    if (c.attacker.fatigue || c.attacker.disorganize) atkFat += 1
    if (c.defender.fatigue || c.defender.disorganize) defFat += 1
    if (c.defender.retreat) retreatMarks += 1
  }
  const avgAtkLoss = atkLoss / 6
  const avgDefLoss = defLoss / 6
  const ev = avgDefLoss * 1.15 + (retreatMarks / 6) * 0.45 + (defFat / 6) * 0.2 - avgAtkLoss - (atkFat / 6) * 0.2
  return {
    odds: r,
    avgAtkLoss,
    avgDefLoss,
    retreatMarks: retreatMarks / 6,
    ev,
    faces,
  }
}

export function pickDefendOptions(game: any, state: any, pending: any) {
  // lobster-trace: hh.ai.pending
  // lobster-trace: hh.ai.odds
  const guards = game.at(state, pending.to)
  const faction = pending.side
  const info = game.selectHex(state, pending.to)
  const def: any = {}
  if (info.hex.town && guards.length) {
    const best = [...guards].sort((a, b) => game.stat(b, 'defense') - game.stat(a, 'defense') || a.id.localeCompare(b.id))[0]
    def.town = best.id
  }
  const sups = game.supporters(state, guards.map((u: any) => u.id), pending.to)
  if (sups.length && (info.hex.town || info.fort > 0 || guards.some((u: any) => u.type === 'hq'))) {
    def.support = [sups[0].id]
  }
  if (faction === 'KMT' && state.air >= 2 && (info.hex.town || info.fort > 0 || guards.some((u: any) => u.type === 'hq'))) {
    try {
      const noAir = evaluateAttackDist(game, state, pending.ids, pending.to, pending.off ?? {}, def)
      const withAir = evaluateAttackDist(game, state, pending.ids, pending.to, pending.off ?? {}, { ...def, air: true })
      if (withAir.ev < noAir.ev - 0.15) def.air = true
    } catch {}
  }
  return def
}

export function compareStable(a: any, b: any) {
  // lobster-trace: hh.ai.fair
  if (b.score !== a.score) return b.score - a.score
  return JSON.stringify(a.cmd).localeCompare(JSON.stringify(b.cmd))
}
