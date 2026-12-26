// Scenario 3 (主力对决 / 短) setup, calendar (D4), deployment validation, initial damage,
// turn-start events, 296th Div reinforcement, and disjoint roster/queue finalization.

export const SCEN3_IDS = {
  liuZhi: 'SHEET2_KMT_R00C00',
  duYuming: 'SHEET2_KMT_R00C08',
  div296: 'SHEET2_KMT_R00C05',
  div148: 'SHEET2_KMT_R04C03',
  div181: 'SHEET2_KMT_R07C03',
} as const

export const CORRIDORS = {
  // Shortest road+rail path from Lianyungang (4505) to Xuzhou (2310), derived from map_data.json
  lianyungangXuzhou: [
    '4505', '4405', '4306', '4206', '4107', '4007', '3908', '3808', '3708', '3608',
    '3509', '3409', '3309', '3209', '3109', '3009', '2910', '2810', '2710', '2610',
    '2510', '2410', '2310',
  ],
  // Shortest road+rail path from Xuzhou (2310) to Bengbu (2424), derived from map_data.json
  xuzhouBengbu: [
    '2310', '2311', '2211', '2212', '2213', '2114', '2115', '2015', '2016', '2117',
    '2118', '2119', '2120', '2121', '2122', '2222', '2223', '2324', '2424',
  ],
  // First Pacification Zone road corridor (4117 -> 4521)
  firstPacificationRoad: ['4117', '4217', '4318', '4319', '4419', '4420', '4521'],
} as const

// D4 resolution: Haizhou refugees triggered on campaign Turn 1 (11/5-6):
//   - Lianyungang-Xuzhou direct road invalid during campaign Turns 1..5 (Scenario 3 Turns 1..2)
//   - Xuzhou-Bengbu direct road invalid during campaign Turns 4..7 (Scenario 3 Turns 1..4)
// Railway supply remains valid throughout.
export const SCEN3_CALENDAR = [
  {
    turn: 1,
    campaignTurn: 4,
    month: '11月',
    days: '11-12日',
    roadsDisabled: { lianyungangXuzhou: true, xuzhouBengbu: true },
    railwaySupplyValid: true,
  },
  {
    turn: 2,
    campaignTurn: 5,
    month: '11月',
    days: '13-14日',
    roadsDisabled: { lianyungangXuzhou: true, xuzhouBengbu: true },
    railwaySupplyValid: true,
  },
  {
    turn: 3,
    campaignTurn: 6,
    month: '11月',
    days: '15-16日',
    roadsDisabled: { lianyungangXuzhou: false, xuzhouBengbu: true },
    railwaySupplyValid: true,
  },
  {
    turn: 4,
    campaignTurn: 7,
    month: '11月',
    days: '17-18日',
    roadsDisabled: { lianyungangXuzhou: false, xuzhouBengbu: true },
    railwaySupplyValid: true,
  },
] as const

export function hexDistance(a: string, b: string) {
  // lobster-trace: hh.setup.deploy
  const x = Number(a.slice(0, 2))
  const y = Number(b.slice(0, 2))
  const dq = x - y
  const dr = Number(a.slice(2)) - Number(b.slice(2)) - Math.ceil(x / 2) + Math.ceil(y / 2)
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr))
}

function edgeOnCorridor(corridor: readonly string[], fromHex: string, toHex: string) {
  // lobster-trace: hh.setup.init
  for (let i = 0; i < corridor.length - 1; i++) {
    const a = corridor[i]
    const b = corridor[i + 1]
    if ((a === fromHex && b === toHex) || (a === toHex && b === fromHex)) return true
  }
  return false
}

export function isRoadDisabled(state: any, fromHex: string, toHex: string) {
  // lobster-trace: hh.setup.init
  const entry = SCEN3_CALENDAR[state.turn - 1]
  if (!entry) return false
  if (entry.roadsDisabled.lianyungangXuzhou && edgeOnCorridor(CORRIDORS.lianyungangXuzhou, fromHex, toHex)) {
    return true
  }
  if (entry.roadsDisabled.xuzhouBengbu && edgeOnCorridor(CORRIDORS.xuzhouBengbu, fromHex, toHex)) {
    return true
  }
  return false
}

function partitionRoster(catalog: any) {
  // lobster-trace: hh.setup.queue
  // Matches game/data/loadCatalog.mts auditRoster classification across all 234 non-marker units.
  const initialMandatory: string[] = []
  const candidates6BG: string[] = []
  const candidates8BG: string[] = []
  const removed: string[] = []
  const reserve: string[] = []
  const armor: string[] = []
  const reinforcement296: string[] = []

  for (const u of Object.values(catalog.units) as any[]) {
    if (u.isMarker) continue
    const { id, formation: f, unitNo: n, parentCode: p } = u
    const kmt = u.faction === 'KMT'
    if (['整编', '预备', '党产物资'].includes(f) || u.commander === '杜聿明') {
      reserve.push(id)
    } else if (
      kmt &&
      (f === '第三绥区' || (p === 'JJ' && ['9', '18'].includes(n)) || n === 'LB' || (p === '55' && n === '181'))
    ) {
      removed.push(id)
    } else if (kmt && p === 'ZJ') {
      armor.push(id)
    } else if (kmt && p === '52' && n === '296') {
      reinforcement296.push(id)
    } else if (f === '第六兵团' && n !== 'HQ') {
      candidates6BG.push(id)
    } else if (f === '第八兵团') {
      candidates8BG.push(id)
    } else {
      initialMandatory.push(id)
    }
  }

  return { initialMandatory, candidates6BG, candidates8BG, removed, reserve, armor, reinforcement296 }
}

export function createScen3Setup(catalog: any) {
  // lobster-trace: hh.setup.init
  // lobster-trace: hh.setup.queue
  const supplyMax: Record<string, number> = {}
  const supply: Record<string, number> = {}
  for (const u of Object.values(catalog.units) as any[]) {
    if (u.unitType !== 'marker_supply') continue
    const match = /^max_supply:(\d+)$/.exec(String(u.special ?? ''))
    if (!match) throw new Error(`${u.id} 缺少搭载补给上限`)
    const maxVal = Number(match[1])
    supplyMax[u.formation] = maxVal
    if (u.formation === '第三绥区') supply[u.formation] = 0
    else if (u.formation === '第二兵团' || u.formation === '十二兵团') supply[u.formation] = maxVal - 1
    else supply[u.formation] = maxVal
  }

  const partition = partitionRoster(catalog)
  const units: Record<string, any> = {}
  for (const u of Object.values(catalog.units) as any[]) {
    if (u.isMarker) continue
    units[u.id] = {
      id: u.id,
      faction: u.faction,
      formation: u.formation,
      parentCode: u.parentCode,
      unitNo: u.unitNo,
      displayName: u.displayName,
      smallScale: u.smallScale,
      armyGroup: u.armyGroup,
      unitType: u.unitType,
      steps: u.steps,
      maxSteps: u.steps,
      hex: null,
      backPending: u.faction === 'KMT' && u.parentCode === '63' && !u.back,
    }
  }

  return {
    schema: 1,
    scenarioId: 'scen_3',
    phase: 'setup_before_removal_score',
    turn: 1,
    date: SCEN3_CALENDAR[0],
    vp: { PLA: 0, KMT: 0 },
    liquidation: 0,
    replacements: 6,
    air: 0,
    supplyMax,
    supply,
    events: {
      haizhouRefugees: true,
      mainForcePhobia: true,
      duYumingReplaced: false,
    },
    roster: partition,
    queue: {
      bengbu: [...partition.armor],
      reinforcement296: [...partition.reinforcement296],
    },
    units,
    log: [] as string[],
  }
}

export function validateUnitZone(unit: any, hex: string, twelfthHexes: string[] = []) {
  // lobster-trace: hh.setup.deploy
  const { formation: f, parentCode: p, unitNo: n } = unit
  const x = Number(hex.slice(0, 2))
  const y = Number(hex.slice(2))

  if (unit.faction === 'KMT') {
    if (f === '徐州剿总') {
      if (p === '107') return hex === '2812' ? null : `${unit.id} 107军须位于 2812`
      if (p === 'JJ') {
        const expected = n === '7' ? '2310' : '2016'
        return hex === expected ? null : `${unit.id} 交警${n}须位于 ${expected}`
      }
      if (n === 'HQ') return hex === '2310' ? null : `${unit.id} 徐剿指挥部须位于 2310`
      if (p === 'GB') return null // two engineers may transfer per 2.21/4.2
      return hexDistance(hex, '2310') <= 1 ? null : `${unit.id} 须位于 2310 或相邻格`
    }
    if (f === '第七兵团') {
      if (p === '63') return hex === '3111' ? null : `${unit.id} 63军须背面朝上位于 3111`
      if (n === '148') return hex === '2016' ? null : `${unit.id} 148师须位于 2016`
      if (hex === '3009') return `${unit.id} 第七兵团不能部署在排除格 3009`
      return hexDistance(hex, '2910') <= 1 ? null : `${unit.id} 第七兵团须位于 2910 或相邻格（排除 3009）`
    }
    if (f === '第二兵团' && n === '238') return hex === '2617' ? null : `${unit.id} 238师须位于 2617`
    if (f === '第二兵团' || f === '十三兵团') {
      return hexDistance(hex, '2310') <= 2 ? null : `${unit.id} ${f}须位于 2310 两格内`
    }
    if (f === '十六兵团') return hexDistance(hex, '2016') <= 1 ? null : `${unit.id} 十六兵团须位于 2016 或相邻格`
    if (f === '十二兵团') {
      const limit = unit.unitType === 'armor' ? 5 : 4
      return hexDistance(hex, '0824') <= limit ? null : `${unit.id} 十二兵团须位于 0824 ${limit}格内`
    }
    if (f === '第六兵团' && n === 'HQ') return hex === '2424' ? null : `${unit.id} 第六兵团HQ须位于 2424`
    if (f === '第六兵团' || f === '第八兵团') {
      return hexDistance(hex, '2424') <= 2 ? null : `${unit.id} ${f}初设须位于 2424 两格内`
    }
    if (f === '第一绥区') {
      const ok = CORRIDORS.firstPacificationRoad.some(r => hexDistance(hex, r) <= 1)
      return ok ? null : `${unit.id} 第一绥区须位于 4117–4521 沿道路及相邻格`
    }
    return null
  }

  const flank = twelfthHexes.some(t => hexDistance(hex, t) <= 2)
  if (f === '苏北') {
    return ['4606', '4607', '4608', '4609'].some(t => hexDistance(hex, t) <= 8)
      ? null
      : `${unit.id} 苏北须位于 4606–4609 8格内`
  }
  if (f === '豫西') return flank || (n === '民' && hexDistance(hex, '1008') <= 4) ? null : `${unit.id} 豫西越界`
  if (f === '陕南') return flank ? null : `${unit.id} 陕南须位于十二兵团2格内`
  if (f === '豫皖苏') return hexDistance(hex, '1008') <= 4 ? null : `${unit.id} 豫皖苏须位于 1008 4格内`
  if (unit.armyGroup === '中野') {
    if (f === '十一纵') return x >= 27 && y <= 13 ? null : `${unit.id} 中野十一纵越界`
    if (f === '二纵' || f === '六纵') return flank ? null : `${unit.id} 中野侧击须位于十二兵团2格内`
    return hexDistance(hex, '1008') <= 4 ? null : `${unit.id} 中野须位于 1008 4格内`
  }
  if (['三纵', '两广', '冀鲁豫', '渤海'].includes(f)) {
    return hexDistance(hex, '2310') > 5 && x <= 23 && y <= 9 ? null : `${unit.id} 华野西翼越界`
  }
  if (['七纵', '十纵', '十三纵'].includes(f)) {
    return hexDistance(hex, '2310') > 4 && x >= 23 && y <= 10 ? null : `${unit.id} 华野北翼越界`
  }
  if (['十一纵', '江淮'].includes(f)) {
    return hexDistance(hex, '3413') <= 6 ? null : `${unit.id} 华野南翼须位于 3413 6格内`
  }
  return x >= 27 && y <= 13 ? null : `${unit.id} 华野东翼越界`
}

export function validateDeployment(catalog: any, state: any, placements: Array<{ counterId: string; hex: string }>, forts: Record<string, number> = {}) {
  // lobster-trace: hh.setup.deploy
  const errors: string[] = []
  const warnings: string[] = []
  const seen = new Map<string, string>()
  const byHex = new Map<string, any[]>()
  const twelfthHexes: string[] = []

  for (const p of placements) {
    const u = state.units[p.counterId]
    if (!u) {
      errors.push(`${p.counterId} 算子不存在或为标记`)
      continue
    }
    if (seen.has(p.counterId)) errors.push(`${p.counterId} 重复部署: ${seen.get(p.counterId)} 与 ${p.hex}`)
    else seen.set(p.counterId, p.hex)
    const hex = catalog.hexes[p.hex]
    if (typeof p.hex !== 'string' || !hex) {
      errors.push(`${p.counterId} @${p.hex} 格号无效`)
      continue
    }
    if (hex.impassable) {
      errors.push(`${p.counterId} @${p.hex} 为禁入格`)
      continue
    }
    if (u.formation === '十二兵团') twelfthHexes.push(p.hex)
    const list = byHex.get(p.hex) ?? []
    list.push(u)
    byHex.set(p.hex, list)
  }

  for (const p of placements) {
    const u = state.units[p.counterId]
    if (!u || !catalog.hexes[p.hex] || catalog.hexes[p.hex].impassable) continue
    const zoneErr = validateUnitZone(u, p.hex, twelfthHexes)
    if (zoneErr) errors.push(zoneErr)
    if (u.backPending) warnings.push(`${u.id} 63军背面数值待核，未推算背面`)
  }

  for (const [hex, stack] of byHex.entries()) {
    const faction = stack[0].faction
    if (stack.some(u => u.faction !== faction)) {
      errors.push(`${hex} 敌我同格`)
      continue
    }
    const mult = faction === 'KMT' && (forts[hex] ?? 0) > 0 ? 3 : 1
    const normal = stack.reduce((sum, u) => sum + (u.smallScale ? 0 : u.steps), 0)
    const small = stack.filter(u => u.smallScale).length
    if (normal > 6 * mult || small > 3 * mult) {
      errors.push(`${hex} 超出堆叠上限（普通 ${normal}/${6 * mult}，小规模 ${small}/${3 * mult}）`)
    }
  }

  return { ok: errors.length === 0, errors, warnings }
}

function selectFourSteps(catalog: any, pool: string[], chosen: string[], label: string) {
  // lobster-trace: hh.setup.queue
  const poolSet = new Set(pool)
  if (!Array.isArray(chosen) || new Set(chosen).size !== chosen.length) {
    throw new Error(`${label} 选择列表无效或包含重复单位`)
  }
  let total = 0
  for (const id of chosen) {
    if (!poolSet.has(id)) throw new Error(`${label} 包含无效或非候选单位: ${id}`)
    total += catalog.units[id].steps
  }
  if (total !== 4) throw new Error(`${label} 初设兵力必须恰好为 4 点，实际 ${total}`)
  const chosenSet = new Set(chosen)
  return {
    chosen: [...chosen],
    remaining: pool.filter(id => !chosenSet.has(id)),
  }
}

export function finalizeRosterQueue(catalog: any, chosen6BG: string[], chosen8BG: string[]) {
  // lobster-trace: hh.setup.queue
  const partition = partitionRoster(catalog)
  const six = selectFourSteps(catalog, partition.candidates6BG, chosen6BG, '第六兵团')
  const eight = selectFourSteps(catalog, partition.candidates8BG, chosen8BG, '第八兵团')

  const deployedIds = [...partition.initialMandatory, ...six.chosen, ...eight.chosen]
  const bengbuQueue = [...six.remaining, ...eight.remaining, ...partition.armor]
  const reinforcement296 = [...partition.reinforcement296]
  const queueIds = [...bengbuQueue, ...reinforcement296]
  const removedIds = [...partition.removed]
  const reserveIds = [...partition.reserve]

  const all = [...deployedIds, ...queueIds, ...removedIds, ...reserveIds]
  const allNonMarkers = (Object.values(catalog.units) as any[]).filter(u => !u.isMarker).map(u => u.id)
  if (all.length !== allNonMarkers.length || new Set(all).size !== allNonMarkers.length) {
    throw new Error('核定名单存在重复或遗漏')
  }
  return { deployedIds, bengbuQueue, reinforcement296, queueIds, removedIds, reserveIds }
}

export function resolveKmtInitialDamage(state: any, rolls: number[], choices: Record<string, string> = {}) {
  // lobster-trace: hh.setup.damage
  const corpsOrder = ['25', '64', '100', '44'] as const
  if (!Array.isArray(rolls) || rolls.length < corpsOrder.length) {
    throw new Error('第七兵团初损判定需要 4 枚骰点')
  }
  const next = structuredClone(state)
  const results: Array<{ corps: string; roll: number; loss: number; unitId: string | null }> = []

  for (let i = 0; i < corpsOrder.length; i++) {
    const corps = corpsOrder[i]
    const roll = rolls[i]
    if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new Error(`无效骰点: ${roll}`)
    if (roll < 4) {
      results.push({ corps, roll, loss: 0, unitId: null })
      continue
    }
    const preferredId = choices[corps]
    let target: any
    if (preferredId) {
      target = next.units[preferredId]
      if (!target || target.faction !== 'KMT' || target.formation !== '第七兵团' || target.parentCode !== corps) {
        throw new Error(`${preferredId} 不属于第七兵团第 ${corps} 军`)
      }
      if (target.id === SCEN3_IDS.div148 || (target.parentCode === '25' && target.unitNo === '148')) {
        throw new Error('148师排除在第七兵团初损之外')
      }
    } else {
      target = Object.values(next.units).find(
        (u: any) =>
          u.faction === 'KMT' &&
          u.formation === '第七兵团' &&
          u.parentCode === corps &&
          u.unitNo !== '148' &&
          u.hex !== null &&
          u.steps > 0
      )
    }
    if (!target || target.hex === null || target.steps <= 0) {
      throw new Error(`第 ${corps} 军缺少可承受初损的单位`)
    }
    target.steps -= 1
    if (target.steps === 0) target.hex = null
    next.log.push(`初损 · 第 ${corps} 军骰 ${roll}，${target.displayName} 损 1`)
    results.push({ corps, roll, loss: 1, unitId: target.id })
  }

  return { state: next, results }
}

export function resolvePlaInitialDamage(state: any, orderedUnitIds: string[], rolls: number[]) {
  // lobster-trace: hh.setup.cap
  const next = structuredClone(state)
  const cap = 4
  let totalLoss = 0
  let rollsUsed = 0
  const results: Array<{ unitId: string; roll: number; loss: number }> = []

  for (const unitId of orderedUnitIds) {
    if (totalLoss >= cap) break
    const u = next.units[unitId]
    if (!u || u.faction !== 'PLA' || u.hex === null || u.steps <= 0) {
      throw new Error(`${unitId} 不是在场的解放军可判定单位`)
    }
    if (rollsUsed >= rolls.length) throw new Error('解放军初损判定骰序列不足')
    const roll = rolls[rollsUsed++]
    if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new Error(`无效骰点: ${roll}`)
    if (roll === 1) {
      u.steps -= 1
      if (u.steps === 0) u.hex = null
      totalLoss += 1
      next.log.push(`初损 · ${u.displayName} 骰 1，损 1`)
      results.push({ unitId, roll, loss: 1 })
    } else {
      results.push({ unitId, roll, loss: 0 })
    }
  }

  return { state: next, totalLoss, rollsUsed, results }
}

export function applyTurnStartEvents(state: any) {
  // lobster-trace: hh.setup.replace
  const next = structuredClone(state)
  const triggered: string[] = []
  if (next.date?.days === '11-12日' && !next.events.duYumingReplaced) {
    const liuZhi = next.units[SCEN3_IDS.liuZhi]
    const duYuming = next.units[SCEN3_IDS.duYuming]
    if (!liuZhi || !duYuming || !liuZhi.hex) {
      throw new Error('杜聿明事件触发失败：刘峙不在场上')
    }
    duYuming.hex = liuZhi.hex
    liuZhi.hex = null
    next.events.duYumingReplaced = true
    next.events.mainForcePhobia = false
    next.log.push(`事件 · 11月11-12日杜聿明于 ${duYuming.hex} 替换刘峙，主力恐惧症失效`)
    triggered.push('du_yuming')
  }
  return { state: next, triggered }
}

export function resolve296Reinforcement(state: any, roll: number, catalog: any, targetHex = '2424', forts: Record<string, number> = {}) {
  // lobster-trace: hh.setup.reinforce
  const next = structuredClone(state)
  const id = SCEN3_IDS.div296
  if (!next.queue.reinforcement296.includes(id)) {
    return { state: next, entered: false, skipped: true }
  }
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new Error(`无效骰点: ${roll}`)
  const hex = catalog.hexes[targetHex]
  if (!hex || hex.impassable) throw new Error(`增援格 ${targetHex} 无效`)

  const occupants = (Object.values(next.units) as any[]).filter(u => u.hex === targetHex)
  if (occupants.some(u => u.faction === 'PLA')) {
    return { state: next, entered: false, reason: 'blocked' }
  }
  const unit = next.units[id]
  const mult = (forts[targetHex] ?? 0) > 0 ? 3 : 1
  const normalAfter =
    occupants.reduce((sum, u) => sum + (u.smallScale ? 0 : u.steps), 0) + (unit.smallScale ? 0 : unit.steps)
  if (normalAfter > 6 * mult) {
    return { state: next, entered: false, reason: 'blocked' }
  }

  if (roll >= 5) {
    unit.hex = targetHex
    next.queue.reinforcement296 = next.queue.reinforcement296.filter((x: string) => x !== id)
    next.log.push(`增援 · 第52军296师骰 ${roll}，于 ${targetHex} 入场`)
    return { state: next, entered: true }
  }
  next.log.push(`增援 · 第52军296师骰 ${roll}，未入场`)
  return { state: next, entered: false }
}
