// Pure tactical actions, fortifications, political offensive, militia flip/sweep,
// reorganized divisions, and PLA infantry replacements module (WJ).

const COLUMN_ORDER = ['1/2', '1/1', '2/1', '3/1', '4/1', '5/1', '6/1+'] as const

export function applyFortColumnCap(rawColumn: string, fortLevel: number, defenders: any[]) {
  // lobster-trace: hh.action.fort
  const idx = COLUMN_ORDER.indexOf(rawColumn as any)
  if (idx < 0) throw new Error(`未知战力比列: ${rawColumn}`)
  if (!fortLevel || !defenders.some(u => !u.smallScale)) return rawColumn
  const maxIdx = fortLevel >= 2 ? 1 : 2 // Level 1 => 2/1, Level 2 => 1/1
  return COLUMN_ORDER[Math.min(idx, maxIdx)]
}

export function removeFort(state: any, unitId: string) {
  // lobster-trace: hh.action.remove
  const next = structuredClone(state)
  const u = next.units[unitId]
  if (!u || !u.hex) throw new Error('单位不在场上')
  if (u.done) throw new Error('单位本阶段已行动')
  if (!next.forts?.[u.hex]) throw new Error('所在格无工事可拆除')
  delete next.forts[u.hex]
  if (u.status === 2) {
    u.steps -= 1
    if (u.steps <= 0) u.hex = null
  } else {
    u.status = (u.status ?? 0) + 1
  }
  u.done = true
  return next
}

export function restUnit(state: any, unitId: string, enemyZoc: Set<string> = new Set()) {
  // lobster-trace: hh.action.rest
  const next = structuredClone(state)
  const u = next.units[unitId]
  if (!u || !u.hex) throw new Error('单位不在场上')
  if (u.done) throw new Error('单位本阶段已行动')
  if (u.isolated) throw new Error('孤立单位不能休整')
  if ((next.broken ?? []).includes(u.formation)) throw new Error('指挥部已歼灭，下属不能休整')
  if ((u.status ?? 0) <= 0) throw new Error('单位状态正常，无需休整')
  const shieldedByFort = u.faction === 'KMT' && (next.forts?.[u.hex] ?? 0) > 0
  if (enemyZoc.has(u.hex) && !shieldedByFort) throw new Error('敌控区内不能休整')
  u.status -= 1
  u.done = true
  return next
}

export function resolvePoliticalOffensive(state: any, catalog: any, attackerFormation: string, targetUnitId: string, roll: number, options: any = {}) {
  // lobster-trace: hh.action.political
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new Error(`无效骰点: ${roll}`)
  const next = structuredClone(state)
  const hq = (Object.values(next.units) as any[]).find(u => u.faction === 'PLA' && u.formation === attackerFormation && u.unitType === 'hq' && u.hex)
  if (!hq) throw new Error(`${attackerFormation} 没有在场指挥部，不能发动政治攻势`)
  const target = next.units[targetUnitId]
  if (!target || target.faction !== 'KMT' || !target.hex) throw new Error('政攻目标无效')
  if (!target.isolated) throw new Error('政攻目标必须处于孤立状态')
  const sameHex = (Object.values(next.units) as any[]).filter(u => u.hex === target.hex)
  if (target.unitType === 'hq' && sameHex.length > 1) throw new Error('堆叠含其他单位时不能选指挥部为政攻目标')

  const adjacentToFormation = (Object.values(next.units) as any[]).some(
    u => u.faction === 'PLA' && u.formation === attackerFormation && u.hex &&
      Object.values(catalog.hexes[target.hex].neighbors ?? {}).includes(u.hex)
  )
  if (!adjacentToFormation) throw new Error(`${attackerFormation} 没有相邻于目标的单位`)

  let mod = 0
  if ((target.status ?? 0) > 0) mod += 1
  if (!next.events?.xubengDefeat) mod -= target.quality ?? 0
  const fortLevel = next.forts?.[target.hex] ?? 0
  if (fortLevel === 1) mod -= 1
  else if (fortLevel >= 2) mod -= 2
  if (options.bonus) mod += options.bonus

  const die = Math.max(1, Math.min(7, roll + mod))
  const cell = catalog.tables.prisonerTable.rows[die - 1].cells['政攻']
  let surrendered = 0
  if (cell.prisoners > 0) {
    surrendered = Math.min(target.steps, cell.prisoners)
    target.steps -= surrendered
    if (target.steps <= 0) target.hex = null
    next.replacements = Math.min(19, (next.replacements ?? 0) + surrendered)
  } else if (cell.fatigue) {
    // Rule 10.42: orange 0 fatigues the target; even if already disorganized and losing a step, it adds 0 replacements.
    if (target.status === 2) {
      target.steps -= 1
      if (target.steps <= 0) target.hex = null
    } else {
      target.status = (target.status ?? 0) + 1
    }
  }
  return { state: next, die, cell, surrendered }
}

export function toggleMilitiaMode(state: any, unitId: string) {
  // lobster-trace: hh.action.militia
  const next = structuredClone(state)
  const u = next.units[unitId]
  if (!u || !u.hex || u.faction !== 'PLA' || u.unitType !== 'militia') throw new Error('非在场解放军民兵单位')
  if (u.done) throw new Error('单位本阶段已行动')
  if (u.mode === 'M') {
    u.mode = 'G'
    u.smallScale = true
    u.move = 0
    u.defense = 1
    u.attack = 0
  } else {
    u.mode = 'M'
    u.smallScale = false
    u.move = 3
    u.defense = 0
    u.attack = 0
  }
  u.done = true
  return next
}

export function resolveSweepMilitia(state: any, map: Record<string, any>, attackerId: string, targetMilitiaId: string, roll: number) {
  // lobster-trace: hh.action.sweep
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new Error(`无效骰点: ${roll}`)
  const next = structuredClone(state)
  const attacker = next.units[attackerId]
  const target = next.units[targetMilitiaId]
  if (!attacker || attacker.faction !== 'KMT' || !attacker.hex) throw new Error('扫荡单位无效')
  if (attacker.steps !== 2) throw new Error('仅兵力级为 2 的蒋军单位可执行扫荡')
  if (attacker.done) throw new Error('单位本阶段已行动')
  if (!target || target.faction !== 'PLA' || target.unitType !== 'militia' || !target.hex) throw new Error('目标不是在场民兵')
  if (!Object.values(map[attacker.hex].neighbors ?? {}).includes(target.hex)) throw new Error('扫荡目标必须相邻')
  attacker.done = true
  if (roll === 6) {
    target.hex = null
    return { state: next, eliminated: true }
  }
  return { state: next, eliminated: false }
}

export function unlockReorgDivision(state: any, destroyedFormation: string) {
  // lobster-trace: hh.action.reserve
  const next = structuredClone(state)
  next.annihilatedFormations = next.annihilatedFormations ?? []
  next.reorgSlots = next.reorgSlots ?? []
  if (next.annihilatedFormations.includes(destroyedFormation)) return next
  next.annihilatedFormations.push(destroyedFormation)
  const reserve = next.reorgReserve ?? []
  if (reserve.length > next.reorgSlots.length) {
    next.reorgSlots.push({ formation: destroyedFormation, availableTurn: next.turn + 1 })
  }
  return next
}

export function deployReorgDivision(state: any, unitId: string, targetHex: string, currentTurn: number, phase: string) {
  // lobster-trace: hh.action.reserve
  if (phase !== 'reinforcement') throw new Error('整编师只能在增援阶段入场')
  const next = structuredClone(state)
  const slots = next.reorgSlots ?? []
  const slotIdx = slots.findIndex((s: any) => s.availableTurn <= currentTurn)
  if (slotIdx < 0) throw new Error('整编师名额未解锁，最早下回合增援阶段入场')
  const unit = next.units[unitId]
  if (!unit || unit.faction !== 'KMT' || unit.formation !== '整编' || unit.hex) throw new Error('整编师单位无效或已在场')
  const occupants = (Object.values(next.units) as any[]).filter(u => u.hex === targetHex && u.faction === 'KMT')
  const hasHq = occupants.some(u => u.unitType === 'hq')
  if (!hasHq) throw new Error('整编师须放置在蒋军指挥部所在格')
  unit.hex = targetHex
  unit.boundFormation = occupants.find(u => u.unitType === 'hq').formation
  next.reorgSlots.splice(slotIdx, 1)
  next.reorgReserve = (next.reorgReserve ?? []).filter((id: string) => id !== unitId)
  return next
}

export function repairPlaInfantry(state: any, unitId: string, phase: string) {
  // lobster-trace: hh.action.repair
  if (phase !== 'reinforcement') throw new Error('步兵补员只能在增援阶段执行')
  const next = structuredClone(state)
  const u = next.units[unitId]
  if (!u || u.faction !== 'PLA' || u.unitType !== 'infantry' || !u.hex) throw new Error('仅限在场解放军步兵单位补员')
  if (u.steps >= u.maxSteps) throw new Error('单位兵力已满')
  if ((next.replacements ?? 0) < 2) throw new Error('补员点数不足（需 2 点）')
  u.steps += 1
  next.replacements -= 2
  return next
}
