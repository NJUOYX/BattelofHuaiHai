// E20: 40 pure-display medals/achievements (no gameplay bonuses).
// Combat(8), Strategy(6), Defense(5), Survival(5), History(6), Challenge(6), Hidden(4) = 40.

function entBuildMedalList() {
  // lobster-trace: hh.medals.catalog
  const hasMoment = (ctx: any, type: string, side?: string) =>
    (ctx.moments ?? []).some((m: any) => m.type === type && (!side || m.side === side))
  const won = (ctx: any) => ctx.outcome && ctx.outcome.winner === ctx.seat
  const list: any[] = [
    // --- Combat (8) ---
    { id: 'cbt.first_blood', category: 'combat', name: '首开记录', hidden: false, scope: 'match', description: '本局完成至少 1 场已结算战斗。', requiredFacts: ['facts'], target: 1, evaluate: (ctx: any) => (ctx.battleCount ?? 0) >= 1 },
    { id: 'cbt.veteran_5', category: 'combat', name: '鏖战五阵', hidden: false, scope: 'match', description: '单局参与 5 场已结算战斗。', requiredFacts: ['facts'], target: 5, evaluate: (ctx: any) => (ctx.battleCount ?? 0) >= 5 },
    { id: 'cbt.underdog', category: 'combat', name: '以少胜多', hidden: false, scope: 'match', description: '在攻力低于守力时取得更多敌损。', requiredFacts: ['moments'], target: 1, evaluate: (ctx: any) => hasMoment(ctx, 'underdog_victory', ctx.seat) },
    { id: 'cbt.heavy_blow', category: 'combat', name: '重创敌锋', hidden: false, scope: 'match', description: '账本记录一次重创敌方编制。', requiredFacts: ['ledger'], target: 1, evaluate: (ctx: any) => hasMoment(ctx, 'heavy_damage', ctx.seat) },
    { id: 'cbt.annihilate', category: 'combat', name: '全歼兵团', hidden: false, scope: 'match', description: '账本记录一次歼灭敌方编制。', requiredFacts: ['ledger'], target: 1, evaluate: (ctx: any) => hasMoment(ctx, 'annihilation', ctx.seat) },
    { id: 'cbt.combined_arms', category: 'combat', name: '多兵协同', hidden: false, scope: 'match', description: '发起至少 1 次双单位及以上合攻。', requiredFacts: ['facts'], target: 1, evaluate: (ctx: any) => (ctx.maxAttackersInBattle ?? 0) >= 2 },
    { id: 'cbt.high_toll', category: 'combat', name: '单战重损', hidden: false, scope: 'match', description: '单场战斗造成对方至少 3 步实损。', requiredFacts: ['facts'], target: 3, evaluate: (ctx: any) => (ctx.maxEnemyLossInBattle ?? 0) >= 3 },
    { id: 'cbt.hundred_battles', category: 'combat', name: '百战雄师', hidden: false, scope: 'cumulative', description: '累计参与 100 场已结算战斗（同一方每场只计一次）。', requiredFacts: ['facts'], target: 100, evaluate: (ctx: any) => (ctx.cumulativeBattles ?? 0) >= 100 },

    // --- Strategy (6) ---
    { id: 'str.first_town', category: 'strategy', name: '攻城拔寨', hidden: false, scope: 'match', description: '本局占领至少 1 座重镇。', requiredFacts: ['control'], target: 1, evaluate: (ctx: any) => (ctx.townCaptures ?? 0) >= 1 },
    { id: 'str.three_towns', category: 'strategy', name: '连克重镇', hidden: false, scope: 'match', description: '本局占领至少 3 座重镇。', requiredFacts: ['control'], target: 3, evaluate: (ctx: any) => (ctx.townCaptures ?? 0) >= 3 },
    { id: 'str.encirclement', category: 'strategy', name: '天罗地网', hidden: false, scope: 'match', description: '首次达成对敌方编制的有效合围。', requiredFacts: ['moments'], target: 1, evaluate: (ctx: any) => hasMoment(ctx, 'encirclement', ctx.seat) },
    { id: 'str.vp_lead_5', category: 'strategy', name: '势如破竹', hidden: false, scope: 'match', description: '终局 VP 领先对手至少 5 分。', requiredFacts: ['vp'], target: 5, evaluate: (ctx: any) => (ctx.vpDiff ?? -999) >= 5 },
    { id: 'str.vp_lead_12', category: 'strategy', name: '大获全胜', hidden: false, scope: 'match', description: '终局 VP 领先对手至少 12 分。', requiredFacts: ['vp'], target: 12, evaluate: (ctx: any) => (ctx.vpDiff ?? -999) >= 12 },
    { id: 'str.ten_wins', category: 'strategy', name: '常胜统帅', hidden: false, scope: 'cumulative', description: '累计获得 10 场有效胜利。', requiredFacts: ['outcome'], target: 10, evaluate: (ctx: any) => (ctx.cumulativeWins ?? 0) >= 10 },

    // --- Defense (5) ---
    { id: 'def.hold_firm', category: 'defense', name: '屹立不倒', hidden: false, scope: 'match', description: '终局未丢失己方起始重镇超过 1 座。', requiredFacts: ['control'], target: 1, evaluate: (ctx: any) => ctx.townsLost !== null && ctx.townsLost <= 1 },
    { id: 'def.retake_town', category: 'defense', name: '收复失地', hidden: false, scope: 'match', description: '夺回一座曾易手的重镇。', requiredFacts: ['control'], target: 1, evaluate: (ctx: any) => (ctx.townRetakes ?? 0) >= 1 },
    { id: 'def.block_battle', category: 'defense', name: '顽强阻击', hidden: false, scope: 'match', description: '单格连续守住敌军 2 次进攻。', requiredFacts: ['facts'], target: 2, evaluate: (ctx: any) => (ctx.maxDefenseStreak ?? 0) >= 2 },
    { id: 'def.zero_loss_def', category: 'defense', name: '铜墙铁壁', hidden: false, scope: 'match', description: '防守战斗至少 1 次自身零损失。', requiredFacts: ['facts'], target: 1, evaluate: (ctx: any) => (ctx.zeroLossDefenses ?? 0) >= 1 },
    { id: 'def.keep_xuzhou', category: 'defense', name: '徐州锁钥', hidden: false, scope: 'match', description: '蒋军终局仍控制徐州（2310）。', requiredFacts: ['control'], target: 1, evaluate: (ctx: any) => ctx.seat === 'KMT' && ctx.finalControl?.['2310'] !== 'PLA' },

    // --- Survival (5) ---
    { id: 'srv.breakout', category: 'survival', name: '绝处逢生', hidden: false, scope: 'match', description: '己方被围编制成功突围。', requiredFacts: ['moments'], target: 1, evaluate: (ctx: any) => hasMoment(ctx, 'breakout', ctx.seat) },
    { id: 'srv.relief', category: 'survival', name: '千里驰援', hidden: false, scope: 'match', description: '外援成功解除己方编制合围。', requiredFacts: ['moments'], target: 1, evaluate: (ctx: any) => hasMoment(ctx, 'relief', ctx.seat) },
    { id: 'srv.low_loss', category: 'survival', name: '保存主力', hidden: false, scope: 'match', description: '终局己方累计实损不超过 6 步。', requiredFacts: ['facts'], target: 6, evaluate: (ctx: any) => ctx.ownLoss !== null && ctx.ownLoss <= 6 },
    { id: 'srv.supply_kept', category: 'survival', name: '命脉畅通', hidden: false, scope: 'match', description: '全程未出现补给中断事件。', requiredFacts: ['moments'], target: 1, evaluate: (ctx: any) => (ctx.supplyCutsOwn ?? 0) === 0 && (ctx.factCount ?? 0) > 0 },
    { id: 'srv.full_distance', category: 'survival', name: '持久抗战', hidden: false, scope: 'match', description: '打满剧本最大回合数至清算阶段。', requiredFacts: ['outcome'], target: 1, evaluate: (ctx: any) => ctx.outcome && ctx.turn >= ctx.maxTurns },

    // --- History (6) ---
    { id: 'his.capture_xuzhou', category: 'history', name: '解放徐州', hidden: false, scope: 'match', description: '解放军控制徐州（2310）。', requiredFacts: ['control'], target: 1, evaluate: (ctx: any) => ctx.seat === 'PLA' && ctx.finalControl?.['2310'] === 'PLA' },
    { id: 'his.nianzhuan', category: 'history', name: '围歼碾庄', hidden: false, scope: 'match', description: '解放军控制碾庄集（2910）。', requiredFacts: ['control'], target: 1, evaluate: (ctx: any) => ctx.seat === 'PLA' && ctx.finalControl?.['2910'] === 'PLA' },
    { id: 'his.shuangduiji', category: 'history', name: '双堆决战', hidden: false, scope: 'match', description: '在双堆集（2018）发生已结算战斗或易手。', requiredFacts: ['facts'], target: 1, evaluate: (ctx: any) => (ctx.touchedHexes ?? []).includes('2018') },
    { id: 'his.suxian', category: 'history', name: '截断宿县', hidden: false, scope: 'match', description: '解放军控制宿县（2016）。', requiredFacts: ['control'], target: 1, evaluate: (ctx: any) => ctx.seat === 'PLA' && ctx.finalControl?.['2016'] === 'PLA' },
    { id: 'his.bengbu', category: 'history', name: '兵临蚌埠', hidden: false, scope: 'match', description: '触发蚌埠（2424）占领终局。', requiredFacts: ['outcome'], target: 1, evaluate: (ctx: any) => ctx.outcome?.reason === 'bengbu_captured' },
    { id: 'his.all_six', category: 'history', name: '纵览全役', hidden: false, scope: 'cumulative', description: '累计完成全部 6 个历史剧本各至少 1 局。', requiredFacts: ['outcome'], target: 6, evaluate: (ctx: any) => (ctx.scenariosPlayedCount ?? 0) >= 6 },

    // --- Challenge (6) ---
    { id: 'chl.no_undo', category: 'challenge', name: '落子无悔', hidden: false, scope: 'match', description: '获胜且全局未执行任何成功撤销。', requiredFacts: ['outcome', 'hadUndo'], target: 1, evaluate: (ctx: any) => won(ctx) && ctx.hadUndo === false },
    { id: 'chl.speed_win', category: 'challenge', name: '速战速决', hidden: false, scope: 'match', description: '在剧本半程回合内（含）获胜。', requiredFacts: ['outcome'], target: 1, evaluate: (ctx: any) => won(ctx) && ctx.turn <= Math.ceil((ctx.maxTurns ?? 4) / 2) },
    { id: 'chl.beat_hard', category: 'challenge', name: '克敌制胜', hidden: false, scope: 'match', description: '击败困难难度电脑对手。', requiredFacts: ['outcome'], target: 1, evaluate: (ctx: any) => won(ctx) && ctx.difficulty === 'hard' },
    { id: 'chl.clean_sweep', category: 'challenge', name: '全胜而归', hidden: false, scope: 'match', description: '获胜且己方损失步数为 0。', requiredFacts: ['outcome', 'facts'], target: 1, evaluate: (ctx: any) => won(ctx) && ctx.ownLoss === 0 && (ctx.factCount ?? 0) > 0 },
    { id: 'chl.draw_master', category: 'challenge', name: '旗鼓相当', hidden: false, scope: 'match', description: '达成历史平局结局。', requiredFacts: ['outcome'], target: 1, evaluate: (ctx: any) => ctx.outcome?.winner === 'DRAW' },
    { id: 'chl.both_sides', category: 'challenge', name: '运筹双军', hidden: false, scope: 'cumulative', description: '分别执解放军与蒋军各赢得至少 1 局。', requiredFacts: ['outcome'], target: 2, evaluate: (ctx: any) => (ctx.wonSidesCount ?? 0) >= 2 },

    // --- Hidden (4) ---
    { id: 'hid.liquidation_20', category: 'hidden', name: '十面埋伏', hidden: true, scope: 'match', description: '因清算达到 20 点结束战役。', requiredFacts: ['outcome'], target: 1, evaluate: (ctx: any) => ctx.outcome?.reason === 'liquidation_20' },
    { id: 'hid.empty_board', category: 'hidden', name: '秋风扫叶', hidden: true, scope: 'match', description: '因对方无在场部队而提前结束。', requiredFacts: ['outcome'], target: 1, evaluate: (ctx: any) => ctx.outcome?.reason === 'empty_board' },
    { id: 'hid.all_isolated', category: 'hidden', name: '孤岛绝境', hidden: true, scope: 'match', description: '因对方全部部队孤立而提前结束。', requiredFacts: ['outcome'], target: 1, evaluate: (ctx: any) => ctx.outcome?.reason === 'all_isolated' },
    { id: 'hid.phobia', category: 'hidden', name: '风声鹤唳', hidden: true, scope: 'match', description: '触发主力恐惧症立即胜负。', requiredFacts: ['outcome'], target: 1, evaluate: (ctx: any) => ctx.outcome?.reason === 'main_force_phobia' },
  ]
  return list
}

const ENT_MEDAL_CATALOG = entBuildMedalList()

export function entMedalCatalog() {
  // lobster-trace: hh.medals.catalog
  return ENT_MEDAL_CATALOG
}

function entBuildMedalContext(branch: any, profile: any, extra: any = {}) {
  // lobster-trace: hh.medals.award
  const facts = branch?.facts ?? []
  const moments = branch?.moments ?? []
  const seat = extra.seat ?? 'PLA'
  const enemy = seat === 'PLA' ? 'KMT' : 'PLA'
  const battles = facts.filter((f: any) => f.fight)
  const touched = new Set<string>()
  let maxAtk = 0, maxEnemyLoss = 0, ownLoss = 0, townCaptures = 0, townRetakes = 0, supplyCutsOwn = 0
  const capturedOnce = new Set<string>()
  const defenseStreaks: Record<string, number> = {}
  let zeroLossDefenses = 0
  for (const f of facts) {
    if (f.fight?.hex) {
      touched.add(f.fight.hex)
      if (f.fight.side === seat) maxAtk = Math.max(maxAtk, f.attackers?.length ?? 0)
      else {
        defenseStreaks[f.fight.hex] = (defenseStreaks[f.fight.hex] ?? 0) + 1
        const defLoss = (f.unitLosses ?? []).filter((u: any) => u.side === seat).reduce((s: number, u: any) => s + u.lostSteps, 0)
        if (defLoss === 0) zeroLossDefenses += 1
      }
    }
    for (const ul of f.unitLosses ?? []) {
      if (ul.side === seat) ownLoss += ul.lostSteps
    }
    if (f.fight?.side === seat) {
      const el = (f.unitLosses ?? []).filter((u: any) => u.side === enemy).reduce((s: number, u: any) => s + u.lostSteps, 0)
      maxEnemyLoss = Math.max(maxEnemyLoss, el)
    }
    for (const cc of f.controlChanges ?? []) {
      if (cc.isTown) {
        touched.add(cc.hex)
        if (cc.to === seat) {
          townCaptures += 1
          if (capturedOnce.has(cc.hex)) townRetakes += 1
        } else {
          capturedOnce.add(cc.hex)
        }
      }
    }
  }
  for (const m of moments) {
    if (m.type === 'supply_cut' && m.side === seat) supplyCutsOwn += 1
  }
  const cum = profile?.counters ?? {}
  const vpOwn = extra.vp?.[seat] ?? 0
  const vpEnemy = extra.vp?.[enemy] ?? 0
  const townsLost = Object.entries(extra.finalControl ?? {}).filter(([h, side]) => extra.initialControl?.[h] === seat && side === enemy).length
  const scenariosPlayed = new Set([...(cum.scenariosPlayed ?? []), ...(extra.outcome ? [extra.scenarioId] : [])])
  const wonSides = new Set([...(cum.wonSides ?? []), ...(extra.outcome?.winner === seat ? [seat] : [])])
  return {
    seat,
    scenarioId: extra.scenarioId ?? branch?.scenarioId ?? 'scen_3',
    outcome: extra.outcome ?? null,
    turn: extra.turn ?? (facts.at(-1)?.turn ?? 1),
    maxTurns: extra.maxTurns ?? 4,
    difficulty: extra.difficulty ?? null,
    hadUndo: !!branch?.hadUndo,
    factCount: facts.length,
    facts,
    moments,
    battleCount: battles.length,
    maxAttackersInBattle: maxAtk,
    maxEnemyLossInBattle: maxEnemyLoss,
    ownLoss: facts.length ? ownLoss : null,
    townCaptures,
    townRetakes,
    townsLost: extra.initialControl ? townsLost : null,
    maxDefenseStreak: Math.max(0, ...Object.values(defenseStreaks)),
    zeroLossDefenses,
    supplyCutsOwn,
    vpDiff: extra.vp ? vpOwn - vpEnemy : null,
    finalControl: extra.finalControl ?? {},
    touchedHexes: [...touched],
    cumulativeBattles: (cum.battles ?? 0) + battles.length,
    cumulativeWins: (cum.wins ?? 0) + (extra.outcome?.winner === seat ? 1 : 0),
    scenariosPlayedCount: scenariosPlayed.size,
    wonSidesCount: wonSides.size,
  }
}

export function entEvaluateMedals(branch: any, profile: any, extra: any = {}) {
  // lobster-trace: hh.medals.award
  const ctx = entBuildMedalContext(branch, profile, extra)
  const unlockedIds = new Set(Object.keys(profile?.medals ?? {}))
  const preview: any[] = []
  for (const medal of ENT_MEDAL_CATALOG) {
    if (unlockedIds.has(medal.id)) continue
    if (medal.evaluate(ctx)) {
      const m = (branch?.moments ?? []).find((x: any) => (medal.id === 'str.encirclement' && x.type === 'encirclement') || (medal.id === 'srv.breakout' && x.type === 'breakout') || (medal.id === 'srv.relief' && x.type === 'relief') || (medal.id === 'cbt.underdog' && x.type === 'underdog_victory') || (medal.id === 'cbt.heavy_blow' && x.type === 'heavy_damage') || (medal.id === 'cbt.annihilate' && x.type === 'annihilation'))
      const firstFrame = m?.startFrame ?? branch?.facts?.at?.(-1)?.frameIndex ?? 0
      preview.push({ id: medal.id, name: medal.name, category: medal.category, hidden: medal.hidden, firstFrame, matchId: branch?.matchId ?? null })
    }
  }
  return { preview, ctx }
}

export function entCommitMedals(profile: any, branch: any, extra: any = {}) {
  // lobster-trace: hh.medals.award
  if (!extra?.outcome) return { profile, newlyUnlocked: [] }
  const next = structuredClone(profile ?? { version: 1, medals: {}, counters: { battles: 0, wins: 0, scenariosPlayed: [], wonSides: [] }, registrations: {} })
  next.medals = next.medals ?? {}
  next.counters = next.counters ?? { battles: 0, wins: 0, scenariosPlayed: [], wonSides: [] }
  next.registrations = next.registrations ?? {}
  const regKey = (branch?.matchId ?? 'unknown') + ':' + (extra.seat ?? 'PLA')
  if (next.registrations['medal:' + regKey]) return { profile: next, newlyUnlocked: [] }
  const { preview, ctx } = entEvaluateMedals(branch, next, extra)
  const newlyUnlocked: any[] = []
  const now = extra.now ?? new Date().toISOString()
  for (const item of preview) {
    if (next.medals[item.id]) continue
    next.medals[item.id] = {
      id: item.id,
      unlockedAt: now,
      matchId: item.matchId,
      frameIndex: item.firstFrame,
      scenarioId: ctx.scenarioId,
      seat: ctx.seat,
    }
    newlyUnlocked.push(next.medals[item.id])
  }
  next.counters.battles = (next.counters.battles ?? 0) + ctx.battleCount
  if (ctx.outcome?.winner === ctx.seat) {
    next.counters.wins = (next.counters.wins ?? 0) + 1
    const ws = new Set(next.counters.wonSides ?? [])
    ws.add(ctx.seat)
    next.counters.wonSides = [...ws]
  }
  const sp = new Set(next.counters.scenariosPlayed ?? [])
  sp.add(ctx.scenarioId)
  next.counters.scenariosPlayed = [...sp]
  next.registrations['medal:' + regKey] = now
  return { profile: next, newlyUnlocked }
}

export function entBuildMedalGallery(profile: any, replayLookup?: (matchId: string, frameIndex: number) => boolean) {
  // lobster-trace: hh.medals.gallery
  const unlockedMap = profile?.medals ?? {}
  const items = ENT_MEDAL_CATALOG.map((m: any) => {
    const rec = unlockedMap[m.id] ?? null
    const unlocked = !!rec
    if (m.hidden && !unlocked) {
      return {
        id: m.id,
        category: m.category,
        hidden: true,
        unlocked: false,
        name: '？？？',
        description: '隐藏勋章 · 达成后显现',
        unlockedAt: null,
        matchId: null,
        frameIndex: null,
        replayAvailable: false,
        missingReason: null,
      }
    }
    const hasReplay = unlocked && typeof replayLookup === 'function' ? !!replayLookup(rec.matchId, rec.frameIndex) : false
    return {
      id: m.id,
      category: m.category,
      hidden: m.hidden,
      unlocked,
      name: m.name,
      description: m.description,
      unlockedAt: rec?.unlockedAt ?? null,
      matchId: rec?.matchId ?? null,
      frameIndex: rec?.frameIndex ?? null,
      replayAvailable: hasReplay,
      missingReason: unlocked && !hasReplay ? '关联复盘已不在本机，荣誉已保留' : null,
    }
  })
  const unlockedCount = items.filter((i: any) => i.unlocked).length
  return { total: ENT_MEDAL_CATALOG.length, unlockedCount, items }
}
