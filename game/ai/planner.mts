// Tactical AI planner (A2), safe loop/progress guards (A3), and paired B0 benchmark (A4).
import { resolveOwner, createSessionState, publicView, stateFingerprint, makeToken, AI_STRATEGY_VERSION } from './owner.mts'
import { legalOpening, legalPending, legalLogistics, legalReinforce, legalField, legalAttacks, legalMoves } from './legal.mts'
import { evaluateAttackDist, pickDefendOptions, compareStable } from './evaluate.mts'

import {campaignPlan,searchProfile,defenseReply,rankEngagement,chooseManeuver,attackOrder} from './strategy.mts'

export const STRATEGY_VERSION = AI_STRATEGY_VERSION

function makeReason(goal: string, unitIds: string[], hexes: string[], evidence: string[]) {
  // lobster-trace: hh.ai.session
  return { goal, unitIds, hexes, evidence }
}

function wrapCommand(token: any, actor: string, command: any, reason: any) {
  // lobster-trace: hh.ai.legal
  return { token, actor, decision: { kind: 'command', command }, reason }
}

function wrapPassShared(token: any, actor: string, reason: any) {
  // lobster-trace: hh.ai.owner
  return { token, actor, decision: { kind: 'passShared' }, reason }
}

function scoreDestinationHex(game: any, view: any, u: any, dest: string) {
  // lobster-trace: hh.ai.score
  // lobster-trace: hh.ai.formation
  const info = game.selectHex(view, dest)
  const foe = u.side === 'PLA' ? 'KMT' : 'PLA'
  let score = 0
  // Immediate victory checks
  if (u.side === 'PLA' && dest === '2424') return 1000
  if (u.side === 'PLA' && view.events?.mainForcePhobia && game.dist(dest, '2310') === 1) return 1000
  // KMT must urgently protect/block Bengbu (2424) when PLA is close
  if (u.side === 'KMT') {
    const plaNearBengbu = game.list(view).some((v: any) => v.hex && v.side === 'PLA' && game.dist(v.hex, '2424') <= 2)
    if (plaNearBengbu) {
      if (dest === '2424') return 900
      if (game.dist(dest, '2424') < game.dist(u.hex, '2424')) score += 60
    }
  }
  // Uncontrolled town capture value
  if (info.hex.town && info.control !== u.side) {
    if (dest === '2310') score += 140
    else if (dest === '2016') score += 100
    else score += 75
  }
  // Move toward primary strategic objective
  const enemies = game.list(view).filter((v: any) => v.hex && v.side === foe)
  if (u.side === 'PLA') {
    const targets = ['2910', '2310', '2424']
    const bestOld = Math.min(...targets.map(t => game.dist(u.hex, t)))
    const bestNew = Math.min(...targets.map(t => game.dist(dest, t)))
    score += (bestOld - bestNew) * 14
    if (enemies.length) {
      const eOld = Math.min(...enemies.map((e: any) => game.dist(u.hex, e.hex)))
      const eNew = Math.min(...enemies.map((e: any) => game.dist(dest, e.hex)))
      score += (eOld - eNew) * 8
    }
  } else {
    const relieve = Object.keys(view.surroundedSince ?? {}).length ? '2910' : '2310'
    score += (game.dist(u.hex, relieve) - game.dist(dest, relieve)) * 10
    if (u.type === 'hq' && u.formation === '十六兵团' && view.sunYuanliang) {
      score += (game.dist(u.hex, view.sunYuanliang) - game.dist(dest, view.sunYuanliang)) * 30
    }
  }
  // Avoid leaving forts, Bengbu, or exposing HQ/artillery into enemy ZOC
  if (view.forts?.[u.hex] && game.at(view, u.hex).length <= 1) score -= 220
  if (u.hex === '2424' && u.side === 'KMT' && game.at(view, '2424').length <= 1) score -= 300
  if ((u.type === 'hq' || u.type.startsWith('artillery')) && game.zoc(view, foe).has(dest)) score -= 80
  if (view.options?.assembly && u.side === 'KMT' && ['第六兵团', '第八兵团'].includes(u.formation) && (view.queue?.bengbu?.length ?? 0) > 0 && game.dist('2424', dest) > 2) {
    score -= 250
  }
  return score
}

function choosePendingProposal(game: any, view: any, token: any, actor: string, level:string) {
  // lobster-trace: hh.ai.pending
  const p = view.pending
  if (!p) return null
  if (p.kind === 'defend') {
    const def = level==='hard'?defenseReply(game,view,p):pickDefendOptions(game, view, p)
    return wrapCommand(token, actor, { type: 'defend', ...def, version: token.rev },
      makeReason('守方确认支援并应战', [], [p.to], ['已按六面表评估守方支援']))
  }
  const cands = legalPending(view, actor)
  if (!cands.length) return null // corrupt empty pending -> pause for human takeover
  if (p.kind === 'loss') {
    const sorted = [...cands].sort((a, b) => {
      const ua = view.units[a.value], ub = view.units[b.value]
      const cost = (u: any) => (u.type === 'hq' ? 1000 : 0) + (u.attack ?? 0) + (u.defense ?? 0) - (u.status ?? 0) * 1.5
      return cost(ua) - cost(ub) || a.value.localeCompare(b.value)
    })
    return wrapCommand(token, actor, sorted[0],
      makeReason('分配损失，优先保留指挥部与主力', [sorted[0].value], [], ['按战力与指挥重要性排序']))
  }
  if (p.kind === 'retreat' || p.kind === 'evade') {
    const unit = view.units[p.id ?? p.ids?.[0]]
    const foe = actor === 'PLA' ? 'KMT' : 'PLA'
    const enemies = game.list(view).filter((u: any) => u.hex && u.side === foe)
    const scored = cands.map(cmd => {
      const h = cmd.value
      const info = game.selectHex(view, h)
      const minFoe = enemies.length ? Math.min(...enemies.map((e: any) => game.dist(h, e.hex))) : 10
      const friendly=level==='baseline'||level==='easy'?0:game.list(view).filter((u:any)=>u.side===actor&&u.hex&&!(p.ids??[p.id]).includes(u.id)&&game.dist(h,u.hex)<=1).length
      const sc = friendly*12 + minFoe * 10 + (info.hex.town && info.control === actor ? 25 : 0) + (info.fort > 0 && actor === 'KMT' ? 20 : 0)
      return { cmd, score: sc }
    }).sort(compareStable)
    return wrapCommand(token, actor, scored[0].cmd,
      makeReason('选择安全撤退格', unit ? [unit.id] : [], [scored[0].cmd.value], ['远离敌军并靠近友方据点']))
  }
  if (p.kind === 'advance') {
    const to = view.battle?.to
    const isTown = to ? game.selectHex(view, to).hex.town : false
    const nonSkip = cands.filter(c => c.value !== 'skip' && view.units[c.value]?.type !== 'hq')
    if ((isTown||level==='hard'&&to&&!game.zoc(view,game.enemy(actor)).has(to)&&game.list(view).some((u:any)=>u.side===actor&&u.hex&&game.dist(u.hex,to)===1&&!p.options.includes(u.id))) && nonSkip.length) {
      nonSkip.sort((a, b) => (view.units[b.value].attack ?? 0) - (view.units[a.value].attack ?? 0))
      return wrapCommand(token, actor, nonSkip[0],
        makeReason(isTown?'挺进占领重镇':'保持接触并挺进', [nonSkip[0].value], [to], [isTown?'守军已撤空，重镇带来分数或补给':'邻近友军可接应']))
    }
    const pick = cands.find(c => c.value === 'skip') ?? cands[0]
    return wrapCommand(token, actor, pick,
      makeReason('跳过非必要挺进', [], to ? [to] : [], ['避免孤立或暴露指挥部']))
  }
  if (p.kind === 'reroll') {
    const u = view.units[p.id]
    const val = u && u.mp >= 3 ? 'retry' : 'stop'
    const cmd = cands.find(c => c.value === val) ?? cands[0]
    return wrapCommand(token, actor, cmd,
      makeReason(val === 'retry' ? '工兵协助重掷渡河' : '停止渡河保留单位', u ? [u.id] : [], [p.to], ['依据剩余移动力判断']))
  }
  return wrapCommand(token, actor, cands[0], makeReason('响应待决事项', [], [], []))
}

export function planDecision(game: any, state: any, session: any, token: any, difficulty = session?.difficulty ?? 'standard') {
  // lobster-trace: hh.ai.fair
  // lobster-trace: hh.ai.formation
  // lobster-trace: hh.ai.score
  // lobster-trace: hh.ai.progress
  const view = publicView(state)
  const actor = resolveOwner(game, view, session)
  if (actor === 'finished') return null
  if (session?.mode === 'cpu' && actor !== 'system' && actor === session.humanSeat) return null
  if (actor === 'system') {
    return wrapCommand(token, 'system', { type: 'next', version: token.rev },
      makeReason('推进至下一阶段', [], [], ['当前子阶段已完成']))
  }
  if (view.pending) return choosePendingProposal(game, view, token, actor,difficulty)
  if (view.opening) {
    const openCands = legalOpening(game, view, actor)
    if (!openCands.length) return null
    if (view.opening.stage === 'damage') {
      openCands.sort((a, b) => {
        const ua = view.units[a.id], ub = view.units[b.id]
        return (ua.attack ?? 0) - (ub.attack ?? 0) || ub.steps - ua.steps || a.id.localeCompare(b.id)
      })
      return wrapCommand(token, actor, openCands[0],
        makeReason('分配第七兵团初损', [openCands[0].id], [view.units[openCands[0].id].hex], ['排除 148 师，优先保留高攻单位']))
    }
    return wrapCommand(token, actor, openCands[0],
      makeReason('确认预设部署', [], [], ['保持合规初始部署并进入下一步']))
  }
  if (view.phase === 1) {
    const drops = legalLogistics(game, view)
    const urgent = drops.filter(d => d.currentSupply <= 1).sort((a, b) => a.currentSupply - b.currentSupply || a.cost - b.cost)
    if (urgent.length) {
      const pick = urgent[0]
      return wrapCommand(token, actor, { type: 'airdrop', formation: pick.formation, version: token.rev },
        makeReason('向低补给兵团空投补给', [], [], [pick.formation + ' 余量 ' + pick.currentSupply]))
    }
    return wrapCommand(token, actor, { type: 'next', version: token.rev },
      makeReason('推进后勤检查', [], [], ['无急需空投目标，保留空军点']))
  }
  if (view.phase === 2) {
    const cands = legalReinforce(game, view, actor)
    if (cands.length) {
      const pick = cands[0]
      return wrapCommand(token, actor, pick,
        makeReason(pick.type === 'repair' ? '消耗补员恢复受损步兵' : '放置待援单位', pick.id ? [pick.id] : [], pick.to ? [pick.to] : ['2424'], ['使用当前合法增援资格']))
    }
    return wrapPassShared(token, actor, makeReason('完成本方增援', [], [], ['无更多可执行增援或补员']))
  }

  if(difficulty!=='baseline'){
    const plan=campaignPlan(game,view,actor),profile=searchProfile(difficulty)
    const propose=(cmd:any,goal:string,hexes:string[],evidence:string[])=>wrapCommand(token,actor,cmd,{
      ...makeReason(goal,cmd.ids??(cmd.id?[cmd.id]:[]),hexes,evidence),plan:plan.goal+' · '+plan.target,level:difficulty
    })
    const attacks=legalAttacks(game,view,actor,profile.teams)
      .map(a=>rankEngagement(game,view,a,plan,profile.reply)).sort(compareStable)
    const order=attackOrder(attacks,view.air,profile.reply)
    const best=order[0]
    if(view.combat||view.phase===4){
      if(!best)return propose({type:'next',version:token.rev},'结束战斗行动',[],['没有值得投入的攻击'])
      const r=best.dist
      return propose(best.cmd,'进攻 '+best.cmd.to,[best.cmd.to],
        [(profile.reply?'预估守方应对后':'按当前战力')+'攻损 '+r.avgAtkLoss.toFixed(2)+'，守损 '+r.avgDefLoss.toFixed(2)])
    }
    const reserved=new Set<string>()
    const allocated=new Set<string>()
    if(difficulty!=='easy')for(const a of order){
      if(a.ev<.05||a.score<.05||allocated.has(a.cmd.to)||a.cmd.ids.some((id:string)=>allocated.has(id)))continue
      allocated.add(a.cmd.to)
      for(const id of a.cmd.ids)allocated.add(id)
      for(const f of a.formations)reserved.add(f)
    }
    const move=chooseManeuver(game,view,actor,plan,difficulty,reserved)
    if(move?.score>=800)return propose(move.cmd,move.role,[move.dest],['优先处理胜负条件'])
    const field=legalField(game,view,actor).find(c=>{
      const u=view.units[c.id]
      return !reserved.has(u.independent?u.id:u.formation)&&(c.type==='politics'||c.type==='rest'&&u.status===2)
    })
    if(field)return propose(field,field.type==='rest'?'休整恢复失能部队':'对孤立部队政攻',[view.units[field.id].hex],[view.units[field.id].name])
    if(move)return propose(move.cmd,move.role+' → '+move.dest,[move.dest],[view.units[move.cmd.id].name+' 向 '+move.aim+' 机动'])
    if(best)return propose({type:'combat',version:token.rev},'转入战斗阶段',[best.cmd.to],['优先攻击 '+best.cmd.to])
    return propose({type:'next',version:token.rev},'结束当前行动阶段',[],['保留现有阵位'])
  }

  // Action phases (3, 4, 5, 6, 8, 9)
  const maxPerUnit = 4
  const maxPerHex = 4
  const isChooseOne = [3, 5, 8, 9].includes(view.phase)
  const attacks = legalAttacks(game, view, actor, maxPerHex)
  const scoredAttacks = attacks.map(a => {
    const evalNoAir = evaluateAttackDist(game, view, a.ids, a.to, { armor: a.armor, support: a.support, air: false }, {})
    let best = { opt: { armor: a.armor, support: a.support, air: false }, dist: evalNoAir }
    if (a.canAir) {
      try {
        const evalAir = evaluateAttackDist(game, view, a.ids, a.to, { armor: a.armor, support: a.support, air: true }, {})
        if (evalAir.ev > best.dist.ev + 0.15) best = { opt: { armor: a.armor, support: a.support, air: true }, dist: evalAir }
      } catch {}
    }
    return {
      cmd: { type: 'attack', ids: a.ids, to: a.to, ...best.opt, version: token.rev },
      formations: a.formations,
      ev: best.dist.ev,
      dist: best.dist,
      score: best.dist.ev,
    }
  }).sort(compareStable)

  if (view.combat || view.phase === 4) {
    const bestAtk = scoredAttacks[0]
    if (bestAtk && bestAtk.ev >= -0.25) {
      return wrapCommand(token, actor, bestAtk.cmd,
        makeReason('发起有利进攻 ' + bestAtk.cmd.to, bestAtk.cmd.ids, [bestAtk.cmd.to],
          ['期望攻损 ' + bestAtk.dist.avgAtkLoss.toFixed(2) + ' / 守损 ' + bestAtk.dist.avgDefLoss.toFixed(2) + ' · 迫退 ' + Math.round(bestAtk.dist.retreatMarks * 100) + '%']))
    }
    return wrapCommand(token, actor, { type: 'next', version: token.rev },
      makeReason('结束战斗行动', [], [], ['无正收益交战目标']))
  }

  // Reserve formations participating in profitable joint attacks before moving other formations.
  const reserved = new Set<string>()
  if (isChooseOne) {
    for (const a of scoredAttacks) {
      if (a.ev >= 0.05) {
        for (const f of a.formations) reserved.add(f)
      }
    }
  }

  // Immediate winning moves always preempt reservation.
  const moves = legalMoves(game, view, actor, maxPerUnit)
  const scoredMoves = moves.map(m => ({
    cmd: { type: 'move', id: m.id, path: m.path, slow: m.slow, version: token.rev },
    dest: m.dest,
    dice: m.dice,
    score: scoreDestinationHex(game, view, view.units[m.id], m.dest) - m.dice * 12,
  })).sort(compareStable)

  if (scoredMoves.length && scoredMoves[0].score >= 800) {
    const winMove = scoredMoves[0]
    return wrapCommand(token, actor, winMove.cmd,
      makeReason('执行决定性机动', [winMove.cmd.id], [winMove.dest], ['达成直接胜利或阻断致命威胁']))
  }

  // Check high-value field actions (politics / rest / sweep)
  const fieldCands = legalField(game, view, actor)
  const priField = fieldCands.find(c => c.type === 'politics' || c.type === 'rest')
  if (priField) {
    return wrapCommand(token, actor, priField,
      makeReason(priField.type === 'politics' ? '对孤立敌军执行政治攻势' : '休整恢复受创单位', [priField.id], priField.to ? [priField.to] : [], ['提升战力并节约兵力']))
  }

  // Pick best non-reserved move
  const unreservedMoves = scoredMoves.filter(m => {
    const u = view.units[m.cmd.id]
    const fk = u.independent ? u.id : u.formation
    return !reserved.has(fk) && m.score > 2
  })
  if (unreservedMoves.length) {
    const bestMove = unreservedMoves[0]
    return wrapCommand(token, actor, bestMove.cmd,
      makeReason('机动至 ' + bestMove.dest, [bestMove.cmd.id], [bestMove.dest], ['推进目标并避开预留合攻编制']))
  }

  if (isChooseOne && scoredAttacks.some(a => a.ev >= -0.25)) {
    return wrapCommand(token, actor, { type: 'combat', version: token.rev },
      makeReason('转入战斗阶段', [], [], ['预留编制已就位，执行合攻']))
  }
  return wrapCommand(token, actor, { type: 'next', version: token.rev },
    makeReason('结束当前行动阶段', [], [], ['无可提升局面的合法动作']))
}

export function planBaselineB0(game: any, state: any, session: any, token: any) {
  // lobster-trace: hh.ai.strength
  // Retain the pre-M16 easy policy for paired comparisons.
  return planDecision(game, state, session, token, 'baseline')
}

export function runAiLoop(game: any, initialState: any, session: any, opts: any = {}) {
  // lobster-trace: hh.ai.progress
  const maxSteps = opts.maxSteps ?? 120
  const difficulty = opts.difficulty ?? session.difficulty ?? 'standard'
  const planner = opts.planner ?? planDecision
  let state = initialState
  let sess = structuredClone(session)
  const seen = new Set<string>()
  let steps = 0
  let illegalCommands = 0
  let haltedReason = ''

  while (steps < maxSteps && !state.outcome) {
    const actor = resolveOwner(game, state, sess)
    if (actor === 'finished') { haltedReason = 'finished'; break }
    if (actor !== 'system' && actor === sess.humanSeat) { haltedReason = 'human_turn'; break }
    const fp = stateFingerprint(state) + '|' + actor + '|' + sess.sharedDone?.KMT + '|' + sess.sharedDone?.PLA
    if (seen.has(fp)) {
      haltedReason = 'cycle_detected'
      break
    }
    seen.add(fp)
    const tok = makeToken(sess, state, steps + 1)
    const prop = planner(game, state, sess, tok, difficulty)
    if (!prop) { haltedReason = 'no_proposal'; break }
    if (prop.decision.kind === 'passShared') {
      sess.sharedDone[actor] = true
      sess.sessionRev++
      steps++
      continue
    }
    try {
      const next = game.apply(state, prop.decision.command)
      if (next.phase !== state.phase && next.phase === 2) sess.sharedDone = { KMT: false, PLA: false }
      if (next.phase !== 2) sess.sharedDone = { KMT: false, PLA: false }
      state = next
      steps++
    } catch {
      illegalCommands++
      haltedReason = 'illegal_command'
      break
    }
  }
  if (!haltedReason) haltedReason = state.outcome ? 'finished' : 'max_steps'
  return { state, session: sess, steps, illegalCommands, haltedReason }
}

export function benchmarkStrength(data: any, createCampaignFn: any, seeds: number[], difficulty = 'standard', opts: any = {}) {
  // lobster-trace: hh.ai.strength
  const games: any[] = []
  const times: number[] = [], decisions:number[]=[]
  let illegalCommands = 0
  let stalledGames = 0
  for (const seed of seeds) {
    for (const standardSide of ['PLA', 'KMT'] as const) {
      const g = createCampaignFn(data, [], 'scen_3')
      let s = g.opening(seed)
      const sess = createSessionState('cpu', 'none', 'bench-' + seed + '-' + standardSide)
      const t0 = Date.now()
      let steps = 0
      const seen = new Set<string>()
      while (steps < (opts.maxSteps ?? 400) && !s.outcome) {
        const actor = resolveOwner(g, s, sess)
        if (actor === 'finished') break
        const fp = stateFingerprint(s) + '|' + actor + '|' + sess.sharedDone.KMT + '|' + sess.sharedDone.PLA
        if (seen.has(fp)) break
        seen.add(fp)
        const tok = makeToken(sess, s, steps + 1)
        const useMain = actor === standardSide || actor === 'system'
        const start=Date.now()
        const prop = useMain ? planDecision(g, s, sess, tok, difficulty) : planBaselineB0(g, s, sess, tok)
        if(useMain&&actor===standardSide)decisions.push(Date.now()-start)
        if (!prop) break
        if (prop.decision.kind === 'passShared') {
          sess.sharedDone[actor] = true
          sess.sessionRev++
          steps++
          continue
        }
        try {
          s = g.apply(s, prop.decision.command)
          if (s.phase !== 2) sess.sharedDone = { KMT: false, PLA: false }
          steps++
        } catch {
          illegalCommands++
          break
        }
      }
      times.push(Date.now() - t0)
      if (!s.outcome) stalledGames++
      games.push({ seed, standardSide, winner: s.outcome?.winner ?? null, outcome: s.outcome, diff: (s.vp?.PLA ?? 0) - (s.vp?.KMT ?? 0), steps })
    }
  }
  const sorted = [...times].sort((a, b) => a - b)
  const p50Ms = sorted[Math.floor(sorted.length * 0.5)] ?? 0
  const p95Ms = sorted[Math.floor(sorted.length * 0.95)] ?? p50Ms
  const wins = games.filter(x => x.outcome?.winner === x.standardSide).length
  const draws = games.filter(x => x.outcome?.winner === 'DRAW').length
  const losses = games.filter(x => x.outcome?.winner && x.outcome.winner !== 'DRAW' && x.outcome.winner !== x.standardSide).length
  decisions.sort((a,b)=>a-b)
  return { games, wins, draws, losses, illegalCommands, stalledGames, p50Ms, p95Ms,decisionP95Ms:decisions[Math.floor(decisions.length*.95)]??0 }
}
