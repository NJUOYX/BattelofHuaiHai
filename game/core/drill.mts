import type {buildDrill} from '../tools/build.mts'

type Command={revision:number,side:string,type:string,ids?:string[],to?:string}
type Unit={id:string,name:string,side:string,hex:string|null,mp:number,attack:number,
  defense:number,steps:number,fatigue:boolean,image:string}
type State={phase:string,side:string,revision:number,cursor:number,log:string[],
  units:Record<string,Unit>,last:null|{roll:number,raw:string,column:string,side:string}}

export function createDrill(data:ReturnType<typeof buildDrill>) {
  // lobster-trace: hh.play.bundle
  const phases:Record<string,{type:string,ids:string[],to?:string}>={
    march:{type:'move',ids:['A','B'],to:'2911'},
    west:{type:'attack',ids:['C','D'],to:'2810'},
    transfer:{type:'handoff',ids:[]},
    east:{type:'attack',ids:['F','G'],to:'2911'},
    done:{type:'done',ids:[]}
  }
  function start():State {
    // lobster-trace: hh.play.select
    return {phase:'march',side:'PLA',revision:0,cursor:0,units:structuredClone(data.counters),last:null,log:[]}
  }

  function preview(s:State,c:Command) {
    // lobster-trace: hh.play.guard
    // lobster-trace: hh.play.stale
    // lobster-trace: hh.play.select
    // lobster-trace: hh.play.handoff
    // lobster-trace: hh.play.move
    const rule=phases[s.phase], ids=c.ids??[]
    if(c.revision!==s.revision) return {error:'STALE'}
    if(s.phase==='done') return {error:'FINISHED'}
    if(!Array.isArray(ids)) return {error:'RULE'}
    if(c.side!==s.side || ids.some(k=>s.units[k]?.side!==s.side)) return {error:'SIDE'}
    if(c.type!==rule.type || rule.to!==c.to || new Set(ids).size!==ids.length) return {error:'RULE'}
    if(c.type==='handoff') return ids.length===0 ? {ids} : {error:'RULE'}
    if(!ids.length || !c.to || ids.some(k=>!rule.ids.includes(k) ||
        !data.links[s.units[k].hex!]?.includes(c.to!))) return {error:'RULE'}
    const stack=Object.values(s.units).filter(u=>u.hex===c.to)
    if(c.type==='move') {
      if(stack.length || ids.length!==1 || s.units[ids[0]].mp<1) return {error:'RULE'}
      return {ids,cost:1}
    }
    // Both drill targets are single units on open ground. Reject any other ratio.
    if(stack.length!==1 || stack[0].side===s.side) return {error:'RULE'}
    const attack=ids.reduce((n,k)=>n+s.units[k].attack,0), defense=stack[0].defense
    if(![1,2].includes(attack/defense)) return {error:'RULE'}
    return {ids,attack,defense,column:attack/defense+'/1'}
  }

  function resolveBattle(s:State,c:Command,p:ReturnType<typeof preview>,roll:number) {
    // lobster-trace: hh.play.combat
    // lobster-trace: hh.play.effects
    // lobster-trace: hh.play.reply
    const r=data.crt[s.side][roll-1][p.column!]
    const attackers=c.ids!.map(k=>s.units[k])
    const defender=Object.values(s.units).find(u=>u.hex===c.to)!
    const effects:string[]=[]
    for(const [group,effect] of [[attackers,r.attacker],[[defender],r.defender]] as const) {
      // All eligible attackers tie on strength and attack. Selection order breaks ties.
      for(let n=0;n<effect.loss;n++){
        const u=[...group].sort((a,b)=>b.steps-a.steps || b.attack-a.attack)[0]
        u.steps--
        if(!u.steps) u.hex=null
        effects.push(u.name+(u.steps?' 损 1':' 移除'))
      }
      for(const u of group) if(u.steps && effect.fatigue) {
        u.fatigue=true
        effects.push(u.name+' 疲惫')
      }
    }
    if(r.defender.retreat && defender.steps){
      defender.hex=s.phase==='west'?'2811':'2912'
      effects.push(defender.name+' 撤至 '+defender.hex)
    }
    s.cursor++
    s.last={roll,raw:r.raw,column:p.column!,side:s.side}
    s.log.push((s.side==='PLA'?'解放军':'蒋军')+'进攻 '+c.to+' · '+p.attack+' 对 '+p.defense+
      ' · 无修正 · '+p.column+' · 骰 '+roll+' · '+r.raw+'。'+effects.join('，'))
    s.phase=s.phase==='west'?'transfer':'done'
  }

  function dispatch(state:State,c:Command,die=()=>1+Math.floor(Math.random()*6)) {
    // lobster-trace: hh.play.stale
    // lobster-trace: hh.play.guard
    // lobster-trace: hh.play.move
    // lobster-trace: hh.play.handoff
    const p=preview(state,c)
    if(p.error) return {state,error:p.error}
    const s=structuredClone(state)
    if(c.type==='move'){
      const u=s.units[c.ids![0]]
      u.hex=c.to!
      u.mp-=p.cost!
      s.log.push(u.name+' · 2912 → 2911 · 道路 −1，余 '+u.mp+' 点移动力')
      s.phase='west'
    } else if(c.type==='handoff'){
      s.side='KMT'
      s.phase='east'
      s.log.push('已交接 · 蒋军接手东侧战斗')
    } else {
      const roll=die()
      if(!Number.isInteger(roll) || roll<1 || roll>6) return {state,error:'RULE'}
      resolveBattle(s,c,p,roll)
    }
    s.revision++
    return {state:s}
  }
  return {start,preview,dispatch,phases,centers:data.centers}
}
