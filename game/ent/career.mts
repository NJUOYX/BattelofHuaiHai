// E21: Versioned 6x2 rating configs, career stats, idempotent atomic endgame registration, and safe profile import/export.

const ENT_PROFILE_KEY = 'huaihai.ent.profile.v1'
const ENT_RATING_VERSION = '1.0.0'
const ENT_PROFILE_SCHEMA = 1

function entBuildRatingConfigs() {
  // lobster-trace: hh.career.grade
  const base = (vpMax: number, lossMax: number, townMax: number, weights: number[]) => ({
    version: ENT_RATING_VERSION,
    thresholds: { S: 85, A: 70, B: 55, C: 40 },
    dimensions: [
      { key: 'strategy', label: '战略目标', direction: 'higher', min: -Math.max(2, Math.floor(vpMax / 2)), max: vpMax, weight: weights[0], source: 'vp_diff' },
      { key: 'efficiency', label: '作战效率', direction: 'higher', min: 0, max: 3, weight: weights[1], source: 'loss_ratio' },
      { key: 'preservation', label: '兵力保存', direction: 'lower', min: 0, max: lossMax, weight: weights[2], source: 'own_loss' },
      { key: 'control', label: '战场控制', direction: 'higher', min: 0, max: townMax, weight: weights[3], source: 'towns_held' },
      { key: 'logistics', label: '后勤保障', direction: 'lower', min: 0, max: 6, weight: weights[4], source: 'supply_cuts' },
    ],
  })
  const cfg: Record<string, any> = {
    scen_1: { PLA: base(12, 18, 8, [0.3, 0.25, 0.15, 0.2, 0.1]), KMT: base(6, 22, 10, [0.25, 0.2, 0.2, 0.25, 0.1]) },
    scen_2: { PLA: base(18, 24, 10, [0.3, 0.25, 0.15, 0.2, 0.1]), KMT: base(6, 26, 10, [0.25, 0.2, 0.2, 0.25, 0.1]) },
    scen_3: { PLA: base(10, 14, 6, [0.3, 0.25, 0.15, 0.2, 0.1]), KMT: base(10, 18, 8, [0.25, 0.2, 0.2, 0.25, 0.1]) },
    scen_4: { PLA: base(20, 26, 12, [0.3, 0.25, 0.15, 0.2, 0.1]), KMT: base(8, 28, 12, [0.25, 0.2, 0.2, 0.25, 0.1]) },
    scen_5: { PLA: base(22, 32, 14, [0.3, 0.25, 0.15, 0.2, 0.1]), KMT: base(10, 36, 14, [0.25, 0.2, 0.2, 0.25, 0.1]) },
    scen_6: { PLA: base(26, 40, 16, [0.3, 0.25, 0.15, 0.2, 0.1]), KMT: base(12, 42, 16, [0.25, 0.2, 0.2, 0.25, 0.1]) },
  }
  return cfg
}

const ENT_RATING_CONFIGS = entBuildRatingConfigs()

export function entRatingConfigs() {
  // lobster-trace: hh.career.grade
  return ENT_RATING_CONFIGS
}

function entScaleDimension(dim: any, raw: number | null) {
  // lobster-trace: hh.career.grade
  if (raw === null || !Number.isFinite(raw)) return null
  const span = Math.max(1e-9, dim.max - dim.min)
  let ratio = (raw - dim.min) / span
  ratio = Math.max(0, Math.min(1, ratio))
  if (dim.direction === 'lower') ratio = 1 - ratio
  return Math.round(ratio * 10000) / 100
}

export function entEvaluateGrade(scenarioId: string, side: string, branch: any, state: any, map?: any) {
  // lobster-trace: hh.career.grade
  const cfg = ENT_RATING_CONFIGS[scenarioId]?.[side] ?? ENT_RATING_CONFIGS.scen_3[side]
  const enemy = side === 'PLA' ? 'KMT' : 'PLA'
  const facts = branch?.facts ?? []
  const legacy = !!branch?.legacy
  const incomplete = legacy || facts.length === 0

  let ownLoss = 0, enemyLoss = 0, supplyCuts = 0
  for (const f of facts) {
    for (const ul of f.unitLosses ?? []) {
      if (ul.side === side) ownLoss += ul.lostSteps
      else enemyLoss += ul.lostSteps
    }
  }
  for (const m of branch?.moments ?? []) {
    if (m.type === 'supply_cut' && m.side === side) supplyCuts += 1
  }
  const townsHeld = map
    ? Object.keys(map).filter((h: string) => map[h]?.town && (state?.control?.[h] ?? 'KMT') === side).length
    : null
  const vpDiff = state?.vp ? (state.vp[side] ?? 0) - (state.vp[enemy] ?? 0) : null
  const rawMap: Record<string, number | null> = {
    strategy: vpDiff,
    efficiency: incomplete ? null : (enemyLoss / Math.max(1, ownLoss)),
    preservation: incomplete ? null : ownLoss,
    control: townsHeld,
    logistics: incomplete ? null : supplyCuts,
  }
  const breakdown = cfg.dimensions.map((d: any) => {
    const raw = rawMap[d.key] ?? null
    const score = entScaleDimension(d, raw)
    return {
      key: d.key,
      label: d.label,
      direction: d.direction,
      min: d.min,
      max: d.max,
      weight: d.weight,
      source: d.source,
      raw,
      score,
    }
  })
  const allPresent = breakdown.every((b: any) => b.score !== null)
  const total = allPresent
    ? Math.round(breakdown.reduce((acc: number, b: any) => acc + b.score * b.weight, 0))
    : null
  let grade: string | null = null
  if (total !== null) {
    if (total >= cfg.thresholds.S) grade = 'S'
    else if (total >= cfg.thresholds.A) grade = 'A'
    else if (total >= cfg.thresholds.B) grade = 'B'
    else if (total >= cfg.thresholds.C) grade = 'C'
    else grade = 'D'
  }
  return {
    ratingVersion: cfg.version,
    scenarioId,
    side,
    outcome: state?.outcome ? { winner: state.outcome.winner, reason: state.outcome.reason, clause: state.outcome.clause } : null,
    incomplete,
    total,
    grade,
    breakdown,
  }
}

export function entEmptyProfile() {
  // lobster-trace: hh.career.port
  return {
    profileSchemaVersion: ENT_PROFILE_SCHEMA,
    playerName: '指挥官',
    records: {},
    medals: {},
    counters: { battles: 0, wins: 0, scenariosPlayed: [], wonSides: [] },
    registrations: {},
  }
}

export function entLoadProfile(store: any) {
  // lobster-trace: hh.career.once
  try {
    const raw = store?.getItem?.(ENT_PROFILE_KEY)
    if (!raw) return entEmptyProfile()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || parsed.profileSchemaVersion !== ENT_PROFILE_SCHEMA) {
      return entEmptyProfile()
    }
    return {
      ...entEmptyProfile(),
      ...parsed,
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      medals: parsed.medals && typeof parsed.medals === 'object' ? parsed.medals : {},
      counters: { battles: 0, wins: 0, scenariosPlayed: [], wonSides: [], ...(parsed.counters ?? {}) },
      registrations: parsed.registrations && typeof parsed.registrations === 'object' ? parsed.registrations : {},
    }
  } catch {
    return entEmptyProfile()
  }
}

export function entRegisterEndgame(store: any, payload: any) {
  // lobster-trace: hh.career.once
  // Atomic validate-then-commit, idempotent per matchId:seat. Never count imported share replays or CPU seats.
  if (!payload || !payload.outcome) return { ok: false, skipped: true, reason: 'no_outcome' }
  if (payload.source === 'import' || payload.isShareReplay) return { ok: false, skipped: true, reason: 'external_replay' }
  if (payload.seatType === 'cpu' || payload.seatType === 'spectator') return { ok: false, skipped: true, reason: 'non_human' }
  const matchId = String(payload.matchId ?? '')
  const seat = payload.seat === 'KMT' ? 'KMT' : 'PLA'
  if (!matchId) return { ok: false, skipped: true, reason: 'missing_match_id' }

  const regKey = matchId + ':' + seat
  const current = entLoadProfile(store)
  if (current.records[regKey]) {
    return { ok: true, duplicate: true, regKey, profile: current }
  }
  const winner = payload.outcome.winner
  const result = winner === 'DRAW' ? 'draw' : winner === seat ? 'win' : 'loss'
  const record = {
    regKey,
    matchId,
    seat,
    playerId: payload.playerId ?? 'local',
    scenarioId: payload.scenarioId ?? 'scen_3',
    difficulty: payload.difficulty ?? 'human',
    mode: payload.mode ?? 'human',
    result,
    reason: payload.outcome.reason ?? '',
    vp: payload.vp ? { PLA: payload.vp.PLA ?? 0, KMT: payload.vp.KMT ?? 0 } : null,
    grade: payload.grade ?? null,
    gradeScore: payload.gradeScore ?? null,
    ratingVersion: payload.ratingVersion ?? ENT_RATING_VERSION,
    maxEncirclement: payload.maxEncirclement ?? 0,
    maxSingleBattleLoss: payload.maxSingleBattleLoss ?? 0,
    longestTownHold: payload.longestTownHold ?? 0,
    activeMs: Number.isFinite(payload.activeMs) && payload.activeMs > 0 ? Math.round(payload.activeMs) : null,
    recordedAt: payload.now ?? new Date().toISOString(),
  }
  const next = structuredClone(current)
  next.records[regKey] = record
  if (payload.newlyUnlockedMedals && Array.isArray(payload.newlyUnlockedMedals)) {
    for (const m of payload.newlyUnlockedMedals) {
      if (m?.id && !next.medals[m.id]) next.medals[m.id] = m
    }
  }
  if (payload.counters) {
    next.counters = {
      battles: Math.max(next.counters.battles ?? 0, payload.counters.battles ?? 0),
      wins: Math.max(next.counters.wins ?? 0, payload.counters.wins ?? 0),
      scenariosPlayed: [...new Set([...(next.counters.scenariosPlayed ?? []), ...(payload.counters.scenariosPlayed ?? [])])],
      wonSides: [...new Set([...(next.counters.wonSides ?? []), ...(payload.counters.wonSides ?? [])])],
    }
  }
  next.registrations[regKey] = record.recordedAt

  const raw = JSON.stringify(next)
  try {
    // Re-parse self-check before writing
    JSON.parse(raw)
    if (!store?.setItem) return { ok: false, reason: 'no_storage', profile: current }
    store.setItem(ENT_PROFILE_KEY, raw)
    return { ok: true, duplicate: false, regKey, record, profile: next }
  } catch (err: any) {
    return { ok: false, reason: String(err?.message ?? err), profile: current }
  }
}

export function entSummarizeCareer(profile: any, filter: any = {}) {
  // lobster-trace: hh.career.stats
  const all = Object.values(profile?.records ?? {}) as any[]
  const rows = all.filter((r: any) => {
    if (filter.playerId && r.playerId !== filter.playerId) return false
    if (filter.scenarioId && r.scenarioId !== filter.scenarioId) return false
    if (filter.seat && r.seat !== filter.seat) return false
    if (filter.difficulty && r.difficulty !== filter.difficulty) return false
    return true
  })
  let wins = 0, draws = 0, losses = 0
  let totalActiveMs = 0, timedCount = 0
  let bestScore: number | null = null, maxEncirclement = 0, maxSingleBattleLoss = 0, longestTownHold = 0
  const byDifficulty: Record<string, { wins: number; draws: number; losses: number }> = {}
  for (const r of rows) {
    if (r.result === 'win') wins += 1
    else if (r.result === 'draw') draws += 1
    else losses += 1
    const dk = r.difficulty || 'human'
    byDifficulty[dk] ??= { wins: 0, draws: 0, losses: 0 }
    byDifficulty[dk][r.result === 'win' ? 'wins' : r.result === 'draw' ? 'draws' : 'losses'] += 1
    if (typeof r.activeMs === 'number' && r.activeMs > 0) {
      totalActiveMs += r.activeMs
      timedCount += 1
    }
    if (typeof r.gradeScore === 'number') bestScore = bestScore === null ? r.gradeScore : Math.max(bestScore, r.gradeScore)
    maxEncirclement = Math.max(maxEncirclement, r.maxEncirclement ?? 0)
    maxSingleBattleLoss = Math.max(maxSingleBattleLoss, r.maxSingleBattleLoss ?? 0)
    longestTownHold = Math.max(longestTownHold, r.longestTownHold ?? 0)
  }
  const total = wins + draws + losses
  const winRate = total > 0 ? Math.round((wins / total) * 1000) / 10 : null
  return {
    total,
    wins,
    draws,
    losses,
    winRate,
    winRateText: winRate === null ? '暂无' : winRate.toFixed(1) + '%',
    totalActiveMs: timedCount > 0 ? totalActiveMs : null,
    timedCount,
    bestScore,
    maxEncirclement,
    maxSingleBattleLoss,
    longestTownHold,
    byDifficulty,
    mixedDifficulty: Object.keys(byDifficulty).length > 1,
  }
}

export function entExportProfile(profile: any) {
  // lobster-trace: hh.career.port
  const normalized = {
    profileSchemaVersion: ENT_PROFILE_SCHEMA,
    playerName: String(profile?.playerName ?? '指挥官').slice(0, 40),
    records: profile?.records ?? {},
    medals: profile?.medals ?? {},
    counters: profile?.counters ?? { battles: 0, wins: 0, scenariosPlayed: [], wonSides: [] },
    registrations: profile?.registrations ?? {},
    exportedAt: new Date().toISOString(),
  }
  return JSON.stringify(normalized)
}

export function entImportProfile(raw: string, currentProfile: any) {
  // lobster-trace: hh.career.port
  if (typeof raw !== 'string' || !raw.trim()) return { ok: false, error: '档案内容为空', profile: currentProfile }
  let parsed: any
  try { parsed = JSON.parse(raw) } catch { return { ok: false, error: 'JSON 解析失败：文件损坏或被截断', profile: currentProfile } }
  if (!parsed || typeof parsed !== 'object' || parsed.profileSchemaVersion !== ENT_PROFILE_SCHEMA) {
    return { ok: false, error: '未知档案主版本：' + String(parsed?.profileSchemaVersion), profile: currentProfile }
  }
  if (!parsed.records || typeof parsed.records !== 'object' || Array.isArray(parsed.records)) {
    return { ok: false, error: '档案记录字段无效', profile: currentProfile }
  }
  if (!parsed.medals || typeof parsed.medals !== 'object' || Array.isArray(parsed.medals)) {
    return { ok: false, error: '档案勋章字段无效', profile: currentProfile }
  }
  const merged = structuredClone(currentProfile ?? entEmptyProfile())
  merged.records = merged.records ?? {}
  merged.medals = merged.medals ?? {}
  merged.registrations = merged.registrations ?? {}
  merged.counters = merged.counters ?? { battles: 0, wins: 0, scenariosPlayed: [], wonSides: [] }

  let addedRecords = 0, addedMedals = 0
  for (const [k, r] of Object.entries(parsed.records) as Array<[string, any]>) {
    if (!r || typeof r !== 'object' || !r.matchId || !['PLA', 'KMT'].includes(r.seat) || !['win', 'draw', 'loss'].includes(r.result)) {
      return { ok: false, error: '档案记录项校验失败：' + k, profile: currentProfile }
    }
    if (!merged.records[k]) {
      merged.records[k] = r
      addedRecords += 1
    }
  }
  for (const [mid, m] of Object.entries(parsed.medals) as Array<[string, any]>) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string') {
      return { ok: false, error: '档案勋章项校验失败：' + mid, profile: currentProfile }
    }
    if (!merged.medals[mid]) {
      merged.medals[mid] = m
      addedMedals += 1
    }
  }
  merged.counters.battles = Math.max(merged.counters.battles ?? 0, parsed.counters?.battles ?? 0)
  merged.counters.wins = Math.max(merged.counters.wins ?? 0, parsed.counters?.wins ?? 0)
  merged.counters.scenariosPlayed = [...new Set([...(merged.counters.scenariosPlayed ?? []), ...(parsed.counters?.scenariosPlayed ?? [])])]
  merged.counters.wonSides = [...new Set([...(merged.counters.wonSides ?? []), ...(parsed.counters?.wonSides ?? [])])]
  return { ok: true, addedRecords, addedMedals, profile: merged }
}
