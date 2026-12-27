// AI session ownership, public whitelist view, tokens, fingerprints, and isolated CPU storage (A1, A3).

export const AI_STRATEGY_VERSION = 'hh-ai-1.1.0'
export const CPU_SAVE_SLOT = 'huaihai.cpu.scen3.v1'

export function createSessionState(mode: 'human' | 'cpu', humanSeat: string, gameId: string) {
  // lobster-trace: hh.ai.owner
  // lobster-trace: hh.ai.resume
  return {
    mode,
    humanSeat,
    gameId,
    sessionRev: 0,
    paused: false,
    speed: 'normal',
    autoFollow: true,
    difficulty: 'standard',
    strategyVersion: AI_STRATEGY_VERSION,
    sharedDone: { KMT: false, PLA: false },
    lastReason: null as any,
  }
}

export function resolveOwner(game: any, state: any, session: any) {
  // lobster-trace: hh.ai.owner
  if (!state || state.outcome) return 'finished'
  if (state.pending) return state.pending.side
  if (state.opening) return state.opening.stage === 'PLA' ? 'PLA' : 'KMT'
  const actSide = game.side(state)
  if (actSide) return actSide
  if (state.phase === 1) return 'KMT'
  if (state.phase === 2) {
    if (!session?.sharedDone?.KMT) return 'KMT'
    if (!session?.sharedDone?.PLA) return 'PLA'
    return 'system'
  }
  return 'system'
}

export function makeToken(session: any, state: any, jobId: number) {
  // lobster-trace: hh.ai.legal
  return {
    gameId: String(session.gameId),
    rev: Number(state.rev),
    sessionRev: Number(session.sessionRev ?? 0),
    jobId: Number(jobId),
  }
}

export function checkToken(proposed: any, current: any) {
  // lobster-trace: hh.ai.legal
  // lobster-trace: hh.ai.session
  if (!proposed || !current) return false
  return proposed.gameId === current.gameId &&
    proposed.rev === current.rev &&
    proposed.sessionRev === current.sessionRev &&
    proposed.jobId === current.jobId
}

export function canSubmit(game: any, state: any, session: any, actor: string, command: any) {
  // lobster-trace: hh.ai.legal
  // lobster-trace: hh.ai.owner
  if (!command || typeof command !== 'object' || command.version !== state.rev) return false
  const owner = resolveOwner(game, state, session)
  if (owner === 'finished' || owner !== actor) return false
  if (actor !== 'system' && ['undo', 'cancel', 'reset', 'toggleOption', 'order'].includes(command.type)) return false
  if (command.type === 'next' && state.phase === 2 && actor !== 'system') return false
  if (state.phase === 4 && command.type === 'move') return false
  return true
}

export function publicView(state: any) {
  // lobster-trace: hh.ai.fair
  const units: Record<string, any> = {}
  for (const [id, u] of Object.entries(state.units ?? {}) as Array<[string, any]>) {
    units[id] = {
      id: u.id, name: u.name, side: u.side, formation: u.formation, independent: !!u.independent,
      parentCode: u.parentCode, type: u.type, small: !!u.small, mode: u.mode,
      hex: u.hex, steps: u.steps, maxSteps: u.maxSteps,
      attack: u.attack, defense: u.defense, support: u.support, range: u.range,
      quality: u.quality, move: u.move, mp: u.mp, status: u.status,
      done: !!u.done, walked: u.walked ?? 0, spent: !!u.spent, isolated: !!u.isolated,
      fatigue: u.fatigue ?? 0, perpetual: !!u.perpetual, returnTurn: u.returnTurn,
    }
  }
  return {
    schema: state.schema,
    scenarioId: state.scenarioId,
    turn: state.turn,
    maxTurns: state.maxTurns,
    date: structuredClone(state.date),
    phase: state.phase,
    rev: state.rev,
    air: state.air,
    replacements: state.replacements,
    rail: state.rail,
    vp: structuredClone(state.vp),
    liquidation: state.liquidation,
    supplyMax: structuredClone(state.supplyMax),
    supply: structuredClone(state.supply),
    options: structuredClone(state.options),
    events: structuredClone(state.events),
    queue: structuredClone(state.queue),
    combat: !!state.combat,
    moving: state.moving,
    block: state.block ?? null,
    breakoutHexes: [...(state.breakoutHexes??[])],
    formations: [...(state.formations ?? [])],
    control: structuredClone(state.control),
    forts: structuredClone(state.forts),
    pending: structuredClone(state.pending),
    battle: state.battle ? { to: state.battle.to, side: state.battle.side, attackers: [...(state.battle.attackers ?? [])], defenders: [...(state.battle.defenders ?? [])] } : null,
    opening: structuredClone(state.opening ?? null),
    outcome: structuredClone(state.outcome ?? null),
    ledger: structuredClone(state.ledger ?? []),
    formationLosses: structuredClone(state.formationLosses ?? {}),
    surroundedSince: structuredClone(state.surroundedSince ?? {}),
    siegeTriggers: structuredClone(state.siegeTriggers ?? []),
    broken: [...(state.broken ?? [])],
    transportUsed: !!state.transportUsed,
    tempSupplied: [...(state.tempSupplied ?? [])],
    units,
  }
}

export function stateFingerprint(state: any) {
  // lobster-trace: hh.ai.progress
  const us = Object.keys(state.units ?? {}).sort().map(id => {
    const u = state.units[id]
    return [id, u.hex, u.steps, u.status, u.mp, u.done ? 1 : 0, u.spent ? 1 : 0, u.isolated ? 1 : 0, u.mode ?? ''].join(':')
  }).join('|')
  return JSON.stringify([
    state.turn, state.phase, state.combat ? 1 : 0, state.air, state.replacements, state.rail,
    state.liquidation, state.vp?.PLA ?? 0, state.vp?.KMT ?? 0,
    state.formations ?? [], state.pending ?? null, state.opening ?? null,
    Object.keys(state.control ?? {}).sort().map(h => h + ':' + state.control[h]),
    Object.keys(state.forts ?? {}).sort().map(h => h + ':' + state.forts[h]),
    state.queue?.bengbu ?? [], state.queue?.reinforcement296 ?? [],
    us,
  ])
}

export function createCpuEnvelope(state: any, session: any) {
  // lobster-trace: hh.ai.resume
  return JSON.stringify({
    format: CPU_SAVE_SLOT,
    strategyVersion: AI_STRATEGY_VERSION,
    rulesVersion: state?.rules ?? 'HH-0.1-SCEN3',
    scenarioId: state?.scenarioId ?? 'scen_3',
    gameId: String(session.gameId),
    mode: session.mode,
    humanSeat: session.humanSeat,
    sessionRev: Number(session.sessionRev ?? 0),
    paused: !!session.paused,
    speed: session.speed ?? 'normal',
    autoFollow: session.autoFollow !== false,
    difficulty: session.difficulty ?? 'standard',
    sharedDone: structuredClone(session.sharedDone ?? { KMT: false, PLA: false }),
    lastReason: structuredClone(session.lastReason ?? null),
    state,
  })
}

export function parseCpuEnvelope(raw: string, game: any) {
  // lobster-trace: hh.ai.resume
  let env: any
  try { env = JSON.parse(raw) } catch { throw Error('人机存档 JSON 损坏') }
  if (!env || env.format !== CPU_SAVE_SLOT || env.scenarioId !== game.scenarioId) {
    throw Error('人机存档格式或剧本不兼容')
  }
  if (!['PLA', 'KMT'].includes(env.humanSeat) || env.mode !== 'cpu') {
    throw Error('人机存档控制者字段无效')
  }
  const state = game.restore(JSON.stringify(env.state))
  return {
    strategyVersion: String(env.strategyVersion ?? ''),
    state,
    session: {
      mode: 'cpu' as const,
      humanSeat: env.humanSeat,
      gameId: String(env.gameId ?? 'cpu'),
      sessionRev: Number.isSafeInteger(env.sessionRev) && env.sessionRev >= 0 ? env.sessionRev : 0,
      paused: true,
      speed: env.speed === 'slow' ? 'slow' : env.speed === 'fast' ? 'fast' : 'normal',
      autoFollow: env.autoFollow !== false,
      difficulty: ['easy', 'standard', 'hard'].includes(env.difficulty) ? env.difficulty : 'standard',
      strategyVersion: String(env.strategyVersion ?? ''),
      sharedDone: { KMT: !!env.sharedDone?.KMT, PLA: !!env.sharedDone?.PLA },
      lastReason: env.lastReason ?? null,
    },
  }
}

export function createCpuStorage(db: any, game: any, slot = CPU_SAVE_SLOT) {
  // lobster-trace: hh.ai.resume
  return {
    slot,
    save(state: any, session: any) {
      try {
        const raw = createCpuEnvelope(state, session)
        db.setItem(slot, raw)
        return true
      } catch {
        return false
      }
    },
    load() {
      const raw = db.getItem(slot)
      return raw === null ? null : parseCpuEnvelope(raw, game)
    },
  }
}
