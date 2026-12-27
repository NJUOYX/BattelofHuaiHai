// E26: 3-channel audio mixer (ambient, battle, music) with master mute, scene isolation, graceful fallback, and perf stats.

const ENT_AMBIENCE_KEY = 'huaihai.ent.ambience.v1'

export function entDefaultAmbience() {
  // lobster-trace: hh.ambience.sound
  return { version: 1, masterMuted: false, ambient: 0, battle: 45, music: 0 }
}

export function entLoadAmbience(store: any) {
  // lobster-trace: hh.ambience.sound
  const base = entDefaultAmbience()
  try {
    const raw = store?.getItem?.(ENT_AMBIENCE_KEY)
    if (!raw) return base
    const p = JSON.parse(raw)
    if (!p || p.version !== 1) return base
    const clamp = (v: any, d: number) => (Number.isInteger(v) && v >= 0 && v <= 100 ? v : d)
    return {
      version: 1,
      masterMuted: p.masterMuted === true,
      ambient: clamp(p.ambient, base.ambient),
      battle: clamp(p.battle, base.battle),
      music: clamp(p.music, base.music),
    }
  } catch {
    return base
  }
}

export function entSaveAmbience(store: any, pref: any) {
  // lobster-trace: hh.ambience.sound
  try {
    if (!store?.setItem) return false
    store.setItem(ENT_AMBIENCE_KEY, JSON.stringify(pref))
    return true
  } catch {
    return false
  }
}

export function entCreateAmbienceMixer(store: any, opts: any = {}) {
  // lobster-trace: hh.ambience.sound
  // lobster-trace: hh.ambience.offline
  let pref = entLoadAmbience(store)
  let unlocked = false
  let currentScene = 'board'
  let activeLoops: Record<string, any> = {}
  const warnings: string[] = []
  const warn = (m: string) => {
    if (!warnings.includes(m)) warnings.push(m)
    if (typeof opts.onWarn === 'function') opts.onWarn(m)
  }

  const stopChannel = (ch: string) => {
    const node = activeLoops[ch]
    if (!node) return
    try { node.stop?.() } catch { /* ignore */ }
    delete activeLoops[ch]
  }
  const stopAll = () => {
    stopChannel('ambient')
    stopChannel('music')
    stopChannel('battle')
  }
  const isAudible = (ch: 'ambient' | 'battle' | 'music') => unlocked && !pref.masterMuted && pref[ch] > 0

  const startLoop = (ch: 'ambient' | 'music', scene: string) => {
    stopChannel(ch)
    if (!isAudible(ch)) return false
    try {
      if (typeof opts.createLoopPlayer === 'function') {
        activeLoops[ch] = opts.createLoopPlayer(ch, scene, pref[ch] / 100)
        activeLoops[ch]?.start?.()
        return true
      }
      // Graceful offline fallback: if Web Audio is unavailable, stay silent without throwing.
      return false
    } catch (err: any) {
      warn('音频播放降级（' + ch + '）：' + String(err?.message ?? err))
      return false
    }
  }

  return {
    getPref() { return { ...pref } },
    getScene() { return currentScene },
    isUnlocked() { return unlocked },
    getActiveChannels() { return Object.keys(activeLoops) },
    getWarnings() { return [...warnings] },
    unlock() {
      unlocked = true
      if (!pref.masterMuted) {
        if (pref.ambient > 0) startLoop('ambient', currentScene)
        if (pref.music > 0) startLoop('music', currentScene)
      }
    },
    setChannel(ch: 'ambient' | 'battle' | 'music', volume: number) {
      const v = Math.max(0, Math.min(100, Math.round(Number(volume) || 0)))
      pref[ch] = v
      entSaveAmbience(store, pref)
      if (ch === 'ambient' || ch === 'music') {
        if (isAudible(ch)) startLoop(ch, currentScene)
        else stopChannel(ch)
      }
      return { ...pref }
    },
    setMasterMuted(muted: boolean) {
      pref.masterMuted = !!muted
      entSaveAmbience(store, pref)
      if (pref.masterMuted) stopAll()
      else if (unlocked) {
        if (pref.ambient > 0) startLoop('ambient', currentScene)
        if (pref.music > 0) startLoop('music', currentScene)
      }
      return { ...pref }
    },
    switchScene(scene: string) {
      if (scene === currentScene) return { scene, active: Object.keys(activeLoops) }
      stopAll()
      currentScene = scene
      if (!pref.masterMuted && unlocked) {
        if (pref.ambient > 0) startLoop('ambient', scene)
        if (pref.music > 0) startLoop('music', scene)
      }
      return { scene, active: Object.keys(activeLoops) }
    },
    triggerBattle(cue: string) {
      if (!isAudible('battle')) return false
      stopChannel('battle')
      try {
        if (typeof opts.playBattleCue === 'function') {
          opts.playBattleCue(cue, pref.battle / 100)
          return true
        }
        return false
      } catch (err: any) {
        warn('战斗音效降级：' + String(err?.message ?? err))
        return false
      }
    },
    stopAll,
  }
}

export function entMeasurePerfStats(samples: any = {}) {
  // lobster-trace: hh.ambience.offline
  const sorted = (arr: number[]) => [...arr].filter(n => Number.isFinite(n)).sort((a, b) => a - b)
  const med = (arr: number[]) => {
    const s = sorted(arr)
    if (!s.length) return null
    const mid = Math.floor(s.length / 2)
    return s.length % 2 ? s[mid] : Math.round(((s[mid - 1] + s[mid]) / 2) * 1000) / 1000
  }
  const p95 = (arr: number[]) => {
    const s = sorted(arr)
    if (!s.length) return null
    const idx = Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)
    return s[idx]
  }
  return {
    budgetStatus: 'measured_only',
    bundleBytes: samples.bundleBytes ?? null,
    coldStartMedianMs: med(samples.coldStartMs ?? []),
    selectMedianMs: med(samples.selectMs ?? []),
    selectP95Ms: p95(samples.selectMs ?? []),
    exportMs: samples.exportMs ?? null,
    entStorageBytes: samples.entStorageBytes ?? 0,
  }
}
