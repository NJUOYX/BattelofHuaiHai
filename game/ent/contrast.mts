// E24: Historical vs simulation date-interval contrast, 3-mode map layers, and evidence-backed summary.
import { entTurnDateToIsoRange } from './archive.mts'

export function entCompareDateIntervals(histRange: string[], simRange: string[] | null) {
  // lobster-trace: hh.contrast.time
  if (!Array.isArray(histRange) || histRange.length !== 2) return 'insufficient_data'
  if (!simRange || simRange.length !== 2 || !simRange[0] || !simRange[1]) return 'not_occurred'
  const [hStart, hEnd] = histRange
  const [sStart, sEnd] = simRange
  if (sEnd < hStart) return 'early'
  if (sStart > hEnd) return 'late'
  return 'concurrent'
}

export function entCompareTimeline(scenarioSpec: any, branch: any, archiveEntries: any[]) {
  // lobster-trace: hh.contrast.time
  const startTurn = scenarioSpec?.startCampaignTurn ?? 4
  const endTurn = startTurn + (scenarioSpec?.turns ?? 4) - 1
  const campaignRange = (t: number) => {
    const dayOffset = (t - 1) * 2
    const d = new Date(Date.UTC(1948, 10, 5 + dayOffset))
    const d2 = new Date(Date.UTC(1948, 10, 6 + dayOffset))
    return [d.toISOString().slice(0, 10), d2.toISOString().slice(0, 10)]
  }
  const scenStartIso = campaignRange(startTurn)[0]
  const scenEndIso = campaignRange(endTurn)[1]
  const facts = branch?.facts ?? []
  const legacy = !!branch?.legacy

  const results = (archiveEntries ?? []).filter((e: any) => e.kind === 'event' && e.eventKey).map((e: any) => {
    const inScope = e.dateRange[0] <= scenEndIso && e.dateRange[1] >= scenStartIso
    if (!inScope) {
      return { id: e.id, title: e.title, status: 'out_of_scope', histRange: e.dateRange, simRange: null, simFrame: null, histSource: e.source + ' ' + e.locator }
    }
    const [ekKind, ekVal] = String(e.eventKey).split(':')
    let matchedFact: any = null
    if (ekKind === 'town') {
      matchedFact = facts.find((f: any) => (f.controlChanges ?? []).some((c: any) => c.hex === ekVal && c.to === 'PLA'))
    } else if (ekKind === 'annih') {
      matchedFact = facts.find((f: any) => (f.ledgerEntries ?? []).some((l: any) => l.id === 'annih:' + ekVal))
    }
    if (!matchedFact) {
      return {
        id: e.id,
        title: e.title,
        status: legacy ? 'insufficient_data' : 'not_occurred',
        histRange: e.dateRange,
        simRange: null,
        simFrame: null,
        histSource: e.source + ' ' + e.locator,
      }
    }
    const simRange = entTurnDateToIsoRange(matchedFact.date) ?? null
    const status = simRange ? entCompareDateIntervals(e.dateRange, simRange) : 'insufficient_data'
    return {
      id: e.id,
      title: e.title,
      status,
      histRange: e.dateRange,
      simRange,
      simFrame: matchedFact.frameIndex,
      histSource: e.source + ' ' + e.locator,
    }
  })
  return { scenStartIso, scenEndIso, items: results }
}

export function entBuildContrastLayers(mode: string, dateRange: string[] | null, simFrame: any, archiveEntries: any[]) {
  // lobster-trace: hh.contrast.map
  const viewMode = ['historical', 'simulation', 'overlay'].includes(mode) ? mode : 'overlay'
  const showHist = viewMode === 'historical' || viewMode === 'overlay'
  const showSim = viewMode === 'simulation' || viewMode === 'overlay'

  const histPoints: any[] = []
  const missingCoords: string[] = []
  if (showHist) {
    for (const e of archiveEntries ?? []) {
      if (dateRange && (e.dateRange[0] > dateRange[1] || e.dateRange[1] < dateRange[0])) continue
      if (e.hex) histPoints.push({ id: e.id, title: e.title, hex: e.hex, style: 'dashed-amber', verified: true })
      else missingCoords.push(e.id)
    }
  }
  const simPoints: any[] = []
  if (showSim && simFrame) {
    for (const [id, u] of Object.entries(simFrame.units ?? {}) as Array<[string, any]>) {
      if (u?.hex) simPoints.push({ id, hex: u.hex, side: u.side, steps: u.steps, style: 'solid-faction' })
    }
  }
  // Never connect scattered historical points into a fabricated frontline polyline.
  return {
    mode: viewMode,
    dateRange,
    historicalLayer: { visible: showHist, points: histPoints, connectAsLine: false, missingCoords },
    simulationLayer: { visible: showSim, points: simPoints },
    legend: [
      ...(showHist ? [{ key: 'historical', label: '已核验史料点位（虚线圆环）' }] : []),
      ...(showSim ? [{ key: 'simulation', label: '本局推演部队（实心色块）' }] : []),
    ],
  }
}

export function entBuildContrastSummary(scenarioSpec: any, branch: any, archiveEntries: any[]) {
  // lobster-trace: hh.contrast.summary
  const timeline = entCompareTimeline(scenarioSpec, branch, archiveEntries)
  const labels: Record<string, string> = {
    early: '早于史实',
    late: '晚于史实',
    concurrent: '同期发生',
    not_occurred: '本局未发生',
    insufficient_data: '证据不足，未作比较',
    out_of_scope: '超出本剧本日期范围',
  }
  const entries = timeline.items.map((it: any) => ({
    id: it.id,
    title: it.title,
    status: it.status,
    statusLabel: labels[it.status] ?? it.status,
    histRange: it.histRange,
    simRange: it.simRange,
    histSource: it.histSource,
    simFrame: it.simFrame,
    causalClaim: false,
    note: it.simFrame !== null
      ? '模拟推演对照（非历史因果）：帧 #' + it.simFrame + ' · 来源 ' + it.histSource
      : labels[it.status] ?? '无可比证据',
  }))
  return {
    disclaimer: '以下为基于规则与已核验资料的模拟推演对照，不构成历史因果推断，不影响胜负、等级或挑战。',
    entries,
  }
}
