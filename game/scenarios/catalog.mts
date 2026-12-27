// Six-scenario calendar, rules metadata, deterministic deployment builders, and victory evaluator (WP).

export const CAMPAIGN_CALENDAR = [
  { campaignTurn: 1, month: '11月', days: '5-6日', airDice: 2 },
  { campaignTurn: 2, month: '11月', days: '7-8日', airDice: 2 },
  { campaignTurn: 3, month: '11月', days: '9-10日', airDice: 2 },
  { campaignTurn: 4, month: '11月', days: '11-12日', airDice: 2 },
  { campaignTurn: 5, month: '11月', days: '13-14日', airDice: 2 },
  { campaignTurn: 6, month: '11月', days: '15-16日', airDice: 2 },
  { campaignTurn: 7, month: '11月', days: '17-18日', airDice: 2 },
  { campaignTurn: 8, month: '11月', days: '19-20日', airDice: 2 },
  { campaignTurn: 9, month: '11月', days: '21-22日', airDice: 2 },
  { campaignTurn: 10, month: '11月', days: '23-24日', airDice: 2 },
  { campaignTurn: 11, month: '11月', days: '25-26日', airDice: 2 },
  { campaignTurn: 12, month: '11月', days: '27-28日', airDice: 2 },
  { campaignTurn: 13, month: '11月', days: '29-30日', airDice: 2 },
  { campaignTurn: 14, month: '12月', days: '1-2日', airDice: 1 },
  { campaignTurn: 15, month: '12月', days: '3-4日', airDice: 1 },
  { campaignTurn: 16, month: '12月', days: '5-6日', airDice: 1 },
  { campaignTurn: 17, month: '12月', days: '7-8日', airDice: 1 },
  { campaignTurn: 18, month: '12月', days: '9-10日', airDice: 1 },
  { campaignTurn: 19, month: '12月', days: '11-12日', airDice: 1 },
  { campaignTurn: 20, month: '12月', days: '13-14日', airDice: 1 },
  { campaignTurn: 21, month: '12月', days: '15-16日', airDice: 1 },
  { campaignTurn: 22, month: '12月', days: '17-18日', airDice: 1 },
  { campaignTurn: 23, month: '12月', days: '19-20日', airDice: 1 },
  { campaignTurn: 24, month: '12月', days: '21-22日', airDice: 1 },
  { campaignTurn: 25, month: '12月', days: '23-24日', airDice: 1 },
  { campaignTurn: 26, month: '12月', days: '25-26日', airDice: 1 },
  { campaignTurn: 27, month: '12月', days: '27-28日', airDice: 1 },
  { campaignTurn: 28, month: '12月', days: '29-31日', airDice: 1 },
  { campaignTurn: 29, month: '1月', days: '1-2日', airDice: 2 },
  { campaignTurn: 30, month: '1月', days: '3-4日', airDice: 2 },
  { campaignTurn: 31, month: '1月', days: '5-6日', airDice: 2 },
  { campaignTurn: 32, month: '1月', days: '7-8日', airDice: 2 },
  { campaignTurn: 33, month: '1月', days: '9-10日', airDice: 2 },
].map(entry => ({
  ...entry,
  roadsDisabled: {
    lianyungangXuzhou: entry.campaignTurn <= 5,
    xuzhouBengbu: entry.campaignTurn >= 4 && entry.campaignTurn <= 7,
  },
  railwaySupplyValid: true,
}))

export const SCENARIO_SPECS: Record<string, any> = {
  scen_1: {
    id: 'scen_1',
    title: '剧本 1：徐东风暴（中）',
    shortTitle: '剧本 1 · 徐东风暴（中）',
    family: 'early',
    turns: 7,
    startCampaignTurn: 1,
    initialPhase: 5,
    hasOpening: false,
    slot: 'huaihai.scen_1.v2',
    roll296Threshold: 6,
    roll296FromCampaignTurn: 2,
    initialLiquidation: 0,
    initialReplacements: 6,
    xubengDefeat: false,
    mainForcePhobia: true,
    treeBark: false,
    reserve35CampaignTurn: null,
    stalemate: null,
    bonusReplacementsTurn: null,
    victory: { kind: 'scen_1', kmtMax: 5, drawMax: 6, plaMin: 7, majorMin: null },
    victoryText: '解放军领先 ≤5 分失利；6 分平局（历史）；≥7 分获胜',
  },
  scen_2: {
    id: 'scen_2',
    title: '剧本 2：徐东风暴（长）',
    shortTitle: '剧本 2 · 徐东风暴（长）',
    family: 'early',
    turns: 9,
    startCampaignTurn: 1,
    initialPhase: 5,
    hasOpening: false,
    slot: 'huaihai.scen_2.v2',
    roll296Threshold: 6,
    roll296FromCampaignTurn: 2,
    initialLiquidation: 0,
    initialReplacements: 6,
    xubengDefeat: false,
    mainForcePhobia: true,
    treeBark: false,
    reserve35CampaignTurn: null,
    stalemate: null,
    bonusReplacementsTurn: null,
    victory: { kind: 'scen_2', kmtMax: 11, drawMax: 13, plaMin: 14, majorMin: null },
    victoryText: '解放军领先 ≤11 分失利；12–13 分平局（历史）；≥14 分获胜',
  },
  scen_3: {
    id: 'scen_3',
    title: '剧本 3：主力对决（短）',
    shortTitle: '剧本 3 · 主力对决（4 回合）',
    family: 'scen_3',
    turns: 4,
    startCampaignTurn: 4,
    initialPhase: 0,
    hasOpening: true,
    slot: 'huaihai.scen3.v2',
    roll296Threshold: 5,
    roll296FromCampaignTurn: 4,
    initialLiquidation: 0,
    initialReplacements: 6,
    xubengDefeat: false,
    mainForcePhobia: true,
    treeBark: false,
    reserve35CampaignTurn: null,
    stalemate: null,
    bonusReplacementsTurn: null,
    victory: { kind: 'scen_3', kmtMax: -1, drawMax: 0, plaMin: 1, majorMin: null },
    victoryText: 'VP 领先 ≥1 分获胜，0 分平局（历史）',
  },
  scen_4: {
    id: 'scen_4',
    title: '剧本 4：鏖战津浦线（长）',
    shortTitle: '剧本 4 · 鏖战津浦线（10 回合）',
    family: 'scen_4',
    turns: 10,
    startCampaignTurn: 10,
    initialPhase: 0,
    hasOpening: false,
    slot: 'huaihai.scen_4.v2',
    roll296Threshold: null,
    roll296FromCampaignTurn: null,
    initialLiquidation: 3,
    initialReplacements: 0,
    xubengDefeat: true,
    mainForcePhobia: false,
    treeBark: false,
    reserve35CampaignTurn: null,
    stalemate: 'fixed5',
    bonusReplacementsTurn: 2,
    victory: { kind: 'scen_4', kmtMax: 10, drawMax: 15, plaMin: 16, majorMin: null },
    victoryText: '解放军领先 ≤10 分失利；11–15 分平局（历史）；≥16 分获胜',
  },
  scen_5: {
    id: 'scen_5',
    title: '剧本 5：大决战（长）',
    shortTitle: '剧本 5 · 大决战（18 回合）',
    family: 'early',
    turns: 18,
    startCampaignTurn: 1,
    initialPhase: 5,
    hasOpening: false,
    slot: 'huaihai.scen_5.v2',
    roll296Threshold: 6,
    roll296FromCampaignTurn: 2,
    initialLiquidation: 0,
    initialReplacements: 6,
    xubengDefeat: false,
    mainForcePhobia: true,
    treeBark: true,
    reserve35CampaignTurn: 13,
    stalemate: 'shorten5',
    bonusReplacementsTurn: null,
    victory: { kind: 'scen_5', kmtMax: -1, drawMax: 5, plaMin: 6, majorMin: 12 },
    victoryText: '差值 0–5 分平局（历史）；≥6 分获胜；≥12 分大胜',
  },
  scen_6: {
    id: 'scen_6',
    title: '剧本 6：大决战（巨）',
    shortTitle: '剧本 6 · 大决战（33 回合）',
    family: 'early',
    turns: 33,
    startCampaignTurn: 1,
    initialPhase: 5,
    hasOpening: false,
    slot: 'huaihai.scen_6.v2',
    roll296Threshold: 6,
    roll296FromCampaignTurn: 2,
    initialLiquidation: 0,
    initialReplacements: 6,
    xubengDefeat: false,
    mainForcePhobia: true,
    treeBark: true,
    reserve35CampaignTurn: 13,
    stalemate: 'truce4',
    bonusReplacementsTurn: null,
    victory: { kind: 'scen_6', kmtMax: -1, drawMax: 5, plaMin: 6, majorMin: 12 },
    victoryText: '差值 0–5 分平局（历史）；≥6 分获胜；≥12 分大胜',
  },
}

export function getScenarioCalendar(spec: any) {
  // lobster-trace: hh.scenarios.switcher
  const start = spec.startCampaignTurn - 1
  return CAMPAIGN_CALENDAR.slice(start, start + spec.turns).map((e, i) => ({ ...e, turn: i + 1 }))
}

export function evaluateScenarioVictory(spec: any, diff: number) {
  // lobster-trace: hh.scenarios.scen12
  // lobster-trace: hh.scenarios.scen4
  // lobster-trace: hh.scenarios.scen56
  const v = spec.victory
  if (diff <= v.kmtMax) return { winner: 'KMT', major: false, label: '蒋军获胜' }
  if (diff <= v.drawMax) return { winner: 'DRAW', major: false, label: '平局（历史结果）' }
  const major = v.majorMin !== null && diff >= v.majorMin
  return { winner: 'PLA', major, label: major ? '解放军大胜' : '解放军获胜' }
}

function mapHexDist(map: Record<string, any>, a: string, b: string) {
  // lobster-trace: hh.scenarios.scen12
  const dx = map[a].q - map[b].q
  const dy = map[a].r - map[b].r
  return Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dx + dy))
}

function makePlacer(map: Record<string, any>, units: Record<string, any>, forts: Record<string, number>) {
  // lobster-trace: hh.scenarios.scen12
  // lobster-trace: hh.scenarios.scen4
  const placed: Array<{ counterId: string; hex: string }> = []
  const usage = new Map<string, { side: string; normal: number; small: number }>()
  const canFit = (u: any, hex: string) => {
    const h = map[hex]
    if (!h || h.water) return false
    const st = usage.get(hex)
    if (st && st.side !== u.side) return false
    const mult = u.side === 'KMT' && (forts[hex] ?? 0) > 0 ? 3 : 1
    const normal = (st?.normal ?? 0) + (u.small ? 0 : u.steps)
    const small = (st?.small ?? 0) + (u.small ? 1 : 0)
    return normal <= 6 * mult && small <= 3 * mult
  }
  const place = (id: string, hex: string) => {
    const u = units[id]
    if (!canFit(u, hex)) throw new Error('剧本部署冲突: ' + u.name + '@' + hex)
    const st = usage.get(hex) ?? { side: u.side, normal: 0, small: 0 }
    if (u.small) st.small += 1
    else st.normal += u.steps
    usage.set(hex, st)
    placed.push({ counterId: id, hex })
  }
  const firstFree = (id: string, pool: string[]) => {
    const hit = pool.find(h => canFit(units[id], h))
    if (!hit) throw new Error('剧本找不到合法部署格: ' + id + ' ' + units[id].name)
    place(id, hit)
  }
  const bestFit = (id: string, pool: string[], anchors: string[]) => {
    if (!anchors.length) { firstFree(id, pool); return placed[placed.length - 1].hex }
    let bestHex: string | null = null
    let bestScore: [number, number, number] = [Infinity, Infinity, Infinity]
    for (let i = 0; i < pool.length; i++) {
      const h = pool[i]
      if (!canFit(units[id], h)) continue
      let maxD = 0, sumD = 0
      for (const a of anchors) {
        const d = mapHexDist(map, h, a)
        if (d > maxD) maxD = d
        sumD += d
      }
      if (
        maxD < bestScore[0] ||
        (maxD === bestScore[0] && sumD < bestScore[1]) ||
        (maxD === bestScore[0] && sumD === bestScore[1] && i < bestScore[2])
      ) {
        bestScore = [maxD, sumD, i]
        bestHex = h
      }
    }
    if (!bestHex) throw new Error('剧本找不到合法部署格: ' + id + ' ' + units[id].name)
    place(id, bestHex)
    return bestHex
  }
  const placeGrouped = (unitList: any[], zoneOf: (u: any) => { key: string; pool: string[] }) => {
    const groups = new Map<string, { pool: string[]; items: any[] }>()
    for (const u of unitList) {
      const z = zoneOf(u)
      const gKey = z.key + '|' + u.setup.armyGroup + '|' + u.setup.formation
      const g = groups.get(gKey) ?? { pool: z.pool, items: [] }
      g.items.push(u)
      groups.set(gKey, g)
    }
    for (const g of groups.values()) {
      const divs = g.items.filter(u => !u.small)
      const smallCombat = g.items.filter(u => u.small && u.type !== 'hq' && u.type !== 'militia')
      const hqs = g.items.filter(u => u.type === 'hq')
      const militia = g.items.filter(u => u.type === 'militia')
      const divHexes: string[] = []
      for (const u of divs) divHexes.push(bestFit(u.id, g.pool, divHexes))
      const combatHexes = [...divHexes]
      for (const u of smallCombat) combatHexes.push(bestFit(u.id, g.pool, divHexes))
      for (const u of hqs) bestFit(u.id, g.pool, combatHexes)
      for (const u of militia) bestFit(u.id, g.pool, combatHexes.length ? combatHexes : divHexes)
    }
  }
  const land = (pred: (h: any) => boolean) => Object.values(map).filter((h: any) => !h.water && pred(h)).map((h: any) => h.id)
  return { placed, usage, place, firstFree, placeGrouped, land }
}

function applyPriorityLoss(units: Record<string, any>, placedIds: string[], budget: number, groupName: string) {
  // lobster-trace: hh.scenarios.scen4
  const pool = placedIds.map(id => ({ id, steps: units[id].steps, attack: units[id].attack }))
  const losses: Record<string, number> = {}
  const formationLosses: Record<string, number> = {}
  let left = budget
  while (left > 0) {
    const alive = pool.filter(x => x.steps > 0)
    if (!alive.length) throw new Error('初损预算超出可用兵力: ' + groupName)
    alive.sort((a, b) => b.attack - a.attack || b.steps - a.steps || a.id.localeCompare(b.id))
    const pick = alive[0]
    pick.steps -= 1
    losses[pick.id] = (losses[pick.id] ?? 0) + 1
    const f = units[pick.id].formation
    formationLosses[f] = (formationLosses[f] ?? 0) + 1
    left -= 1
  }
  return { losses, formationLosses }
}

export function buildEarlyScenarioPack(map: Record<string, any>, units: Record<string, any>, spec: any, supplyMax: Record<string, number>) {
  // lobster-trace: hh.scenarios.scen12
  // lobster-trace: hh.scenarios.scen56
  const forts: Record<string, number> = {
    '3410': 1, '2910': 1, '2810': 1, '2311': 1, '2410': 1, '2210': 1,
  }
  const p = makePlacer(map, units, forts)
  const us = Object.values(units) as any[]
  const firstPac = ['4117', '4217', '4318', '4319', '4419', '4420']
  const secondCorridor = ['1408', '1508', '1608', '1708', '1808']
  const thirteenthCorridor = ['2710', '2810', '2909', '3009']
  const seventhCorridor = ['3409', '3509', '3608', '3708', '3808', '3908']
  const zhongyeCorridor = ['0108', '0109', '0210', '0211', '0312']

  const zones = {
    xuzhou1: p.land(h => mapHexDist(map, h.id, '2310') <= 1),
    second: p.land(h => secondCorridor.some(r => mapHexDist(map, h.id, r) <= 1)),
    thirteenth: p.land(h => thirteenthCorridor.some(r => mapHexDist(map, h.id, r) <= 1)),
    seventh: p.land(h => seventhCorridor.some(r => mapHexDist(map, h.id, r) <= 1)),
    sixteenth: p.land(h => mapHexDist(map, h.id, '1620') <= 1),
    firstPac: p.land(h => firstPac.some(r => mapHexDist(map, h.id, r) <= 1)),
    huayeWest: p.land(h => mapHexDist(map, h.id, '1503') <= 4),
    huayeNorth: p.land(h => h.col >= 19 && h.col <= 31 && h.row <= 3),
    huayeEast: p.land(h => h.col >= 29 && h.col <= 43 && h.row <= 4),
    huayeSouth: p.land(h => mapHexDist(map, h.id, '3413') <= 1),
    zhongye: p.land(h => zhongyeCorridor.some(r => mapHexDist(map, h.id, r) <= 1)),
    subei: p.land(h => ['4606', '4607', '4608', '4609'].some(r => mapHexDist(map, h.id, r) <= 1)),
  }
  const thirdPacMap: Record<string, string> = {
    SHEET2_KMT_R07C06: '2304',
    SHEET2_KMT_R07C07: '2508',
    SHEET2_KMT_R07C08: '2603',
    SHEET2_KMT_R07C09: '2406',
    SHEET2_KMT_R08C00: '2806',
  }

  const bengbu: string[] = []
  const twelfth: string[] = []
  const bohai: string[] = []
  const flank: string[] = []
  const reserve35: string[] = []

  // Sort fixed hexes first to avoid crowding out required fort/city slots.
  const kmt = us.filter(u => u.side === 'KMT')
  kmt.sort((a, b) => {
    const fixed = (u: any) => (u.setup.unitNo === 'HQ' || u.parentCode === 'JJ' || u.parentCode === '107' || u.parentCode === '44' || u.setup.unitNo === '238' || u.setup.unitNo === '148' || u.setup.unitNo === '181' || u.setup.unitNo === 'LB' || thirdPacMap[u.id] ? 0 : 1)
    return fixed(a) - fixed(b)
  })

  for (const u of kmt) {
    const { formation: f, parentCode: pc, unitNo: n } = u.setup
    if (f === '整编' || f === '党产物资' || u.id === 'SHEET2_KMT_R00C08' || u.id === 'SHEET2_KMT_R00C05') continue
    if (f === '第六兵团' && n !== 'HQ') { bengbu.push(u.id); continue }
    if (f === '第八兵团' && n !== '181') { bengbu.push(u.id); continue }
    if (pc === 'ZJ') { bengbu.push(u.id); continue }
    if (f === '十二兵团') { twelfth.push(u.id); continue }
    if (thirdPacMap[u.id]) { p.place(u.id, thirdPacMap[u.id]); continue }
    if (f === '徐州剿总') {
      if (n === 'HQ') p.place(u.id, '2310')
      else if (pc === 'JJ' && n === '7') p.place(u.id, '2310')
      else if (pc === 'JJ' && ['2', '16'].includes(n)) p.place(u.id, '2016')
      else if (pc === 'JJ' && ['9', '18'].includes(n)) p.place(u.id, '4505')
      else if (pc === '107') p.place(u.id, '3013')
      else if (n === 'LB') p.place(u.id, '3406')
      else p.firstFree(u.id, zones.xuzhou1)
    } else if (f === '第二兵团') {
      if (n === '238') p.place(u.id, '2617')
      else p.firstFree(u.id, zones.second)
    } else if (f === '十三兵团') {
      p.firstFree(u.id, zones.thirteenth)
    } else if (f === '第七兵团') {
      if (pc === '44') p.place(u.id, '4206')
      else if (n === '148') p.place(u.id, '2016')
      else if (u.id === 'SHEET2_KMT_R04C00') p.place(u.id, '3410')
      else p.firstFree(u.id, zones.seventh)
    } else if (f === '第六兵团' && n === 'HQ') {
      p.place(u.id, '2310')
    } else if (f === '十六兵团') {
      p.firstFree(u.id, zones.sixteenth)
    } else if (f === '第一绥区') {
      p.firstFree(u.id, zones.firstPac)
    } else if (f === '第八兵团' && n === '181') {
      p.place(u.id, '0608')
    }
  }
  // Ensure every fort hex has a KMT garrison (2910 & 2810 get a 13th AG unit via corridor above; double check).
  for (const h of Object.keys(forts)) {
    if (!p.usage.has(h)) {
      const donor = p.placed.find(d => units[d.counterId].side === 'KMT' && mapHexDist(map, d.hex, h) <= 3 && !forts[d.hex])
      if (donor) {
        const old = p.usage.get(donor.hex)!
        const u = units[donor.counterId]
        if (u.small) old.small -= 1
        else old.normal -= u.steps
        donor.hex = h
        p.usage.set(h, { side: 'KMT', normal: u.small ? 0 : u.steps, small: u.small ? 1 : 0 })
      }
    }
  }

  const onBoardPla: any[] = []
  for (const u of us.filter(u => u.side === 'PLA')) {
    const { formation: f, armyGroup: g } = u.setup
    if (f === '整编') continue
    if (f === '预备') { reserve35.push(u.id); continue }
    if (f === '渤海') { bohai.push(u.id); continue }
    if (f === '陕南' || (f === '豫西' && u.id !== 'SHEET1_PLA_R11C06') || (g === '中野' && ['二纵', '六纵'].includes(f))) {
      flank.push(u.id); continue
    }
    onBoardPla.push(u)
  }
  p.placeGrouped(onBoardPla, u => {
    const { formation: f, armyGroup: g } = u.setup
    if (f === '苏北') return { key: 'subei', pool: zones.subei }
    if (u.id === 'SHEET1_PLA_R11C06' || f === '豫皖苏' || (g === '中野' && ['一纵', '三纵', '四纵', '九纵'].includes(f))) {
      return { key: 'zhongye', pool: zones.zhongye }
    }
    if (['三纵', '两广', '冀鲁豫'].includes(f)) return { key: 'huayeWest', pool: zones.huayeWest }
    if (['七纵', '十纵', '十三纵'].includes(f)) return { key: 'huayeNorth', pool: zones.huayeNorth }
    if (['十一纵', '江淮'].includes(f)) return { key: 'huayeSouth', pool: zones.huayeSouth }
    return { key: 'huayeEast', pool: zones.huayeEast }
  })

  const waves: any[] = [
    { key: 'bengbu', side: 'KMT', label: '徐州剿总蚌埠指挥所', campaignTurn: 2, ids: bengbu, hexes: ['2424'] },
    { key: 'bohai', side: 'PLA', label: '渤海纵队', campaignTurn: 2, ids: bohai, hexes: p.land(h => h.row === 1 && h.col >= 19 && h.col <= 31) },
    { key: 'twelfth', side: 'KMT', label: '第十二兵团', campaignTurn: 3, ids: twelfth, hexes: ['0224', '0324', '0424', '0524', '0624', '0724', '0824'].filter(h => map[h] && !map[h].water) },
    { key: 'flank', side: 'PLA', label: '中野侧击急进部队', campaignTurn: 3, ids: flank, hexes: ['0018', '0019', '0020', '0021', '0022', '0023', '0024'].filter(h => map[h] && !map[h].water) },
  ]
  if (spec.reserve35CampaignTurn) {
    waves.push({
      key: 'reserve35',
      side: 'PLA',
      label: '预备第 35 军（VP -2）',
      campaignTurn: spec.reserve35CampaignTurn,
      ids: reserve35,
      hexes: p.land(h => mapHexDist(map, h.id, '2016') <= 2),
      vpPenalty: 2,
    })
  }

  return {
    initialDeployments: p.placed,
    forts,
    control: {},
    initialSupply: { ...supplyMax },
    formationOverrides: {},
    stepLosses: {},
    initialFormationLosses: {},
    queue: { bengbu, reinforcement296: ['SHEET2_KMT_R00C05'] },
    waves,
    earlyFlankEligible: flank.filter(id => ['中野二纵', '中野六纵'].includes(units[id].formation)),
    partyAssetsId: 'SHEET2_KMT_R00C07',
  }
}

export function buildScen4Pack(map: Record<string, any>, units: Record<string, any>, supplyMax: Record<string, number>) {
  // lobster-trace: hh.scenarios.scen4
  const forts: Record<string, number> = {
    '2018': 1, '2017': 1,
    '2311': 2, '2410': 2, '2210': 1, '2309': 1, '2409': 1, '2209': 1,
  }
  const p = makePlacer(map, units, forts)
  const us = Object.values(units) as any[]
  const firstPac = ['4117', '4217', '4318', '4319', '4419', '4420']
  const zones = {
    xuzhou1: p.land(h => mapHexDist(map, h.id, '2310') <= 1),
    shuangdui1: p.land(h => mapHexDist(map, h.id, '2018') <= 1),
    bengbu4: p.land(h => mapHexDist(map, h.id, '2424') <= 4),
    firstPac: p.land(h => firstPac.some(r => mapHexDist(map, h.id, r) <= 1)),
    north: p.land(h => h.col >= 19 && h.col <= 26 && h.row >= 12 && h.row <= 13),
    south: p.land(h => h.col >= 20 && h.col <= 28 && h.row >= 13 && h.row <= 16),
    zhongye: p.land(h => { const d = mapHexDist(map, h.id, '2018'); return d >= 2 && d <= 4 }),
  }
  const formationOverrides: Record<string, string> = {
    SHEET2_KMT_R02C04: '第二兵团',
    SHEET2_KMT_R05C07: '十三兵团',
    SHEET2_KMT_R05C08: '十三兵团',
  }
  const secondIds: string[] = []
  const thirteenthIds: string[] = []
  const twelfthIds: string[] = []

  const kmt = us.filter(u => u.side === 'KMT')
  kmt.sort((a, b) => {
    const pri = (u: any) => (u.id === 'SHEET2_KMT_R00C08' || u.id === 'SHEET2_KMT_R11C03' || u.setup.unitNo === '238' ? 0 : 1)
    return pri(a) - pri(b)
  })
  for (const u of kmt) {
    const { formation: f, parentCode: pc, unitNo: n } = u.setup
    if (f === '第七兵团' || f === '第三绥区' || f === '党产物资' || u.id === 'SHEET2_KMT_R00C03' || u.id === 'SHEET2_KMT_R00C04') continue
    if (n === '181' || pc === '107' || n === 'LB' || ['ZQ', 'GB'].includes(pc) && !['1', '2', '4', '9'].includes(n) && pc !== 'GB') continue
    if (pc === 'GB' && !['1', '2', '4', '9'].includes(n)) continue
    if (pc === 'JJ' && !['7', '9'].includes(n)) continue
    if (u.id === 'SHEET2_KMT_R00C08' || (pc === 'JJ' && n === '7')) p.place(u.id, '2310')
    else if (u.id === 'SHEET2_KMT_R00C00' || (f === '第六兵团' && n === 'HQ') || u.id === 'SHEET2_KMT_R00C05' || (pc === 'JJ' && n === '9') || pc === 'ZJ' || f === '第六兵团' || f === '第八兵团') {
      p.firstFree(u.id, zones.bengbu4)
    } else if (u.id === 'SHEET2_KMT_R02C04') { p.firstFree(u.id, zones.xuzhou1); secondIds.push(u.id) }
    else if (u.id === 'SHEET2_KMT_R05C07' || u.id === 'SHEET2_KMT_R05C08') { p.firstFree(u.id, zones.xuzhou1); thirteenthIds.push(u.id) }
    else if (f === '第二兵团') {
      if (n === '238') p.place(u.id, '2617')
      else p.firstFree(u.id, zones.xuzhou1)
      secondIds.push(u.id)
    } else if (f === '十三兵团') { p.firstFree(u.id, zones.xuzhou1); thirteenthIds.push(u.id) }
    else if (f === '十六兵团') p.firstFree(u.id, zones.xuzhou1)
    else if (f === '第一绥区') p.firstFree(u.id, zones.firstPac)
    else if (f === '十二兵团') { p.firstFree(u.id, zones.shuangdui1); twelfthIds.push(u.id) }
    else if (f === '徐州剿总') {
      if (pc === '72' || pc === 'XB' || pc === 'GB' || u.type.startsWith('artillery')) p.firstFree(u.id, zones.xuzhou1)
    }
  }

  const plaNorth: string[] = []
  const plaSouth: string[] = []
  const plaZhongye: string[] = []
  const onBoardPla: any[] = []
  for (const u of us.filter(u => u.side === 'PLA')) {
    const { formation: f, armyGroup: g } = u.setup
    if (f === '整编' || f === '预备') continue
    onBoardPla.push(u)
    if (g === '中野' || ['豫皖苏', '豫西', '陕南', '苏北'].includes(f)) plaZhongye.push(u.id)
    else if (['一纵', '三纵', '四纵', '八纵', '九纵', '十二纵', '两广', '渤海', '鲁中南', '冀鲁豫'].includes(f)) plaNorth.push(u.id)
    else plaSouth.push(u.id)
  }
  p.placeGrouped(onBoardPla, u => {
    const { formation: f, armyGroup: g } = u.setup
    if (g === '中野' || ['豫皖苏', '豫西', '陕南', '苏北'].includes(f)) return { key: 'zhongye', pool: zones.zhongye }
    if (['一纵', '三纵', '四纵', '八纵', '九纵', '十二纵', '两广', '渤海', '鲁中南', '冀鲁豫'].includes(f)) return { key: 'north', pool: zones.north }
    return { key: 'south', pool: zones.south }
  })

  // Apply deterministic initial step losses (5.22-5.23, 5.26, 5.31-5.33).
  const stepLosses: Record<string, number> = {}
  const initialFormationLosses: Record<string, number> = {}
  const lossGroups: Array<[string[], number, string]> = [
    [secondIds, 6, '第二兵团'],
    [thirteenthIds, 4, '十三兵团'],
    [twelfthIds, 3, '十二兵团'],
    [plaNorth, 6, '华野北阻'],
    [plaSouth, 6, '华野南击'],
    [plaZhongye, 4, '中野'],
  ]
  for (const [ids, budget, label] of lossGroups) {
    const res = applyPriorityLoss(units, ids, budget, label)
    Object.assign(stepLosses, res.losses)
    for (const [k, v] of Object.entries(res.formationLosses)) initialFormationLosses[k] = (initialFormationLosses[k] ?? 0) + v
  }

  const initialSupply = { ...supplyMax, 十二兵团: 2 }
  return {
    initialDeployments: p.placed,
    forts,
    control: {},
    initialSupply,
    formationOverrides,
    stepLosses,
    initialFormationLosses,
    queue: { bengbu: [], reinforcement296: [] },
    waves: [],
    earlyFlankEligible: [],
    partyAssetsId: null,
  }
}

export function buildScenarioPack(map: Record<string, any>, units: Record<string, any>, spec: any, supplyMax: Record<string, number>) {
  // lobster-trace: hh.scenarios.switcher
  if (spec.family === 'scen_4') return buildScen4Pack(map, units, supplyMax)
  return buildEarlyScenarioPack(map, units, spec, supplyMax)
}
