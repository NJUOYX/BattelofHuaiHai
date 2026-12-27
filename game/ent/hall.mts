// E27: Optional Command Hall launch resolver and non-destructive slot validator.

export function entResolveLaunch(settings: any, store: any, scenarioIds: string[] = ['scen_1', 'scen_2', 'scen_3', 'scen_4', 'scen_5', 'scen_6'], validators: any = {}) {
  // lobster-trace: hh.hall.launch
  const wantHall = !!(settings?.enabled && settings?.hall && settings?.showHallOnLaunch)
  const validSlots: any[] = []
  const brokenSlots: any[] = []

  const checkSlot = (slotKey: string, label: string, scenarioId: string, isCpu: boolean) => {
    let raw: string | null = null
    try { raw = store?.getItem?.(slotKey) ?? null } catch { raw = null }
    if (!raw) return
    try {
      const fn = isCpu ? validators.parseCpu : validators.parseLocal
      if (typeof fn === 'function') {
        const res = fn(raw, scenarioId)
        const st = res?.state ?? res
        validSlots.push({ slotKey, label, scenarioId, isCpu, turn: st?.turn ?? 1, rev: st?.rev ?? 0 })
      } else {
        const p = JSON.parse(raw)
        if (!p || typeof p !== 'object') throw new Error('无效格式')
        validSlots.push({ slotKey, label, scenarioId, isCpu, turn: p?.state?.turn ?? 1, rev: p?.state?.rev ?? 0 })
      }
    } catch (err: any) {
      brokenSlots.push({ slotKey, label, scenarioId, isCpu, error: String(err?.message ?? err) })
    }
  }

  checkSlot('huaihai.cpu.scen3.v1', '剧本 3 · 人机自动档', 'scen_3', true)
  for (const sid of scenarioIds) {
    const slotKey = sid === 'scen_3' ? 'huaihai.scen3.v2' : 'huaihai.' + sid + '.v2'
    checkSlot(slotKey, sid + ' · 自动档', sid, false)
  }

  return {
    initialScreen: wantHall ? 'hall' : 'board',
    autoStartNewGame: false,
    canContinue: validSlots.length > 0,
    validSlots,
    brokenSlots,
    warning: brokenSlots.length > 0 ? '检测到 ' + brokenSlots.length + ' 个损坏槽位，未覆盖任何存档，请选择有效存档或手动开启新局。' : '',
  }
}

export function entHallEntries(settings: any, moduleFlags: any = {}) {
  // lobster-trace: hh.hall.browse
  const enabled = settings?.enabled !== false
  const make = (id: string, label: string, flagKey: string, installed: boolean = true) => {
    const on = enabled && settings?.[flagKey] !== false
    return {
      id,
      label,
      available: installed && on,
      reason: !installed ? '模块未安装或缺少数据' : !enabled ? '娱乐增强总开关已关闭' : !on ? '已在设置中停用该功能' : '',
    }
  }
  return [
    make('career', '战绩档案', 'career', moduleFlags.career !== false),
    make('medals', '勋章陈列室', 'medals', moduleFlags.medals !== false),
    make('honours', '部队战史', 'honours', moduleFlags.honours !== false),
    make('archive', '历史百科', 'archive', moduleFlags.archive !== false),
    make('contrast', '历史对照', 'contrast', moduleFlags.contrast !== false),
    make('film', '战役纪实', 'film', moduleFlags.film !== false),
    make('collection', '挑战与收藏', 'collection', moduleFlags.collection !== false),
    { id: 'review', label: 'M18 完整复盘', available: true, reason: '' },
    { id: 'settings', label: '设置与视听', available: true, reason: '' },
  ]
}
