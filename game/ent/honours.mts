// E22: Unit service history (tracked by unitId & formation at event time), shared battle credit, and 6 honour boards.

export function entBuildUnitService(branch: any, catalogUnits: any = {}, state: any = null) {
  // lobster-trace: hh.honours.service
  const facts = branch?.facts ?? []
  const records: Record<string, any> = {}
  const ensure = (id: string, fallbackFormation: string, side: string) => {
    if (!records[id]) {
      records[id] = {
        id,
        name: catalogUnits?.[id]?.name ?? state?.units?.[id]?.name ?? id,
        side,
        formationTimeline: [],
        lastFormation: fallbackFormation,
        marchEdges: 0,
        railEdges: 0,
        retreatEdges: 0,
        advanceEdges: 0,
        attackBattles: [],
        defenseBattles: [],
        favorableAttacks: 0,
        holds: 0,
        holdStreakByHex: {},
        maxHoldStreak: 0,
        losses: 0,
        townCaptures: [],
        majorEvents: [],
        missingEvidence: false,
        timeline: [],
      }
    }
    const rec = records[id]
    if (fallbackFormation && rec.formationTimeline.at(-1)?.formation !== fallbackFormation) {
      rec.formationTimeline.push({ formation: fallbackFormation })
    }
    rec.lastFormation = fallbackFormation || rec.lastFormation
    return rec
  }

  let legacyMissingDefenders = false
  for (const f of facts) {
    if (f.evidenceComplete === false) legacyMissingDefenders = true
    for (const p of f.paths ?? []) {
      const rec = ensure(p.id, p.formation, p.side)
      const edges = p.edges ?? Math.max(0, (p.path?.length ?? 1) - 1)
      if (p.kind === 'rail') rec.railEdges += edges
      else if (p.kind === 'retreat') rec.retreatEdges += edges
      else if (p.kind === 'advance') rec.advanceEdges += edges
      else rec.marchEdges += edges
      rec.timeline.push({ frameIndex: f.frameIndex, turn: f.turn, kind: p.kind, formation: p.formation, path: p.path })
    }
    if (f.fight) {
      const atkLoss = (f.unitLosses ?? []).filter((u: any) => u.side === f.fight.side).reduce((s: number, u: any) => s + u.lostSteps, 0)
      const defLoss = (f.unitLosses ?? []).filter((u: any) => u.side !== f.fight.side).reduce((s: number, u: any) => s + u.lostSteps, 0)
      const bid = f.fight.battleId
      for (const a of f.attackers ?? []) {
        const rec = ensure(a.id, a.formation, a.side)
        if (!rec.attackBattles.includes(bid)) {
          rec.attackBattles.push(bid)
          if (defLoss > atkLoss) rec.favorableAttacks += 1
          rec.timeline.push({ frameIndex: f.frameIndex, turn: f.turn, kind: 'attack', battleId: bid, hex: f.fight.hex, formation: a.formation })
        }
      }
      if (!f.defenders?.length) {
        legacyMissingDefenders = true
      } else {
        for (const d of f.defenders) {
          const rec = ensure(d.id, d.formation, d.side)
          if (!rec.defenseBattles.includes(bid)) {
            rec.defenseBattles.push(bid)
            const stayed = !f.unitLosses?.some((ul: any) => ul.id === d.id && ul.eliminated)
            if (stayed) {
              rec.holds += 1
              rec.holdStreakByHex[f.fight.hex] = (rec.holdStreakByHex[f.fight.hex] ?? 0) + 1
              rec.maxHoldStreak = Math.max(rec.maxHoldStreak, rec.holdStreakByHex[f.fight.hex])
            }
            rec.timeline.push({ frameIndex: f.frameIndex, turn: f.turn, kind: 'defend', battleId: bid, hex: f.fight.hex, formation: d.formation })
          }
        }
      }
    }
    for (const ul of f.unitLosses ?? []) {
      const rec = ensure(ul.id, ul.formation, ul.side)
      rec.losses += ul.lostSteps
      rec.timeline.push({ frameIndex: f.frameIndex, turn: f.turn, kind: 'loss', steps: ul.lostSteps, hex: ul.hex, formation: ul.formation })
    }
    for (const cc of f.controlChanges ?? []) {
      if (!cc.isTown) continue
      const captors = (f.paths ?? []).filter((p: any) => p.side === cc.to && p.path?.at(-1) === cc.hex)
      for (const c of captors) {
        const rec = ensure(c.id, c.formation, c.side)
        rec.townCaptures.push({ hex: cc.hex, name: cc.name, frameIndex: f.frameIndex, turn: f.turn })
      }
    }
  }

  for (const m of branch?.moments ?? []) {
    for (const uid of m.unitIds ?? []) {
      if (records[uid]) records[uid].majorEvents.push({ id: m.id, type: m.type, frameIndex: m.startFrame, title: m.title })
    }
  }

  if (legacyMissingDefenders) {
    for (const rec of Object.values(records) as any[]) rec.missingEvidence = true
  }
  return { records, legacyMissingDefenders }
}

export function entAggregateBattleCredits(branch: any) {
  // lobster-trace: hh.honours.credit
  // Each participant gets 1 participation record marked shared; global enemy loss is counted ONCE per battle.
  const facts = branch?.facts ?? []
  const byBattle: Record<string, any> = {}
  let currentId: string | null = null
  for (const f of facts) {
    if (f.fight?.battleId) {
      const bid = f.fight.battleId
      currentId = bid
      if (!byBattle[bid]) {
        byBattle[bid] = {
          battleId: bid,
          hex: f.fight.hex,
          side: f.fight.side,
          turn: f.turn,
          frameIndex: f.frameIndex,
          attackers: (f.attackers ?? []).map((a: any) => a.id),
          defenders: (f.defenders ?? []).map((d: any) => d.id),
          globalLoss: { PLA: 0, KMT: 0 },
          sharedCredit: (f.attackers?.length ?? 0) > 1,
        }
      }
    } else if (!['loss', 'retreat', 'advance'].includes(f.kind)) {
      currentId = null
    }
    if (currentId && byBattle[currentId]) {
      for (const ul of f.unitLosses ?? []) {
        byBattle[currentId].globalLoss[ul.side] += ul.lostSteps
      }
    }
  }
  const participations: Record<string, number> = {}
  let globalTotalLoss = 0
  for (const b of Object.values(byBattle) as any[]) {
    const enemy = b.side === 'PLA' ? 'KMT' : 'PLA'
    globalTotalLoss += b.globalLoss[enemy] ?? 0
    for (const uid of new Set([...b.attackers, ...b.defenders])) {
      participations[uid] = (participations[uid] ?? 0) + 1
    }
  }
  return { battles: Object.values(byBattle), participations, globalTotalLoss }
}

function entTopTies(rows: any[], valueKey: string) {
  // lobster-trace: hh.honours.rank
  const valid = rows.filter((r: any) => (r[valueKey] ?? 0) > 0)
  if (!valid.length) return []
  const maxVal = Math.max(...valid.map((r: any) => r[valueKey]))
  return valid
    .filter((r: any) => r[valueKey] === maxVal)
    .map((r: any) => ({
      id: r.id,
      name: r.name,
      side: r.side,
      formation: r.formation,
      value: r[valueKey],
      frameIndex: r.frameIndex ?? null,
    }))
}

export function entComputeHonourBoards(service: any, moments: any[] = []) {
  // lobster-trace: hh.honours.rank
  const list = Object.values(service?.records ?? {}) as any[]
  const unitRows = list.map((r: any) => ({
    id: r.id,
    name: r.name,
    side: r.side,
    formation: r.lastFormation,
    favorableAttacks: r.favorableAttacks ?? 0,
    holds: r.holds ?? 0,
    marchEdges: r.marchEdges ?? 0,
    maxHoldStreak: r.maxHoldStreak ?? 0,
    losses: r.losses ?? 0,
    frameIndex: r.timeline?.[0]?.frameIndex ?? null,
  }))
  const corpMap = new Map<string, any>()
  for (const r of list) {
    const key = r.side + ':' + (r.lastFormation || '直属')
    if (!corpMap.has(key)) corpMap.set(key, { id: key, name: r.lastFormation || '直属', side: r.side, formation: r.lastFormation || '直属', majorCount: 0, frameIndex: null })
    const c = corpMap.get(key)!
    c.majorCount += r.majorEvents?.length ?? 0
    if (c.frameIndex === null && r.majorEvents?.[0]) c.frameIndex = r.majorEvents[0].frameIndex
  }
  for (const m of moments) {
    if (m.formation && m.side) {
      const key = m.side + ':' + m.formation
      if (corpMap.has(key)) {
        const c = corpMap.get(key)!
        if (c.majorCount === 0) c.majorCount += 1
        if (c.frameIndex === null) c.frameIndex = m.startFrame
      }
    }
  }
  return {
    offense: entTopTies(unitRows, 'favorableAttacks'),
    defense: entTopTies(unitRows, 'holds'),
    mobility: entTopTies(unitRows, 'marchEdges'),
    holding: entTopTies(unitRows, 'maxHoldStreak'),
    meritCorps: entTopTies([...corpMap.values()], 'majorCount'),
    heavyLoss: entTopTies(unitRows, 'losses'),
  }
}
