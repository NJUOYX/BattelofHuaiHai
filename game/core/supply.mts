// Pure logistics, air-point, supply-line, isolation, airdrop, and reinforcement-hex module (WH).

export function resetAirPoints(state: any, rolls: number[], options: any = {}) {
  // lobster-trace: hh.supply.air
  const isDec = state.date?.month === '12月' || state.date?.month === '十二月'
  const baseCount = isDec ? 1 : 2
  const needed = options.xuzhouCaptured ? baseCount + 1 : baseCount
  if (!Array.isArray(rolls) || rolls.length < needed) {
    throw new Error(`空军点数重置需要 ${needed} 枚骰点`)
  }
  const used = rolls.slice(0, needed)
  for (const d of used) {
    if (!Number.isInteger(d) || d < 1 || d > 6) throw new Error(`无效骰点: ${d}`)
  }
  let sum: number
  if (options.xuzhouCaptured) {
    const sorted = [...used].sort((a, b) => a - b)
    sorted.pop()
    sum = sorted.reduce((a, b) => a + b, 0)
  } else {
    sum = used.reduce((a, b) => a + b, 0)
  }
  return { ...structuredClone(state), air: Math.min(12, sum), rollsUsed: used }
}

export function hasSupplyLine(map: Record<string, any>, fromHex: string, toHex: string, blockedHexes: Set<string>, maxDistance = Infinity) {
  // lobster-trace: hh.supply.route
  if (!map[fromHex] || !map[toHex] || map[fromHex].impassable || map[toHex].impassable) {
    return { connected: false, distance: Infinity, path: [] as string[] }
  }
  if (fromHex === toHex) return { connected: true, distance: 0, path: [fromHex] }

  // Rule 6.13: endpoints (fromHex and toHex) are exempt from blockedHexes; only intermediate hexes are blocked.
  const queue: Array<{ hex: string; path: string[] }> = [{ hex: fromHex, path: [fromHex] }]
  const visited = new Set<string>([fromHex])
  while (queue.length) {
    const cur = queue.shift()!
    const dist = cur.path.length - 1
    if (dist >= maxDistance) continue
    for (const nextHex of Object.values(map[cur.hex].neighbors ?? {}) as string[]) {
      if (visited.has(nextHex) || !map[nextHex] || map[nextHex].impassable) continue
      if (nextHex === toHex) {
        return { connected: true, distance: dist + 1, path: [...cur.path, nextHex] }
      }
      if (blockedHexes.has(nextHex)) continue
      visited.add(nextHex)
      queue.push({ hex: nextHex, path: [...cur.path, nextHex] })
    }
  }
  return { connected: false, distance: Infinity, path: [] as string[] }
}

export function plaSupplySources(map: Record<string, any>) {
  // lobster-trace: hh.supply.pla
  const sources = new Set<string>()
  for (const h of Object.values(map)) {
    if (h.impassable) continue
    // Red boundary segments on resources/map.jpg. White edges and lake cells do not supply.
    if ((h.col === 0 && h.row >= 2 && h.row <= 18) ||
        (h.row === 1 && ((h.col >= 4 && h.col <= 16) || (h.col >= 20 && h.col <= 23) ||
                         (h.col >= 31 && h.col <= 43)))) {
      sources.add(h.id)
    }
  }
  return sources
}

export function kmtActiveSupplySources(map: Record<string, any>, state: any, plaZoc: Set<string> = new Set(), plaUnitHexes: Set<string> = new Set()) {
  // lobster-trace: hh.supply.kmt
  const base = ['2424', '2016', '4117']
  const active = new Set<string>()
  const queue: string[] = []
  for (const id of base) {
    if (!map[id]) continue
    const control = state.control?.[id] ?? 'KMT'
    if (control === 'PLA' || plaUnitHexes.has(id) || plaZoc.has(id)) continue
    active.add(id)
    queue.push(id)
  }
  while (queue.length) {
    const cur = queue.shift()!
    const h = map[cur]
    for (const dir of h.railways ?? []) {
      const nextHex = h.neighbors?.[dir]
      if (!nextHex || active.has(nextHex) || !map[nextHex] || map[nextHex].impassable) continue
      const control = state.control?.[nextHex] ?? 'KMT'
      if (control === 'PLA' || plaUnitHexes.has(nextHex) || plaZoc.has(nextHex)) continue
      active.add(nextHex)
      queue.push(nextHex)
    }
  }
  return active
}

export function checkPlaSupply(map: Record<string, any>, state: any, options: any = {}) {
  // lobster-trace: hh.supply.pla
  const next = structuredClone(state)
  const blocked: Set<string> = options.blockedHexes ?? new Set()
  const sources: Set<string> = options.sources ?? plaSupplySources(map)
  const hqs: Record<string, any> = {}
  for (const u of Object.values(next.units) as any[]) {
    if (u.faction === 'PLA' && u.unitType === 'hq' && u.hex) hqs[u.formation] = u
  }

  const hqSupplied: Record<string, boolean> = {}
  for (const [formation, hq] of Object.entries(hqs)) {
    hqSupplied[formation] = [...sources].some(src => hasSupplyLine(map, hq.hex, src, blocked).connected)
  }

  for (const u of Object.values(next.units) as any[]) {
    if (u.faction !== 'PLA' || !u.hex) continue
    if (u.unitType === 'militia') {
      u.isolated = false
      continue
    }
    if (u.unitType === 'hq') {
      u.isolated = !hqSupplied[u.formation]
      continue
    }
    const hq = hqs[u.formation]
    if (!hq) {
      // Independent PLA units only need a route to a supply source (6.22)
      u.isolated = ![...sources].some(src => hasSupplyLine(map, u.hex, src, blocked).connected)
    } else {
      const range = hq.cmdRange ?? 3
      u.isolated = !(hqSupplied[u.formation] && hasSupplyLine(map, u.hex, hq.hex, blocked, range).connected)
    }
  }
  return next
}

export function checkKmtSupply(map: Record<string, any>, state: any, options: any = {}) {
  // lobster-trace: hh.supply.kmt
  const next = structuredClone(state)
  const blocked: Set<string> = options.blockedHexes ?? new Set()
  const hqs: Record<string, any> = {}
  const suppliedHqs: any[] = []

  for (const u of Object.values(next.units) as any[]) {
    if (u.faction === 'KMT' && u.unitType === 'hq' && u.hex) hqs[u.formation] = u
  }

  for (const [formation, hq] of Object.entries(hqs)) {
    const current = next.supply?.[formation] ?? 0
    if (current > 0) {
      next.supply[formation] = current - 1
      hq.isolated = false
      suppliedHqs.push(hq)
    } else {
      hq.isolated = true
    }
  }

  for (const u of Object.values(next.units) as any[]) {
    if (u.faction !== 'KMT' || !u.hex || u.unitType === 'hq') continue
    if (u.formation === '徐州剿总') {
      const linked = suppliedHqs.some(hq => hasSupplyLine(map, u.hex, hq.hex, blocked, hq.cmdRange ?? 3).connected)
      u.isolated = !linked
      continue
    }
    const hq = hqs[u.formation]
    if (!hq || hq.isolated) {
      u.isolated = true
      continue
    }
    const range = hq.cmdRange ?? 3
    u.isolated = !hasSupplyLine(map, u.hex, hq.hex, blocked, range).connected
  }
  return next
}

export function resolveAirdropSupply(state: any, formation: string, roll: number, options: any = {}) {
  // lobster-trace: hh.supply.drop
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new Error(`无效骰点: ${roll}`)
  const cost = options.inEnemyZoc ? 2 : 1
  if ((state.air ?? 0) < cost) throw new Error(`空军点数不足：需 ${cost}，当前 ${state.air ?? 0}`)
  const next = structuredClone(state)
  next.air -= cost
  let maxVal = next.supplyMax?.[formation] ?? 0
  if (formation === '徐州剿总' && options.hqLeftXuzhou) {
    maxVal = Math.min(maxVal, 9)
  }
  if (roll === 6) {
    next.supply[formation] = Math.min(maxVal, (next.supply[formation] ?? 0) + 1)
    return { state: next, cost, success: true }
  }
  return { state: next, cost, success: false }
}

export function canPlaceReinforcement(map: Record<string, any>, state: any, unit: any, targetHex: string, options: any = {}) {
  // lobster-trace: hh.supply.block
  const h = map[targetHex]
  if (!h || h.impassable) return { allowed: false, reason: 'impassable' }
  const occupants = (Object.values(state.units ?? {}) as any[]).filter(u => u.hex === targetHex)
  if (occupants.some(u => u.faction !== unit.faction)) {
    return { allowed: false, reason: 'enemy_occupied' }
  }
  const mult = unit.faction === 'KMT' && (state.forts?.[targetHex] ?? 0) > 0 ? 3 : 1
  const normalAfter = occupants.reduce((sum, u) => sum + (u.smallScale ? 0 : u.steps ?? 0), 0) + (unit.smallScale ? 0 : unit.steps ?? 0)
  const smallAfter = occupants.filter(u => u.smallScale).length + (unit.smallScale ? 1 : 0)
  if (normalAfter > 6 * mult || smallAfter > 3 * mult) {
    return { allowed: false, reason: 'stack_limit' }
  }
  // Rule 3.31: enemy ZOC alone does NOT block reinforcement placement.
  void options
  return { allowed: true }
}
