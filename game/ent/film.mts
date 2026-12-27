// E25: Documentary highlights, playback plans, 4 offline keepsake exports (XSS-escaped), and read-only share replay (512 KB max).

const ENT_SHARE_MAX_BYTES = 512 * 1024
const ENT_SHARE_SCHEMA = 1

function entEscapeHtml(t: any) {
  // lobster-trace: hh.film.keepsake
  return String(t ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function entPickFilmHighlights(branch: any, maxCount: number = 5) {
  // lobster-trace: hh.film.pick
  const raw = Array.isArray(branch?.moments) ? branch.moments : []
  if (!raw.length) return []
  const byKey = new Map<string, any>()
  for (const m of raw) {
    // Merge same battle / same frame events keeping highest priority.
    const key = (m.evidenceRefs?.[0] && String(m.evidenceRefs[0]).startsWith('battle:'))
      ? String(m.evidenceRefs[0])
      : m.id || (m.type + ':' + m.startFrame + ':' + (m.hex ?? ''))
    const prev = byKey.get(key)
    if (!prev || m.priority > prev.priority) byKey.set(key, m)
  }
  const unique = [...byKey.values()]
  // Pick top N by priority DESC, involved units DESC, startFrame ASC
  const ranked = [...unique].sort((a, b) =>
    (b.priority - a.priority) ||
    ((b.unitIds?.length ?? 0) - (a.unitIds?.length ?? 0)) ||
    (a.startFrame - b.startFrame)
  )
  const picked = ranked.slice(0, Math.max(0, maxCount))
  // Playback order: chronological startFrame ASC
  picked.sort((a, b) => a.startFrame - b.startFrame)
  return picked
}

export function entCreateFilmPlan(mode: string, highlights: any[], reviewFrameCount: number = 0, archiveEntries: any[] = []) {
  // lobster-trace: hh.film.play
  const safeMode = ['highlight', 'documentary', 'full'].includes(mode) ? mode : 'highlight'
  if (safeMode === 'full') {
    return {
      mode: 'full',
      totalMs: reviewFrameCount * 1200,
      chapters: [],
      usesFullReview: true,
      writesCareer: false,
    }
  }
  const items = Array.isArray(highlights) ? highlights : []
  if (!items.length) {
    return {
      mode: safeMode,
      totalMs: 0,
      chapters: [],
      emptyMessage: '当前无重大战果记录，可查看战果摘要或 M18 完整复盘。',
      writesCareer: false,
    }
  }
  // When events are abundant (5), highlight targets 30-60s (40s) and documentary targets 2-5min (150s).
  // Short games never pad with repeated shots.
  const perShotMs = safeMode === 'highlight'
    ? Math.max(6000, Math.min(12000, Math.round(40000 / items.length)))
    : Math.max(24000, Math.min(60000, Math.round(150000 / items.length)))
  const chapters = items.map((m: any, idx: number) => {
    const hist = archiveEntries.find((e: any) => e.hex && e.hex === m.hex && e.verificationStatus === 'verified')
    return {
      order: idx + 1,
      id: m.id,
      title: m.title,
      turn: m.turn,
      frameIndex: m.startFrame,
      hex: m.hex ?? null,
      durationMs: perShotMs,
      narration: '第 ' + m.turn + ' 回合，' + m.title + '（' + (m.detail || '模拟推演记录') + '）。' +
        (safeMode === 'documentary' && hist ? ' 相关史料背景：' + hist.summary : ''),
    }
  })
  const totalMs = chapters.reduce((acc: number, c: any) => acc + c.durationMs, 0)
  return { mode: safeMode, totalMs, chapters, usesFullReview: false, writesCareer: false }
}

export function entRenderKeepsake(kind: string, payload: any = {}) {
  // lobster-trace: hh.film.keepsake
  const title = entEscapeHtml(payload.title || '淮海战役战果纪实')
  const scenario = entEscapeHtml(payload.scenarioTitle || payload.scenarioId || '剧本 3')
  const seat = entEscapeHtml(payload.seatLabel || payload.seat || '双人推演')
  const result = entEscapeHtml(payload.resultLabel || '进行中')
  const scope = entEscapeHtml(payload.scopeText || '模拟推演 · 统计仅限本机当前记录')
  const vpText = entEscapeHtml(payload.vpText || 'VP 0 / 0')
  const highlights = (payload.highlights ?? []).map((h: any) => ({
    turn: entEscapeHtml(h.turn),
    title: entEscapeHtml(h.title),
    detail: entEscapeHtml(h.detail),
  }))

  if (kind === 'scorecard' || kind === 'poster') {
    const h = 240 + highlights.length * 42
    const rows = highlights.map((item: any, i: number) =>
      `<text x="36" y="${195 + i * 38}" fill="#2b2418" font-size="14">T${item.turn} · ${item.title} — ${item.detail}</text>`
    ).join('')
    const bg = kind === 'poster' ? '#2c2217' : '#f4eee0'
    const fg = kind === 'poster' ? '#f6ebd0' : '#2b2418'
    const accent = kind === 'poster' ? '#d9a441' : '#8d2d22'
    const rowColor = kind === 'poster' ? '#f0e2c0' : '#2b2418'
    const content = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="${h}" viewBox="0 0 760 ${h}">` +
      `<rect width="760" height="${h}" fill="${bg}"/>` +
      `<rect x="16" y="16" width="728" height="${h - 32}" fill="none" stroke="${accent}" stroke-width="2"/>` +
      `<text x="36" y="54" fill="${accent}" font-size="13">模拟推演 · ${scope}</text>` +
      `<text x="36" y="92" fill="${fg}" font-size="28" font-weight="bold">${title}</text>` +
      `<text x="36" y="128" fill="${fg}" font-size="16">${scenario} · 阵营 ${seat} · ${result}</text>` +
      `<text x="36" y="156" fill="${fg}" font-size="15">${vpText}</text>` +
      `<g fill="${rowColor}">${rows.replaceAll('fill="#2b2418"', '')}</g>` +
      `</svg>`
    return { mime: 'image/svg+xml;charset=utf-8', ext: 'svg', content }
  }

  if (kind === 'newspaper' || kind === 'booklet') {
    const itemsHtml = highlights.length
      ? highlights.map((item: any) => `<li><b>第 ${item.turn} 回合 · ${item.title}</b>：${item.detail}</li>`).join('')
      : '<li>暂无重大战果条目</li>'
    const heading = kind === 'newspaper' ? '战役号外' : '静态纪念册'
    const content = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${title}</title>` +
      `<style>body{font-family:serif;background:#f3ecdc;color:#221c12;max-width:780px;margin:24px auto;padding:24px;border:2px solid #5c4623}` +
      `.tag{color:#8b2c22;font-size:13px;border-bottom:1px solid #99855e;padding-bottom:6px}` +
      `h1{margin:12px 0}ul{line-height:1.8}</style>` +
      `<div class="tag">${heading} · 模拟推演 · ${scope}</div>` +
      `<h1>${title}</h1>` +
      `<p>剧本：${scenario}　阵营：${seat}　结果：<b>${result}</b>　${vpText}</p>` +
      `<h2>关键进程</h2><ul>${itemsHtml}</ul>` +
      `<footer><small>离线静态生成，不依赖网络资源；自定义文字已转义。</small></footer></html>`
    return { mime: 'text/html;charset=utf-8', ext: 'html', content }
  }

  throw new Error('未知纪念导出类型：' + String(kind))
}

export function entExportShareReplay(state: any, branch: any, meta: any = {}) {
  // lobster-trace: hh.film.share
  // Strip RNG seed/cursor/undo/pending/profile/notes and any executable fields.
  const review = state?.review
  const safeFrames = (review?.frames ?? []).map((f: any) => ({
    turn: f.turn,
    phase: f.phase,
    kind: f.kind,
    actor: f.actor ?? null,
    loss: Array.isArray(f.loss) ? [f.loss[0] | 0, f.loss[1] | 0] : [0, 0],
    vp: Array.isArray(f.vp) ? [f.vp[0] | 0, f.vp[1] | 0] : [0, 0],
    units: (f.units ?? []).map((u: any) => [u[0], u[1], u[2], String(u[3] ?? '').slice(0, 40)]),
    control: (f.control ?? []).map((c: any) => [c[0], c[1]]),
    forts: (f.forts ?? []).map((x: any) => [x[0], x[1]]),
  }))
  const doc = {
    shareSchemaVersion: ENT_SHARE_SCHEMA,
    readOnly: true,
    scenarioId: state?.scenarioId ?? 'scen_3',
    turn: state?.turn ?? 1,
    vp: { PLA: state?.vp?.PLA ?? 0, KMT: state?.vp?.KMT ?? 0 },
    outcome: state?.outcome ? { winner: state.outcome.winner, reason: state.outcome.reason, clause: state.outcome.clause } : null,
    title: String(meta.title ?? '').slice(0, 80),
    highlights: entPickFilmHighlights(branch, 5).map((m: any) => ({
      id: m.id, type: m.type, turn: m.turn, startFrame: m.startFrame, hex: m.hex ?? null, title: String(m.title ?? '').slice(0, 60),
    })),
    frames: safeFrames,
    exportedAt: new Date().toISOString(),
  }
  const raw = JSON.stringify(doc)
  const bytes = new TextEncoder().encode(raw).length
  if (bytes > ENT_SHARE_MAX_BYTES) {
    throw new Error('分享复盘超出容量上限（' + ENT_SHARE_MAX_BYTES + ' 字节）')
  }
  return { raw, bytes, maxBytes: ENT_SHARE_MAX_BYTES }
}

export function entImportShareReplay(raw: string, map: any, catalogUnits: any) {
  // lobster-trace: hh.film.share
  if (typeof raw !== 'string' || !raw.trim()) return { ok: false, error: '分享文件内容为空' }
  const bytes = new TextEncoder().encode(raw).length
  if (bytes > ENT_SHARE_MAX_BYTES) return { ok: false, error: '分享文件超过 512 KB 限制' }
  if (/<script|javascript:|onerror=|onload=/i.test(raw)) return { ok: false, error: '检测到非法可执行内容，已拒绝' }
  let parsed: any
  try { parsed = JSON.parse(raw) } catch { return { ok: false, error: '分享文件 JSON 损坏' } }
  if (!parsed || typeof parsed !== 'object' || parsed.shareSchemaVersion !== ENT_SHARE_SCHEMA || parsed.readOnly !== true) {
    return { ok: false, error: '分享文件版本不受支持：' + String(parsed?.shareSchemaVersion) }
  }
  if ('seed' in parsed || 'cursor' in parsed || 'undo' in parsed || 'profile' in parsed || 'notes' in parsed) {
    return { ok: false, error: '分享文件包含禁止字段' }
  }
  if (!Array.isArray(parsed.frames)) return { ok: false, error: '缺少复盘帧数据' }
  for (const f of parsed.frames) {
    if (!f || !Number.isInteger(f.turn) || f.turn < 1 || !Array.isArray(f.units)) {
      return { ok: false, error: '复盘帧结构无效' }
    }
    for (const u of f.units) {
      if (!Array.isArray(u) || !Object.hasOwn(catalogUnits, u[0]) || (u[1] !== null && !Object.hasOwn(map, u[1]))) {
        return { ok: false, error: '复盘帧包含非法单位或格号：' + String(u?.[0]) + '@' + String(u?.[1]) }
      }
    }
    for (const c of f.control ?? []) {
      if (!Array.isArray(c) || !Object.hasOwn(map, c[0]) || (c[1] !== null && c[1] !== 'PLA' && c[1] !== 'KMT')) {
        return { ok: false, error: '复盘帧控制权格号无效：' + String(c?.[0]) }
      }
    }
  }
  return { ok: true, replay: parsed, canRegisterCareer: false }
}
