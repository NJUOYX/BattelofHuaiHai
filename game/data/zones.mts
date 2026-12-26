import type { Unit, Deployment } from './loadCatalog.mts'

function distance(a:string,b:string) {
  // lobster-trace: hh.data.zones
  const x=Number(a.slice(0,2)), y=Number(b.slice(0,2))
  const dq=x-y, dr=Number(a.slice(2))-Number(b.slice(2))-Math.ceil(x/2)+Math.ceil(y/2)
  return Math.max(Math.abs(dq),Math.abs(dr),Math.abs(dq+dr))
}

// Preflight only. Optional transfers, road paths and player choices need the WG setup evaluator.
function inside(u:Unit,h:string,twelfth:string[]) {
  // lobster-trace: hh.data.zones
  const {formation:f, parentCode:p,unitNo:n}=u
  const x=Number(h.slice(0,2)),y=Number(h.slice(2))
  if(u.faction==='KMT') {
    if(f==='徐州剿总') {
      if(p==='107') return h==='2812'
      if(p==='JJ') return h===(n==='7'?'2310':'2016')
      if(n==='HQ') return h==='2310'
      if(p==='GB') return true // two engineers may transfer
      return distance(h,'2310')<=1
    }
    if(f==='第七兵团') {
      if(p==='63') return h==='3111'
      if(n==='148') return h==='2016'
      return h!=='3009' && distance(h,'2910')<=1
    }
    if(f==='第二兵团' && n==='238') return h==='2617'
    if(['第二兵团','十三兵团'].includes(f)) return distance(h,'2310')<=2
    if(f==='十六兵团') return distance(h,'2016')<=1
    if(f==='十二兵团') return distance(h,'0824')<=(u.unitType==='armor'?5:4)
    if(f==='第六兵团' && n==='HQ') return h==='2424'
    if(['第六兵团','第八兵团'].includes(f)) return distance(h,'2424')<=2
    return true
  }
  const flank=twelfth.some(t=>distance(h,t)<=2)
  if(f==='苏北') return ['4606','4607','4608','4609'].some(t=>distance(h,t)<=8)
  if(f==='豫西') return flank || (n==='民' && distance(h,'1008')<=4)
  if(f==='陕南') return flank
  if(f==='豫皖苏') return distance(h,'1008')<=4
  if(u.armyGroup==='中野') {
    if(f==='十一纵') return x>=27 && y<=13
    return ['二纵','六纵'].includes(f)?flank:distance(h,'1008')<=4
  }
  if(['三纵','两广','冀鲁豫','渤海'].includes(f)) return distance(h,'2310')>5 && x<=23 && y<=9
  if(['七纵','十纵','十三纵'].includes(f)) return distance(h,'2310')>4 && x>=23 && y<=10
  if(['十一纵','江淮'].includes(f)) return distance(h,'3413')<=6
  return x>=27 && y<=13
}

export function checkZones(rows:Deployment[],units:Record<string,Unit>,errors:string[],warnings:string[]) {
  // lobster-trace: hh.data.zones
  const live=rows.filter(r=>units[r.counterId] && !units[r.counterId].isMarker && /^\d{4}$/.test(r.hex) && typeof r.hex==='string')
  const twelfth=live.filter(r=>units[r.counterId].formation==='十二兵团').map(r=>r.hex)
  const stacks=new Map<string,{normal:number,small:number}>()
  for(const {counterId,hex} of live) {
    const u=units[counterId]
    if(!inside(u,hex,twelfth)) errors.push(counterId+' @'+hex+' 初设越界 '+u.displayName)
    const stack=stacks.get(hex)??{normal:0,small:0}
    if(u.smallScale) stack.small++
    else stack.normal+=u.steps
    stacks.set(hex,stack)
  }
  for(const [hex,s] of stacks) if(s.normal>6 || s.small>3)
    warnings.push(hex+' 普通堆叠超限，兵力 '+s.normal+'，小规模 '+s.small+'，待核工事与初损')
}
