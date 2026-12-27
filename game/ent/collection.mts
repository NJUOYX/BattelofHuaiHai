// E28: 7 optional personal challenges, irreversible no-undo tracker, local notes/bookmarks, comparison & clean rematch.

const ENT_COLLECTION_KEY = 'huaihai.ent.collection.v1'
const ENT_CHALLENGE_VERSION = '1.0.0'

function entEscapeNoteText(t: any) {
  // lobster-trace: hh.collection.notes
  return String(t ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function entChallengeCatalog(scenarioId: string = 'scen_3', hasVerifiedContrast: boolean = true) {
  // lobster-trace: hh.collection.goals
  const preserveMax = scenarioId === 'scen_3' ? 8 : scenarioId === 'scen_6' ? 25 : 14
  const speedTurn = scenarioId === 'scen_3' ? 3 : scenarioId === 'scen_1' ? 5 : scenarioId === 'scen_4' ? 7 : 10
  const holdTown = scenarioId === 'scen_3' ? '2310' : '2016'
  const annihTarget = 1
  return [
    { id: 'preserve', version: ENT_CHALLENGE_VERSION, title: '保全主力', rule: '终局己方实损 ≤ ' + preserveMax + ' 步', threshold: preserveMax, available: true },
    { id: 'speedrun', version: ENT_CHALLENGE_VERSION, title: '速胜奇谋', rule: '第 ' + speedTurn + ' 回合内（含）获胜', threshold: speedTurn, available: true },
    { id: 'hold_town', version: ENT_CHALLENGE_VERSION, title: '固守要镇', rule: '全程保持 ' + holdTown + ' 不失守', threshold: holdTown, available: true },
    { id: 'annihilate', version: ENT_CHALLENGE_VERSION, title: '围歼劲敌', rule: '账本至少记 ' + annihTarget + ' 次重创或歼灭', threshold: annihTarget, available: true },
    { id: 'history_match', version: ENT_CHALLENGE_VERSION, title: '史迹对照', rule: '至少 1 项核验事件与史实同期或提前', threshold: 1, available: hasVerifiedContrast, reason: hasVerifiedContrast ? '' : '当前剧本缺少已核验历史对照基准' },
    { id: 'underdog_win', version: ENT_CHALLENGE_VERSION, title: '逆境取胜', rule: '以预设弱势阵营（蒋军）赢得原胜负', threshold: 'KMT', available: true },
    { id: 'no_undo', version: ENT_CHALLENGE_VERSION, title: '落子无悔', rule: '全程未执行任何成功撤销动作', threshold: 0, available: true },
  ]
}

export function entEvaluateChallenges(selectedIds: string[], branch: any, state: any, contrastSummary: any = null, seat: string = 'PLA') {
  // lobster-trace: hh.collection.goals
  const catalog = entChallengeCatalog(state?.scenarioId ?? 'scen_3', !!contrastSummary)
  const facts = branch?.facts ?? []
  const incomplete = !!branch?.legacy || facts.length === 0
  let ownLoss = 0
  for (const f of facts) {
    for (const ul of f.unitLosses ?? []) {
      if (ul.side === seat) ownLoss += ul.lostSteps
    }
  }
  const ledgerHits = (state?.ledger ?? []).filter((e: any) => e && (String(e.id).startsWith('heavy:') || String(e.id).startsWith('annih:')) && e.side === seat).length
  const results = (selectedIds ?? []).map((id: string) => {
    const def = catalog.find(c => c.id === id)
    if (!def) return { id, status: 'unverifiable', reason: '未知挑战编号' }
    if (!def.available) return { id, title: def.title, status: 'unavailable', reason: def.reason || '当前不可用' }
    let status = 'pending'
    let reason = def.rule
    if (id === 'no_undo') {
      if (branch?.hadUndo) { status = 'failed'; reason = '已执行成功撤销' }
      else if (state?.outcome) status = 'passed'
    } else if (id === 'preserve') {
      if (incomplete) status = 'unverifiable'
      else if (ownLoss > Number(def.threshold)) status = 'failed'
      else if (state?.outcome) status = 'passed'
    } else if (id === 'speedrun') {
      if (state?.outcome) status = (state.outcome.winner === seat && state.turn <= Number(def.threshold)) ? 'passed' : 'failed'
    } else if (id === 'hold_town') {
      if (incomplete) status = 'unverifiable'
      else {
        const lost = facts.some((f: any) => (f.controlChanges ?? []).some((c: any) => c.hex === def.threshold && c.to !== seat))
        if (lost) status = 'failed'
        else if (state?.outcome) status = 'passed'
      }
    } else if (id === 'annihilate') {
      if (ledgerHits >= Number(def.threshold)) status = 'passed'
      else if (state?.outcome) status = 'failed'
    } else if (id === 'history_match') {
      if (!contrastSummary) status = 'unverifiable'
      else {
        const hit = (contrastSummary.entries ?? []).some((e: any) => e.status === 'concurrent' || e.status === 'early')
        if (hit) status = 'passed'
        else if (state?.outcome) status = 'failed'
      }
    } else if (id === 'underdog_win') {
      if (state?.outcome) status = (seat === def.threshold && state.outcome.winner === seat) ? 'passed' : 'failed'
    }
    return { id, title: def.title, version: def.version, status, reason, affectsOutcome: false }
  })
  return { version: ENT_CHALLENGE_VERSION, results }
}

export function entTrackUndoChallenge(branchTracker: any, cmdType: string, accepted: boolean, isReviewStepBack: boolean = false) {
  // lobster-trace: hh.collection.undo
  if (isReviewStepBack) return { disqualified: !!branchTracker?.getCurrent?.()?.hadUndo, changed: false }
  if (cmdType !== 'undo' || !accepted) return { disqualified: !!branchTracker?.getCurrent?.()?.hadUndo, changed: false }
  const cur = branchTracker?.getCurrent?.()
  if (cur) {
    cur.hadUndo = true
    branchTracker?.persist?.()
    return { disqualified: true, changed: true }
  }
  return { disqualified: true, changed: false }
}

export function entCreateCollectionStore(store: any) {
  // lobster-trace: hh.collection.notes
  const load = () => {
    try {
      const raw = store?.getItem?.(ENT_COLLECTION_KEY)
      if (!raw) return { version: 1, matches: {}, battles: {}, notes: [] }
      const p = JSON.parse(raw)
      if (!p || p.version !== 1) return { version: 1, matches: {}, battles: {}, notes: [] }
      return {
        version: 1,
        matches: p.matches && typeof p.matches === 'object' ? p.matches : {},
        battles: p.battles && typeof p.battles === 'object' ? p.battles : {},
        notes: Array.isArray(p.notes) ? p.notes : [],
      }
    } catch {
      return { version: 1, matches: {}, battles: {}, notes: [] }
    }
  }
  const save = (data: any) => {
    try {
      if (!store?.setItem) return false
      store.setItem(ENT_COLLECTION_KEY, JSON.stringify(data))
      return true
    } catch {
      return false
    }
  }
  return {
    list() { return load() },
    bookmarkMatch(entry: any) {
      const data = load()
      const key = String(entry.matchId || '')
      if (!key || entry.source === 'import') return { ok: false, reason: '外部复盘不可作为正式收藏战绩登记' }
      data.matches[key] = {
        matchId: key,
        scenarioId: entry.scenarioId ?? 'scen_3',
        rules: entry.rules ?? 'HH-0.1-SCEN3',
        difficulty: entry.difficulty ?? 'human',
        title: String(entry.title ?? entry.scenarioId ?? key).slice(0, 80),
        safeTitle: entEscapeNoteText(String(entry.title ?? entry.scenarioId ?? key).slice(0, 80)),
        vp: entry.vp ?? null,
        outcome: entry.outcome ?? null,
        initialConfig: entry.initialConfig ?? null,
        savedAt: new Date().toISOString(),
      }
      return { ok: save(data), entry: data.matches[key] }
    },
    removeMatch(matchId: string) {
      const data = load()
      delete data.matches[matchId]
      return save(data)
    },
    bookmarkBattle(entry: any) {
      const data = load()
      const key = String(entry.matchId) + ':' + String(entry.battleId)
      if (!entry.matchId || !entry.battleId) return { ok: false, duplicate: false }
      const duplicate = !!data.battles[key]
      if (!duplicate) {
        data.battles[key] = {
          key,
          matchId: entry.matchId,
          battleId: entry.battleId,
          frameIndex: entry.frameIndex ?? null,
          hex: entry.hex ?? null,
          label: String(entry.label ?? entry.battleId).slice(0, 80),
          safeLabel: entEscapeNoteText(String(entry.label ?? entry.battleId).slice(0, 80)),
        }
        save(data)
      }
      return { ok: true, duplicate, key }
    },
    addNote(matchId: string, branchId: string, frameIndex: number | null, text: string) {
      const data = load()
      const noteObj = {
        id: 'n-' + Date.now().toString(36) + '-' + data.notes.length,
        matchId,
        branchId: branchId || 'br-0',
        frameIndex,
        text: String(text ?? '').slice(0, 300),
        safeText: entEscapeNoteText(String(text ?? '').slice(0, 300)),
        locatable: frameIndex !== null,
        createdAt: new Date().toISOString(),
      }
      data.notes.push(noteObj)
      return { ok: save(data), note: noteObj }
    },
    renderNoteItem(noteObj: any, availableFrames: number[] | null = null) {
      const locatable = noteObj.frameIndex !== null && (!availableFrames || availableFrames.includes(noteObj.frameIndex))
      return {
        id: noteObj.id,
        html: entEscapeNoteText(noteObj.text),
        status: locatable ? '可定位至帧 #' + noteObj.frameIndex : '不可定位（来源帧已缺失）',
      }
    },
  }
}

export function entCompareRecords(a: any, b: any) {
  // lobster-trace: hh.collection.retry
  if (!a || !b) return { ok: false, reason: '缺少可对比记录' }
  const sameScenario = a.scenarioId === b.scenarioId
  const sameRules = (a.rules ?? '') === (b.rules ?? '')
  const sameDifficulty = (a.difficulty ?? 'human') === (b.difficulty ?? 'human')
  const differences: string[] = []
  if (!sameScenario) differences.push('剧本不同（' + a.scenarioId + ' vs ' + b.scenarioId + '）')
  if (!sameRules) differences.push('规则版本不同')
  if (!sameDifficulty) differences.push('难度不同（' + (a.difficulty ?? 'human') + ' vs ' + (b.difficulty ?? 'human') + '）')
  const vpDiff = (a.vp && b.vp) ? { PLA: (b.vp.PLA ?? 0) - (a.vp.PLA ?? 0), KMT: (b.vp.KMT ?? 0) - (a.vp.KMT ?? 0) } : null
  return {
    ok: true,
    comparable: differences.length === 0,
    differences,
    vpDiff,
    summary: differences.length ? '配置存在差异：' + differences.join('；') : '同口径可比',
  }
}

export function entPrepareRematch(entry: any, newMatchId: string) {
  // lobster-trace: hh.collection.retry
  if (!entry || entry.source === 'import' || !entry.initialConfig) {
    return { ok: false, error: '缺少可还原的初始配置，无法发起同局面再战' }
  }
  const cfg = structuredClone(entry.initialConfig)
  // Strip any stored RNG stream/seed so rematch uses fresh normal initialization.
  delete cfg.seed
  delete cfg.cursor
  delete cfg.undo
  return {
    ok: true,
    requiresConfirm: true,
    newMatchId,
    sourceMatchId: entry.matchId,
    scenarioId: cfg.scenarioId ?? entry.scenarioId ?? 'scen_3',
    options: cfg.options ?? {},
    mode: cfg.mode ?? 'human',
  }
}
