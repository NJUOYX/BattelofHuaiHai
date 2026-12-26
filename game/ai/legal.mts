// Read-only legal command enumeration reusing engine rules without DOM scraping (A1, A2).

export function legalMoves(game: any, state: any, faction: string, maxDestPerUnit = 12) {
  // lobster-trace: hh.ai.legal
  if (game.side(state) !== faction || state.combat || state.phase === 4 || state.pending || state.outcome) return []
  const out: any[] = []
  for (const u of game.list(state)) {
    if (!u.hex || u.side !== faction || u.done || u.walked > 0) continue
    try { game.eligible(state, u, 'move') } catch { continue }
    if (state.moving && state.moving !== u.id) continue
    const useSlow = !!(state.options?.fullRules && (u.isolated || ((u.fatigue ?? 0) >= (u.quality ?? 0) && !u.perpetual)))
    const routes = game.routes(state, u.id, false, useSlow)
    const entries = Object.values(routes) as any[]
    if (!entries.length) continue
    entries.sort((a, b) => a.dice - b.dice || a.cost - b.cost || String(a.h).localeCompare(String(b.h)))
    for (const r of entries.slice(0, maxDestPerUnit)) {
      out.push({ type: 'move', id: u.id, path: r.path, dest: r.h, cost: r.cost, dice: r.dice, slow: useSlow, version: state.rev })
    }
  }
  return out
}

export function legalAttacks(game: any, state: any, faction: string, maxPerHex = 8) {
  // lobster-trace: hh.ai.legal
  // lobster-trace: hh.ai.formation
  if (game.side(state) !== faction || state.phase === 6 || state.pending || state.outcome) return []
  const map = game.selectHex(state, '2310') ? null : null
  void map
  const allOn = game.list(state).filter((u: any) => u.hex)
  const foeHexes = [...new Set(allOn.filter((u: any) => u.side !== faction).map((u: any) => u.hex))] as string[]
  const canFight = (u: any) => {
    try {
      const checkState = state.combat ? state : { ...state, combat: true }
      game.eligible(checkState, u, 'attack')
      return true
    } catch {
      return false
    }
  }
  const out: any[] = []
  for (const to of foeHexes) {
    const info = game.selectHex(state, to)
    const neighbors = new Set(Object.values(info.hex.n) as string[])
    const attackers = allOn.filter((u: any) => u.side === faction && neighbors.has(u.hex) && canFight(u))
    if (!attackers.length) continue
    const combos: any[][] = []
    // Full group
    combos.push(attackers)
    // Single-formation subsets (keeps coordination clean and reserves other formations)
    const byForm = new Map<string, any[]>()
    for (const u of attackers) {
      const fk = u.independent ? u.id : u.formation
      if (!byForm.has(fk)) byForm.set(fk, [])
      byForm.get(fk)!.push(u)
    }
    for (const group of byForm.values()) if (group.length < attackers.length) combos.push(group)
    // Individual strong attackers (useful for 1-vs-1 comparisons like 2809->2810)
    for (const u of attackers) {
      if (combos.length >= maxPerHex * 2) break
      if (game.stat(u, 'attack') >= 2) combos.push([u])
    }
    const seen = new Set<string>()
    let kept = 0
    for (const group of combos) {
      if (kept >= maxPerHex) break
      const ids = group.map(u => u.id).sort()
      const key = ids.join(',')
      if (seen.has(key)) continue
      seen.add(key)
      try {
        const probeState = state.combat ? state : { ...state, combat: true }
        const r = game.odds(probeState, ids, to, {}, {})
        const supports = game.supporters(probeState, ids, to).map((u: any) => u.id)
        const armor = r.eligibleArmor ?? []
        const canAir = faction === 'KMT' && state.air >= 2
        out.push({
          type: 'attack',
          ids,
          to,
          armor: armor.slice(0, 1),
          support: supports.slice(0, 2),
          air: false,
          canAir,
          formations: [...new Set(group.map(u => u.independent ? u.id : u.formation))],
          version: state.rev,
        })
        kept++
      } catch {
        continue
      }
    }
  }
  return out
}

export function legalField(game: any, state: any, faction: string) {
  // lobster-trace: hh.ai.legal
  if (game.side(state) !== faction || state.pending || state.outcome) return []
  const out: any[] = []
  for (const u of game.list(state)) {
    if (!u.hex || u.side !== faction || u.done || u.walked > 0) continue
    if (u.status > 0 && !u.isolated && !state.broken.includes(u.formation)) {
      const foe = faction === 'PLA' ? 'KMT' : 'PLA'
      if (!game.zoc(state, foe).has(u.hex)) {
        out.push({ type: 'rest', id: u.id, version: state.rev })
      }
    }
    for (const opt of game.field.options(state, u)) {
      if (opt.type === 'politics' || opt.type === 'sweep' || opt.type === 'build') {
        out.push({ type: opt.type, id: u.id, to: opt.to, version: state.rev })
      }
    }
  }
  return out
}

export function legalLogistics(game: any, state: any) {
  // lobster-trace: hh.ai.setup
  if (state.phase !== 1 || state.pending || state.outcome) return []
  const out: any[] = []
  const on = game.list(state).filter((u: any) => u.hex && u.side === 'KMT')
  if (state.air >= 1) {
    for (const f of Object.keys(state.supplyMax ?? {})) {
      const hq = on.find((u: any) => u.type === 'hq' && u.formation === f)
      if (!hq) continue
      const cur = state.supply[f] ?? 0
      const maxVal = state.supplyMax[f] ?? 0
      if (cur >= maxVal) continue
      const cost = game.zoc(state, 'PLA').has(hq.hex) ? 2 : 1
      if (state.air < cost) continue
      out.push({ type: 'airdrop', formation: f, cost, currentSupply: cur, version: state.rev })
    }
  }
  return out
}

export function legalReinforce(game: any, state: any, faction: string) {
  // lobster-trace: hh.ai.setup
  if (state.phase !== 2 || state.pending || state.outcome) return []
  const out: any[] = []
  if (faction === 'KMT') {
    const occ = game.at(state, '2424')
    const blocked = occ.some((u: any) => u.side === 'PLA')
    if (!blocked) {
      for (const qid of state.queue?.bengbu ?? []) {
        const u = state.units[qid]
        if (!u || u.hex) continue
        const stackNormal = occ.reduce((n: number, x: any) => n + (x.small ? 0 : x.steps), 0) + (u.small ? 0 : u.steps)
        const stackSmall = occ.filter((x: any) => x.small).length + (u.small ? 1 : 0)
        const mult = state.forts?.['2424'] ? 3 : 1
        if (stackNormal <= 6 * mult && stackSmall <= 3 * mult) {
          out.push({ type: 'reinforce', id: qid, version: state.rev })
        }
      }
    }
    return out
  }
  // PLA reinforcements & repairs
  if ((state.replacements ?? 0) >= 2) {
    for (const u of game.list(state)) {
      if (u.hex && u.side === 'PLA' && u.type === 'infantry' && u.steps < u.maxSteps) {
        out.push({ type: 'repair', id: u.id, version: state.rev })
      }
    }
  }
  for (const u of game.list(state)) {
    if (u.type === 'militia' && !u.hex && (u.returnTurn ? u.returnTurn <= state.turn : u.steps === 0 && (state.replacements ?? 0) >= 1)) {
      const src = ['0002', '0601', '2201', '3401', '0012'].find(h => game.field.canReturn(state, u, h))
      if (src) out.push({ type: 'rebuild', id: u.id, to: src, version: state.rev })
    }
  }
  return out
}

export function legalOpening(game: any, state: any, faction: string) {
  // lobster-trace: hh.ai.setup
  if (!state.opening) return []
  const o = state.opening
  if (o.stage === 'damage' && faction === 'KMT') {
    const code = o.due[0]
    return game.list(state)
      .filter((u: any) => game.setup.eligible(u, code))
      .map((u: any) => ({ type: 'assign', id: u.id, version: state.rev }))
  }
  if (o.stage === faction) {
    if (faction === 'PLA' && Object.keys(state.control ?? {}).length !== 15) return []
    return [{ type: 'seal', version: state.rev }]
  }
  return []
}

export function legalPending(state: any, faction: string) {
  // lobster-trace: hh.ai.pending
  const p = state.pending
  if (!p || p.side !== faction) return []
  if (p.kind === 'defend') return [{ type: 'defend', version: state.rev }]
  if (!Array.isArray(p.options) || !p.options.length) return []
  return p.options.map((v: string) => ({ type: 'choose', value: v, version: state.rev }))
}
