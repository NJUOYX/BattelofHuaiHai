// Build self-contained offline Scenario 3 release bundle -> game/huaihai.html (WL).
import { readFileSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { loadCatalog } from '../data/loadCatalog.mts'
import {
  SCEN3_CALENDAR,
  SCEN3_IDS,
  CORRIDORS,
  createScen3Setup,
  finalizeRosterQueue,
  validateDeployment,
  hexDistance,
} from '../scenarios/scen_3.mts'

import { PERIPHERAL_TOWNS } from '../core/outcome.mts'
import { plaSupplySources } from '../core/supply.mts'
import { SCENARIO_SPECS, buildScenarioPack } from '../scenarios/catalog.mts'

function pickLegalHexes(catalog: any, predicate: (h: any) => boolean) {
  // lobster-trace: hh.release.offline
  return (Object.values(catalog.hexes) as any[]).filter(h => !h.impassable && predicate(h)).map(h => h.id)
}

function buildValidDeployments(catalog: any, setup: any, roster: any, forts: Record<string, number>) {
  // lobster-trace: hh.release.offline
  // lobster-trace: hh.opening.preset
  const placed: Array<{ counterId: string; hex: string }> = []
  const usage = new Map<string, { faction: string; normal: number; small: number }>()
  const place = (id: string, hex: string) => {
    const u = setup.units[id]
    const st = usage.get(hex) ?? { faction: u.faction, normal: 0, small: 0 }
    if (u.smallScale) st.small += 1
    else st.normal += u.steps
    usage.set(hex, st)
    placed.push({ counterId: id, hex })
  }
  const canFit = (u: any, hex: string) => {
    if (!catalog.hexes[hex] || catalog.hexes[hex].impassable) return false
    const st = usage.get(hex)
    if (st && st.faction !== u.faction) return false
    const mult = u.faction === 'KMT' && (forts[hex] ?? 0) > 0 ? 3 : 1
    const normal = (st?.normal ?? 0) + (u.smallScale ? 0 : u.steps)
    const small = (st?.small ?? 0) + (u.smallScale ? 1 : 0)
    return normal <= 6 * mult && small <= 3 * mult
  }
  const firstFree = (u: any, candidates: string[]) => {
    const hit = candidates.find(h => canFit(u, h))
    if (!hit) throw new Error(`无合法部署格: ${u.id} (${u.displayName})`)
    place(u.id, hit)
  }

  // Deploy KMT first so PLA flanking/distance checks see final 12th Army Group hexes
  const kmtIds = roster.deployedIds.filter((id: string) => setup.units[id].faction === 'KMT')
  const plaIds = roster.deployedIds.filter((id: string) => setup.units[id].faction === 'PLA')

  const kmtZones: Record<string, string[]> = {
    xuzhou1: pickLegalHexes(catalog, h => hexDistance(h.id, '2310') <= 1),
    xuzhou2: pickLegalHexes(catalog, h => hexDistance(h.id, '2310') <= 2),
    seventh: pickLegalHexes(catalog, h => h.id !== '3009' && hexDistance(h.id, '2910') <= 1),
    sixteenth: pickLegalHexes(catalog, h => hexDistance(h.id, '2016') <= 1),
    twelfth4: pickLegalHexes(catalog, h => hexDistance(h.id, '0824') <= 4),
    twelfth5: pickLegalHexes(catalog, h => hexDistance(h.id, '0824') <= 5),
    bengbu2: pickLegalHexes(catalog, h => hexDistance(h.id, '2424') <= 2),
    firstPac: pickLegalHexes(catalog, h => CORRIDORS.firstPacificationRoad.some(r => hexDistance(h.id, r) <= 1)),
  }

  // Sort fixed positions first
  kmtIds.sort((a: string, b: string) => {
    const ua = setup.units[a], ub = setup.units[b]
    const fixed = (u: any) => (u.unitNo === 'HQ' || u.parentCode === 'JJ' || u.parentCode === '107' || u.parentCode === '63' || u.unitNo === '148' || u.unitNo === '238' ? 0 : 1)
    return fixed(ua) - fixed(ub)
  })

  for (const id of kmtIds) {
    const u = setup.units[id]
    const { formation: f, parentCode: p, unitNo: n } = u
    if (f === '徐州剿总') {
      if (n === 'HQ' || (p === 'JJ' && n === '7')) place(id, '2310')
      else if (p === 'JJ') place(id, '2016')
      else if (p === '107') place(id, '2812')
      else if (p==='GB' && n==='1') place(id,'2311')
      else if (p==='GB' && n==='2') place(id,'2410')
      else if (p==='GB' && n==='4') place(id,'2309')
      else if (p==='GB' && n==='9') place(id,'2409')
      else firstFree(u, kmtZones.xuzhou1)
    } else if (f === '第七兵团') {
      if (p === '63') place(id, '3111')
      else if (n === '148') place(id, '2016')
      else if(n==='150')place(id,'2910')
      else if(n==='162')place(id,'2911')
      else if(n==='63')place(id,'3010')
      else firstFree(u, kmtZones.seventh)
    } else if (f === '第二兵团' && n === '238') place(id, '2617')
    else if (f === '第二兵团' || f === '十三兵团') firstFree(u, kmtZones.xuzhou2)
    else if (f === '十六兵团') firstFree(u, kmtZones.sixteenth)
    else if (f === '十二兵团') firstFree(u, u.unitType === 'armor' ? kmtZones.twelfth5 : kmtZones.twelfth4)
    else if (f === '第六兵团' && n === 'HQ') place(id, '2424')
    else if (f === '第六兵团' || f === '第八兵团') firstFree(u, kmtZones.bengbu2)
    else if (f === '第一绥区') firstFree(u, kmtZones.firstPac)
    else firstFree(u, kmtZones.xuzhou2)
  }

  const twelfthHexes = placed.filter(d => setup.units[d.counterId].formation === '十二兵团').map(d => d.hex)
  const plaZones = {
    east: pickLegalHexes(catalog, h => h.col >= 27 && h.row <= 13 && !usage.has(h.id)),
    west: pickLegalHexes(catalog, h => hexDistance(h.id, '2310') > 5 && h.col <= 23 && h.row <= 9 && !usage.has(h.id)),
    north: pickLegalHexes(catalog, h => hexDistance(h.id, '2310') > 4 && h.col >= 23 && h.row <= 10 && !usage.has(h.id)),
    south: pickLegalHexes(catalog, h => hexDistance(h.id, '3413') <= 6 && !usage.has(h.id)),
    zhongye: pickLegalHexes(catalog, h => hexDistance(h.id, '1008') <= 4 && !usage.has(h.id)),
    subei: pickLegalHexes(catalog, h => ['4606', '4607', '4608', '4609'].some(t => hexDistance(h.id, t) <= 8) && !usage.has(h.id)),
    flank: pickLegalHexes(catalog, h => twelfthHexes.some(t => hexDistance(h.id, t) <= 2) && !usage.has(h.id)),
  }
  // Prefer PLA east hexes adjacent to KMT 7th Army Group so opening battles are immediately available
  plaZones.east.sort((a, b) => hexDistance(a, '2910') - hexDistance(b, '2910'))
  plaZones.north.sort((a, b) => hexDistance(a, '2310') - hexDistance(b, '2310'))

  const plaZoneFor = (id: string, u: any): keyof typeof plaZones => {
    const { formation: f, armyGroup: g } = u
    if (f === '苏北') return 'subei'
    if (id === 'SHEET1_PLA_R11C06') return 'zhongye'
    if (f === '豫西' || f === '陕南') return 'flank'
    if (f === '豫皖苏') return 'zhongye'
    if (g === '中野') {
      if (f === '十一纵') return 'east'
      if (f === '二纵' || f === '六纵') return 'flank'
      return 'zhongye'
    }
    if (['三纵', '两广', '冀鲁豫', '渤海'].includes(f)) return 'west'
    if (['七纵', '十纵', '十三纵'].includes(f)) return 'north'
    if (['十一纵', '江淮'].includes(f)) return 'south'
    return 'east'
  }
  const bestFit = (u: any, candidates: string[], anchors: string[]) => {
    if (!anchors.length) return firstFree(u, candidates)
    let bestHex: string | null = null
    let bestScore: [number, number, number] = [Infinity, Infinity, Infinity]
    for (let i = 0; i < candidates.length; i++) {
      const h = candidates[i]
      if (!canFit(u, h)) continue
      let maxD = 0, sumD = 0
      for (const a of anchors) {
        const d = hexDistance(h, a)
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
    if (!bestHex) throw new Error(`无合法部署格: ${u.id} (${u.displayName})`)
    place(u.id, bestHex)
  }

  // Group PLA units by zone + armyGroup + formation so divisions cluster and HQs stay adjacent (<= 1 hex).
  const plaGroups = new Map<string, { zone: keyof typeof plaZones; ids: string[] }>()
  for (const id of plaIds) {
    const u = setup.units[id]
    const zone = plaZoneFor(id, u)
    const key = `${zone}|${u.armyGroup}|${u.formation}`
    const group = plaGroups.get(key) ?? { zone, ids: [] }
    group.ids.push(id)
    plaGroups.set(key, group)
  }
  for (const group of plaGroups.values()) {
    const candidates = plaZones[group.zone]
    const divs = group.ids.filter((id: string) => !setup.units[id].smallScale)
    const smallCombat = group.ids.filter((id: string) => {
      const u = setup.units[id]
      return u.smallScale && u.unitType !== 'hq' && u.unitType !== 'militia'
    })
    const hqs = group.ids.filter((id: string) => setup.units[id].unitType === 'hq')
    const militia = group.ids.filter((id: string) => setup.units[id].unitType === 'militia')

    const divHexes: string[] = []
    for (const id of divs) {
      bestFit(setup.units[id], candidates, divHexes)
      divHexes.push(placed[placed.length - 1].hex)
    }
    const combatHexes = [...divHexes]
    for (const id of smallCombat) {
      bestFit(setup.units[id], candidates, divHexes)
      combatHexes.push(placed[placed.length - 1].hex)
    }
    for (const id of hqs) {
      bestFit(setup.units[id], candidates, combatHexes)
    }
    for (const id of militia) {
      bestFit(setup.units[id], candidates, combatHexes.length ? combatHexes : divHexes)
    }
  }

  return placed
}

export function buildScenario3Data() {
  // lobster-trace: hh.release.offline
  const { catalog } = loadCatalog()
  if (!catalog) throw new Error('共享数据未通过 M0 校验')
  const playerAid = JSON.parse(readFileSync(new URL('../../assets/data/player_aid.json', import.meta.url), 'utf8'))
  const setup = createScen3Setup(catalog)
  // Valid 4-step selections for 6th & 8th Army Groups
  const roster = finalizeRosterQueue(
    catalog,
    ['SHEET2_KMT_R03C01', 'SHEET2_KMT_R03C02'],
    ['SHEET2_KMT_R07C01', 'SHEET2_KMT_R07C02']
  )
  // Scenario 3 forts (4.2): 2910/adj 3×L1 + 1×L2; 2310 adj 4×L1 + 1×L2
  const forts: Record<string, number> = {
    '2910': 2, '2810': 1, '2911': 1, '3010': 1,
    '2311': 2, '2210': 1, '2309': 1, '2410': 1, '2409': 1,
  }
  const initialDeployments = buildValidDeployments(catalog, setup, roster, forts)
  const check = validateDeployment(catalog, setup, initialDeployments, forts)
  if (!check.ok) throw new Error('剧本 3 开局校验失败: ' + check.errors.join(' | '))

  const sources=plaSupplySources(catalog.hexes)
  const map: Record<string, any> = {}
  for (const h of Object.values(catalog.hexes) as any[]) {
    map[h.id] = {
      id: h.id, source:sources.has(h.id), col: h.col, row: h.row, x: h.center.x, y: h.center.y, q: h.axial.q, r: h.axial.r,
      terrain: h.terrain, town: h.settlement?.type === 'town', village: h.settlement?.type === 'village',
      name: h.settlement?.name, water: h.impassable, n: h.neighbors, river: h.rivers, road: h.roads, rail: h.railways,
    }
  }
  const units: Record<string, any> = {}
  for (const u of Object.values(catalog.units) as any[]) {
    if (u.isMarker) continue
    const independent = u.stripeColor === 'none'
    const gun = u.unitType.startsWith('artillery')
    units[u.id] = {
      id: u.id, name: u.displayName, hex: null, side: u.faction, formation: independent ? u.id : u.faction==='PLA' ? u.armyGroup+u.formation : u.formation,
      setup:{formation:u.formation,faction:u.faction,unitNo:u.unitNo,parentCode:u.parentCode,armyGroup:u.armyGroup,unitType:u.unitType,id:u.id},
      independent, parentCode: u.parentCode, type: u.unitType, small: u.smallScale,
      ...(u.unitType==='militia'?{mode:'G'}:{}),
      steps: u.steps, maxSteps: u.steps,
      perpetual: !!u.perpetual, fatigue: 0,
      attack: gun ? 0 : (u.attack ?? u.defense ?? 0), defense: gun ? 0 : (u.defense ?? 0),
      support: gun ? u.attack : u.special === 'gold_support' ? 1 : 0,
      range: u.cmdRange ?? 3, quality: u.quality ?? 2, move: u.move ?? 0, mp: u.move ?? 0,
      status: 0, done: false, walked: 0, spent: false, isolated: false,
      backPending: u.faction === 'KMT' && u.parentCode === '63' && !u.back,
      sprite: { sheet: u.sheet, col: u.col, row: u.row },
    }
  }
  const control: Record<string, string> = {}
  for (const h of ['2201', '2603', '2905', '3401', '0002', '0601', '0603', '0903', '1104', '1605', '2005', '0206', '0108', '0312', '0608']) {
    control[h] = 'PLA'
  }

  const basePack = {
    map,
    units,
    initialDeployments,
    forts,
    control,
    supplyMax: setup.supplyMax,
    initialSupply: setup.supply,
    queue: { bengbu: roster.bengbuQueue, reinforcement296: roster.reinforcement296 },
    removedIds: roster.removedIds,
    reserveIds: roster.reserveIds,
    ids: SCEN3_IDS,
    calendar: SCEN3_CALENDAR,
    corridors: CORRIDORS,
    peripheralTowns: [...PERIPHERAL_TOWNS],
    tables: {
      PLA: catalog.tables.crtPLA.rows,
      KMT: catalog.tables.crtKMT.rows,
      prisoner: catalog.tables.prisonerTable.rows,
      scoringTable: playerAid.scoringTable,
    },
  }
  const scenarios: Record<string, any> = {
    scen_3: {
      initialDeployments,
      forts,
      control,
      initialSupply: setup.supply,
      formationOverrides: {},
      stepLosses: {},
      initialFormationLosses: {},
      queue: basePack.queue,
      waves: [],
      earlyFlankEligible: [],
      partyAssetsId: null,
    },
  }
  for (const sid of ['scen_1', 'scen_2', 'scen_4', 'scen_5', 'scen_6']) {
    scenarios[sid] = buildScenarioPack(map, units, SCENARIO_SPECS[sid], setup.supplyMax)
  }
  return { ...basePack, scenarios }
}

function buildVectorSpriteDefs(catalog: any) {
  // lobster-trace: hh.release.offline
  const parts: string[] = []
  for (const u of Object.values(catalog.units) as any[]) {
    if (u.isMarker) continue
    const raw = readFileSync(new URL('../../' + u.vectorSvg, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
    const match = raw.match(/<g transform="translate\(0,0\)">\n?([\s\S]*?)\n?<\/g>\s*<\/svg>/)
    if (!match) throw new Error('算子矢量 SVG 结构异常: ' + u.id + ' (' + u.vectorSvg + ')')
    const body = match[1]
      .replace(/\n+/g, '')
      .replaceAll(` font-family="'Arial Narrow', 'Segoe UI', 'Noto Sans SC', sans-serif"`, '')
      .replaceAll(` font-family="'Noto Sans SC', 'Microsoft YaHei', 'SimHei', sans-serif"`, ` font-family="'Noto Sans SC','Microsoft YaHei',SimHei,sans-serif"`)
    parts.push(`<symbol id="atlas-${u.id}" viewBox="6 6 188 188" font-family="'Arial Narrow','Segoe UI','Noto Sans SC',sans-serif">${body}</symbol>`)
  }
  return parts.join('')
}

export function buildRelease() {
  // lobster-trace: hh.sound.offline
  // lobster-trace: hh.release.offline
  const read = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  const svgUri = (p: string) => {
    const excluded=new Set(data.peripheralTowns.map(id=>data.map[id].name))
    const svg=read(p).replace(/<text [^>]*class="label-town"[^>]*>([^<]+)<\/text>/g,
      (tag,name)=>excluded.has(name)?tag.replace('<text ','<text style="fill:#34373c" '):tag)
    return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
  }

  const { catalog } = loadCatalog()
  if (!catalog) throw new Error('共享数据未通过 M0 校验')
  const data = buildScenario3Data()
  const campaignSrc = stripTypeScriptTypes(['../scenarios/scen_3','../scenarios/catalog','actions','field','opening','events','fullrules','history','campaign','../ai/owner','../ai/legal','../ai/evaluate','../ai/strategy','../ai/planner','../ent/moments','../ent/medals','../ent/career','../ent/honours','../ent/archive','../ent/contrast','../ent/film','../ent/ambience','../ent/hall','../ent/collection']
    .map(name=>read('core/'+name+'.mts').replace(/^import .*$/gm,'')).join('\n'))
    .replace(/^export (function|const) /gm, '$1 ')
    .replace(/[ \t]+$/gm, '')
    .trim()
  const sounds = Object.fromEntries('pick place move dice attack battle loss phase turn supply error end undo'.split(' ').map(key=>[
    key, 'data:audio/mpeg;base64,' + readFileSync(new URL('../audio/'+key+'.mp3', import.meta.url)).toString('base64')
  ]))
  const uiSrc = read('ui/release.js')
  const css = [read('ui/game.css'),read('ui/tactics.css'),read('ui/release.css')].join('\n')
  const spriteDefs = buildVectorSpriteDefs(catalog)
  const inline = [
    "'use strict';",
    'const campaignData=' + JSON.stringify(data) + ';',
    read('core/tactics.mts').replace(/^export function /gm,'function '),
    campaignSrc,
    'window.campaignApi={createCampaign,exportSave,importSave,safeImportSave,createCampaignStorage,SCENARIO_SPECS,STRATEGY_VERSION,resolveOwner,createSessionState,makeToken,checkToken,canSubmit,publicView,stateFingerprint,createCpuEnvelope,parseCpuEnvelope,createCpuStorage,planDecision,planBaselineB0,runAiLoop};',
    'window.entApi={entSafeCall,entDefaultSettings,entLoadSettings,entSaveSettings,entNextMatchId,entFreezeSnapshot,entCreateBus,entObserveCommit,entExtractStepFacts,entDetectSupplyMoments,entDetectBattleMoments,entMergePrimaryCard,entCreateBranchTracker,entMedalCatalog,entEvaluateMedals,entCommitMedals,entBuildMedalGallery,entRatingConfigs,entEvaluateGrade,entEmptyProfile,entLoadProfile,entRegisterEndgame,entSummarizeCareer,entExportProfile,entImportProfile,entBuildUnitService,entAggregateBattleCredits,entComputeHonourBoards,entArchiveCatalog,entValidateArchive,entLookupArchive,entTurnDateToIsoRange,entDateBriefing,entCompareDateIntervals,entCompareTimeline,entBuildContrastLayers,entBuildContrastSummary,entPickFilmHighlights,entCreateFilmPlan,entRenderKeepsake,entExportShareReplay,entImportShareReplay,entDefaultAmbience,entLoadAmbience,entSaveAmbience,entCreateAmbienceMixer,entMeasurePerfStats,entResolveLaunch,entHallEntries,entChallengeCatalog,entEvaluateChallenges,entTrackUndoChallenge,entCreateCollectionStore,entCompareRecords,entPrepareRematch};',
    'window.campaignData=campaignData;',
    'const soundBank=' + JSON.stringify(sounds) + ';',
    read('ui/sound.js'),
    read('ui/playback.js'),
    read('ui/atlas.js'),
    read('ui/cinema.js'),
    read('ui/command.js'),
    read('ui/quick.js'),
    read('ui/review.js'),
    read('ui/training.js'),
    read('ui/lesson.js'),
    read('ui/opponent.js'),
    read('ui/moments.js'),
    read('ui/ambience.js'),
    read('ui/hall.js'),
    read('ui/collection.js'),
    uiSrc,
  ].join('\n')

  return read('ui/release.html')
    .replace('<defs id="spriteDefs"></defs>', () => '<defs>'+spriteDefs+'</defs>')
    .replace('BOARD_URI', () => svgUri('../assets/vector/map_full.svg'))
    .replace('/*CSS*/', () => css)
    .replace('/*GAME*/', () => inline)
}

if (import.meta.main) {
  writeFileSync(new URL('../huaihai.html', import.meta.url), buildRelease())
}
