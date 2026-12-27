// E23: Verified offline historical encyclopedia & campaign archive.
// Every published entry carries source, locator, dateRange, verificationStatus, and mediaBasis.

const ENT_ARCHIVE_ENTRIES: any[] = [
  // Locations (Scenario 3 core)
  { id: 'loc.2310', kind: 'location', title: '徐州（2310）', hex: '2310', dateRange: ['1948-11-05', '1948-12-01'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '1.21 / 1.3 徐州难民 / 占领徐州', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '津浦与陇海铁路交汇重镇，蒋军徐州剿总初始驻地，占领徐州计 +2 VP。', links: ['form.kmt.xz', 'person.liuzhi', 'person.duyuming', 'evt.xuzhou_capture'] },
  { id: 'loc.2910', kind: 'location', title: '碾庄集（2910）', hex: '2910', dateRange: ['1948-11-11', '1948-11-22'], scenarioIds: ['scen_2', 'scen_3', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '4.2 剧本 3 初始部署', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '陇海线东段要地，剧本 3 中蒋军第七兵团核心设防阵地。', links: ['form.kmt.7th', 'person.huangbaitao', 'evt.nianzhuan_phase'] },
  { id: 'loc.2016', kind: 'location', title: '宿县（2016）', hex: '2016', dateRange: ['1948-11-05', '1948-11-16'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '1.21 补给源 / 1.3 徐蚌会战失利', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '津浦线徐蚌段关键补给源与交通节点。', links: ['loc.2310', 'loc.2424', 'evt.suxian_cut'] },
  { id: 'loc.2424', kind: 'location', title: '蚌埠（2424）', hex: '2424', dateRange: ['1948-11-05', '1949-01-10'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '1.21 / 1.24 突然胜利', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '蒋军南线主要补给源与增援集结地，被解放军占领即触发突然胜利。', links: ['loc.2016', 'form.kmt.6th', 'form.kmt.8th'] },
  { id: 'loc.2018', kind: 'location', title: '双堆集（2018）', hex: '2018', dateRange: ['1948-11-23', '1948-12-15'], scenarioIds: ['scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '5.0 剧本 4 / 6.0 剧本 5', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '淮海战役第二阶段主战场，第十二兵团活动与被围区域。', links: ['form.kmt.12th', 'evt.shuangduiji_phase'] },
  { id: 'loc.4117', kind: 'location', title: '淮阴（4117）', hex: '4117', dateRange: ['1948-11-05', '1949-01-10'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '1.21 补给源 / 2.27 第一绥区', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '苏北蒋军补给源之一，第一绥区防区核心。', links: ['loc.2424'] },

  // Formations
  { id: 'form.kmt.xz', kind: 'formation', title: '徐州剿总', dateRange: ['1948-11-05', '1948-12-01'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '1.12 / 1.23', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '蒋军最高战区指挥机构，离开徐州（2310）后搭载补给上限降为 9。', links: ['loc.2310', 'person.liuzhi', 'person.duyuming'] },
  { id: 'form.kmt.7th', kind: 'formation', title: '第七兵团', dateRange: ['1948-11-05', '1948-11-22'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '2.24 / 4.2', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '由黄百韬指挥，在徐东与碾庄集一线同华野激战。', links: ['loc.2910', 'person.huangbaitao', 'evt.nianzhuan_phase'] },
  { id: 'form.kmt.2nd', kind: 'formation', title: '第二兵团', dateRange: ['1948-11-05', '1949-01-10'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '2.22 / 4.2', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '徐州西侧主力兵团，负责机动增援与打通徐东通道。', links: ['loc.2310', 'person.qiuqingquan'] },
  { id: 'form.kmt.12th', kind: 'formation', title: '第十二兵团', dateRange: ['1948-11-11', '1948-12-15'], scenarioIds: ['scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '4.2 / 1.3 廖运周', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '自豫南东进增援徐蚌战场，涉廖运周起义等关键事件。', links: ['loc.2018', 'evt.liao_yunzhou'] },
  { id: 'form.kmt.6th', kind: 'formation', title: '第六兵团', dateRange: ['1948-11-05', '1949-01-10'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '2.25 / 4.51', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '在蚌埠方向集结的北上增援兵团。', links: ['loc.2424'] },
  { id: 'form.kmt.8th', kind: 'formation', title: '第八兵团', dateRange: ['1948-11-05', '1949-01-10'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '2.29 / 4.51', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '协同第六兵团自南线向北机动的增援兵团。', links: ['loc.2424'] },
  { id: 'form.kmt.16th', kind: 'formation', title: '第十六兵团', dateRange: ['1948-11-05', '1949-01-10'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '2.26 / 1.3 孙飞将军元良', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '布防宿县、蒙城方向，受“孙飞将军元良”事件约束。', links: ['loc.2016'] },
  { id: 'form.pla.11z_zy', kind: 'formation', title: '中野第十一纵队', dateRange: ['1948-11-05', '1949-01-10'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '1.3 王张十一纵', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '原属中野编制；自 1948-12-05 起或满足条件时转归华野编制。', links: ['evt.wang_zhang'] },

  // Persons (distinct IDs even if names overlap)
  { id: 'person.liuzhi', kind: 'person', title: '刘峙', disambig: '徐州剿总总司令', dateRange: ['1948-11-05', '1948-11-11'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '1.3 杜聿明', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '1948 年 11 月 11-12 日前担任徐州剿总指挥，关联主力恐惧症规则。', links: ['form.kmt.xz', 'person.duyuming'] },
  { id: 'person.duyuming', kind: 'person', title: '杜聿明', disambig: '徐州剿总副总司令', dateRange: ['1948-11-11', '1949-01-10'], scenarioIds: ['scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '1.3 杜聿明', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '1948 年 11 月 11-12 日替换刘峙，此后主力恐惧症永久失效。', links: ['form.kmt.xz', 'evt.du_yuming'] },
  { id: 'person.huangbaitao', kind: 'person', title: '黄百韬', disambig: '第七兵团司令', dateRange: ['1948-11-05', '1948-11-22'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '2.24 第七兵团', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '率第七兵团自徐东向碾庄集收缩防御。', links: ['form.kmt.7th', 'loc.2910'] },
  { id: 'person.qiuqingquan', kind: 'person', title: '邱清泉', disambig: '第二兵团司令', dateRange: ['1948-11-05', '1949-01-10'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '2.22 第二兵团', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '率第二兵团担任徐州主力机动与东援任务。', links: ['form.kmt.2nd'] },
  { id: 'person.zhangkexia', kind: 'person', title: '张克侠 / 何基沣', disambig: '第三绥区副司令', dateRange: ['1948-11-07', '1948-11-08'], scenarioIds: ['scen_1', 'scen_2', 'scen_5', 'scen_6'], source: 'docs/player_aid.md', locator: '事件卡 #7', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '准备阶段三绥区邻敌时触发额外政治攻势（骰点 +1）。', links: ['evt.zhang_he'] },

  // Campaign events with unified hex/date definitions for E24 contrast
  { id: 'evt.haizhou_refugees', kind: 'event', title: '海州难民阻塞道路', hex: '4206', dateRange: ['1948-11-05', '1948-11-18'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_5', 'scen_6'], source: 'docs/player_aid.md', locator: '事件卡 #1', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '1–5 回合连云港至徐州直通道路无效，4–7 回合徐州至蚌埠直通道路无效。', links: ['loc.2310'] },
  { id: 'evt.zhang_he', kind: 'event', title: '张克侠、何基沣起义窗口', hex: '2508', dateRange: ['1948-11-07', '1948-11-08'], scenarioIds: ['scen_1', 'scen_2', 'scen_5', 'scen_6'], source: 'docs/player_aid.md', locator: '事件卡 #7', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '徐东开战初期第三绥区防线动摇窗口。', links: ['person.zhangkexia'] },
  { id: 'evt.du_yuming', kind: 'event', title: '杜聿明接任指挥', hex: '2310', dateRange: ['1948-11-11', '1948-11-12'], scenarioIds: ['scen_3', 'scen_5', 'scen_6'], source: 'docs/player_aid.md', locator: '事件卡 #4', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '徐州剿总主官更替，主力恐惧症解除。', links: ['person.duyuming', 'loc.2310'] },
  { id: 'evt.nianzhuan_phase', kind: 'event', title: '碾庄集围歼战', hex: '2910', eventKey: 'annih:第七兵团', dateRange: ['1948-11-11', '1948-11-22'], scenarioIds: ['scen_2', 'scen_3', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '4.0 剧本 3 / 1.3', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '淮海战役第一阶段围绕碾庄集对第七兵团的围歼作战。', links: ['loc.2910', 'form.kmt.7th'] },
  { id: 'evt.suxian_cut', kind: 'event', title: '宿县交通线截断', hex: '2016', eventKey: 'town:2016', dateRange: ['1948-11-15', '1948-11-16'], scenarioIds: ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '1.21 / 1.3 徐蚌会战失利', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '解放军夺取宿县（2016）切断徐蚌陆上联系。', links: ['loc.2016'] },
  { id: 'evt.liao_yunzhou', kind: 'event', title: '廖运周事件窗口', hex: '2018', dateRange: ['1948-11-25', '1948-11-28'], scenarioIds: ['scen_4', 'scen_5', 'scen_6'], source: 'docs/player_aid.md', locator: '事件卡 #8', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '第十二兵团邻敌时可移除 14/85 军单位并增加补员。', links: ['form.kmt.12th'] },
  { id: 'evt.shuangduiji_phase', kind: 'event', title: '双堆集决战', hex: '2018', eventKey: 'annih:十二兵团', dateRange: ['1948-11-23', '1948-12-15'], scenarioIds: ['scen_4', 'scen_5', 'scen_6'], source: 'docs/rules_huaihai.md', locator: '5.0 / 6.0', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '围绕双堆集对第十二兵团的合围与决战。', links: ['loc.2018', 'form.kmt.12th'] },
  { id: 'evt.xuzhou_capture', kind: 'event', title: '徐州易手', hex: '2310', eventKey: 'town:2310', dateRange: ['1948-12-01', '1948-12-02'], scenarioIds: ['scen_4', 'scen_5', 'scen_6'], source: 'docs/player_aid.md', locator: '事件卡 #10', verificationStatus: 'verified', mediaBasis: 'vector_map', summary: '徐州（2310）被占领后蒋军空军减力、解放军炮兵逐回合恢复。', links: ['loc.2310'] },
  { id: 'evt.wang_zhang', kind: 'event', title: '王张十一纵改隶', dateRange: ['1948-12-05', '1948-12-06'], scenarioIds: ['scen_4', 'scen_5', 'scen_6'], source: 'docs/player_aid.md', locator: '事件卡 #9', verificationStatus: 'verified', mediaBasis: 'text_only', summary: '满足日期且第十二兵团被全歼后，中野十一纵视为华野编制。', links: ['form.pla.11z_zy'] },
]

export function entArchiveCatalog() {
  // lobster-trace: hh.archive.source
  return ENT_ARCHIVE_ENTRIES
}

export function entValidateArchive(entries: any[]) {
  // lobster-trace: hh.archive.source
  const errors: string[] = []
  const seen = new Set<string>()
  const validMedia = new Set(['text_only', 'vector_map', 'cc0_local', 'licensed'])
  for (const e of entries ?? []) {
    const id = e?.id || '<unknown>'
    if (!e?.id || seen.has(e.id)) errors.push(id + ': 标识缺失或重复')
    seen.add(e?.id)
    if (!e?.source || !e?.locator) errors.push(id + ': 缺少来源或定位')
    if (!Array.isArray(e?.dateRange) || e.dateRange.length !== 2 || !e.dateRange[0] || !e.dateRange[1]) {
      errors.push(id + ': 缺少有效日期区间')
    }
    if (e?.verificationStatus !== 'verified') errors.push(id + ': 条目未核验，禁止作为史实展示')
    if (e?.image && !validMedia.has(e?.mediaBasis)) errors.push(id + ': 图像缺少授权使用依据')
    if (!validMedia.has(e?.mediaBasis)) errors.push(id + ': 媒体依据无效')
  }
  return { ok: errors.length === 0, errors }
}

export function entLookupArchive(query: string = '', scenarioId?: string) {
  // lobster-trace: hh.archive.entry
  const q = String(query ?? '').trim().toLowerCase()
  return ENT_ARCHIVE_ENTRIES.filter((e: any) => {
    if (scenarioId && !e.scenarioIds.includes(scenarioId)) return false
    if (!q) return true
    return (
      e.id.toLowerCase() === q ||
      e.title.toLowerCase().includes(q) ||
      (e.hex && e.hex.toLowerCase() === q) ||
      (e.disambig && e.disambig.toLowerCase().includes(q)) ||
      (e.summary && e.summary.toLowerCase().includes(q))
    )
  })
}

export function entTurnDateToIsoRange(turnDate: any) {
  // lobster-trace: hh.archive.date
  if (!turnDate || !turnDate.month || !turnDate.days) return null
  const monthMap: Record<string, string> = { '11月': '1948-11', '12月': '1948-12', '1月': '1949-01' }
  const ym = monthMap[turnDate.month]
  if (!ym) return null
  const m = String(turnDate.days).match(/(\d+)\s*-\s*(\d+)/)
  if (!m) return null
  const pad = (n: string) => n.padStart(2, '0')
  return [ym + '-' + pad(m[1]), ym + '-' + pad(m[2])]
}

export function entDateBriefing(scenarioSpec: any, turnDate: any, seenKeys: string[] = [], enabled: boolean = true) {
  // lobster-trace: hh.archive.date
  if (!enabled) return { show: false, entries: [], seenKeys, range: null }
  const range = entTurnDateToIsoRange(turnDate)
  if (!range) return { show: false, entries: [], seenKeys, range: null }
  const [start, end] = range
  const sid = scenarioSpec?.id ?? 'scen_3'
  const matches = ENT_ARCHIVE_ENTRIES.filter((e: any) => {
    if (e.kind !== 'event' || !e.scenarioIds.includes(sid)) return false
    return e.dateRange[0] <= end && e.dateRange[1] >= start
  })
  const key = sid + ':' + start + '..' + end
  if (!matches.length || seenKeys.includes(key)) {
    return { show: false, entries: matches, seenKeys, range, key }
  }
  return {
    show: true,
    key,
    range,
    entries: matches,
    seenKeys: [...seenKeys, key],
    columns: {
      historical: matches.map((e: any) => ({ id: e.id, title: e.title, summary: e.summary, source: e.source + ' ' + e.locator })),
      simulation: '本局推演进度由当前棋盘裁决记录决定，不替代史实。',
    },
  }
}
