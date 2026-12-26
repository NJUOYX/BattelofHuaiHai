import { readFileSync } from 'node:fs'
import { checkZones } from './zones.mts'

const files = ['map_data','counters','scenarios','game_tables'] as const
type Inputs = Record<typeof files[number], any>
export type Deployment = {counterId:string, hex:string}
type Scenario = {id:string, deployments:Deployment[]}
export type Unit = {id:string, faction:string, formation:string, parentCode:string, unitNo:string,
  smallScale:boolean, armyGroup:string, unitType:string,
  steps:number, isMarker:boolean, commander:string, displayName:string, back?:unknown}
type Hex = {id:string, neighbors:Record<string,string>, impassable:boolean,
  rivers:string[], roads:string[], railways:string[]}

export function readInputs(read = (name:string) => readFileSync(new URL('../../assets/data/'+name, import.meta.url),'utf8')) {
  // lobster-trace: hh.data.input
  const data = {} as Inputs
  for (const file of files) {
    const name = file+'.json'
    try { data[file] = JSON.parse(read(name)) }
    catch (cause) { throw new Error(name+' 读取失败: '+String(cause)) }
  }
  return data
}

function index<T extends {id:string}>(items:T[], file:string, errors:string[]):Record<string,T> {
  // lobster-trace: hh.data.input
  const byId = Object.create(null)
  if (!Array.isArray(items)) throw new Error(file+' 缺少数组')
  items.forEach((item,i)=>{
    if (typeof item?.id !== 'string' || !item.id || Object.hasOwn(byId,item.id))
      errors.push(file+' ['+i+'] 缺失或重复 ID '+item?.id)
    else byId[item.id]=item
  })
  return byId
}

function checkMap(map:Inputs['map_data'], hexes:Record<string,Hex>, errors:string[]) {
  // lobster-trace: hh.data.grid
  // lobster-trace: hh.data.edges
  const issue = (message:string)=>errors.push('map_data.json '+message)
  const opposite:Record<string,string> = {N:'S',NE:'SW',SE:'NW',S:'N',SW:'NE',NW:'SE'}
  const pad = (n:number)=>String(n).padStart(2,'0')
  // Derive neighbors from the even-column offset, independently of both stored directions.
  for(let x=0;x<47;x++) for(let y=1;y<=24;y++) {
    const id = pad(x)+pad(y), h=hexes[id]
    if (!h?.neighbors) {issue(id+' 缺格或缺邻接'); continue}
    const upper = y-x%2
    const expected:Record<string,string> = {}
    for(const [dir,col,row] of [['N',x,y-1],['S',x,y+1],['NE',x+1,upper],['NW',x-1,upper],
        ['SE',x+1,upper+1],['SW',x-1,upper+1]] as const) {
      if(col>=0 && col<47 && row>=1 && row<=24) expected[dir]=pad(col)+pad(row)
    }
    for(const d of new Set([...Object.keys(expected),...Object.keys(h.neighbors)]))
      if(h.neighbors[d]!==expected[d]) issue(id+' '+d+' 应邻接 '+expected[d]+' 实际 '+h.neighbors[d])
  }
  if(Object.keys(hexes).length!==1128) issue('格数不等于 1128')
  for(const kind of ['rivers','roads','railways'] as const) {
    const seen = new Set<string>()
    const add = (a:string,d:string,b?:string)=>{
      // Direction tags on the boundary refer to exits, never to an off-board hex.
      const key=a+':'+d
      if(!hexes[a] || !Object.hasOwn(opposite,d) || hexes[a].neighbors?.[d]!==b ||
        !hexes[a][kind]?.includes(d) || seen.has(key)) issue(kind+' '+a+' '+d+' '+(b??'地图出口')+' 边不匹配')
      seen.add(key)
    }
    if(!Array.isArray(map.edges?.[kind])) { issue(kind+' 缺边表'); continue }
    for(const [i,edge] of map.edges[kind].entries()) {
      if(!edge) throw new Error('map_data.json '+kind+'['+i+'] 缺边记录')
      const {a,b,dirFromA:d}=edge
      add(a,d,b)
      add(b,opposite[d],a)
    }
    if(kind!=='rivers') {
      const exits=map.edges[kind==='roads'?'roadExits':'railwayExits']
      if(!Array.isArray(exits)) issue(kind+' 缺出口表')
      else for(const e of exits) add(e?.hex,e?.dir)
    }
    for(const h of Object.values(hexes)) {
      if(!Array.isArray(h[kind])) {issue(kind+' '+h.id+' 缺方向列表'); continue}
      for(const d of h[kind]) if(!seen.delete(h.id+':'+d)) issue(kind+' '+h.id+' '+d+' 多余或重复')
    }
  }
}

function checkTables(tables:Inputs['game_tables'], errors:string[]) {
  // lobster-trace: hh.data.tables
  function validSide(side:any, code:string) {
    // lobster-trace: hh.data.tables
    return /^[0-9][or]?_?$/.test(code) && side?.code===code && side.loss===Number(code[0]) &&
      side.fatigue===code.includes('o') && side.disorganize===code.includes('r') && side.retreat===code.endsWith('_')
  }
  for(const name of ['crtPLA','crtKMT','prisonerTable']) {
    const table=tables?.[name], prisoner=name==='prisonerTable'
    const columns=prisoner?['损3','损4','损5-6','政攻']:['1/2','1/1','2/1','3/1','4/1','5/1','6/1+']
    const prefix='game_tables.json '+name+' '
    if(JSON.stringify(table?.columns)!==JSON.stringify(columns) || !Array.isArray(table?.rows) ||
        table.rows.length!==7 || (!prisoner && table.faction!==name.slice(3))) errors.push(prefix+' 表头、阵营或行数错误')
    for(let roll=1;roll<=7;roll++) for(const column of columns) {
      const row=table?.rows?.[roll-1], cell=row?.cells?.[column]
      const codes=typeof cell?.raw==='string'?cell.raw.split('/'):[]
      const valid=prisoner ? typeof cell?.code==='string' && /^\do?$/.test(cell.code) &&
        cell.prisoners===Number(cell.code[0]) && cell.fatigue===cell.code.endsWith('o') :
        codes.length===2 && validSide(cell.attacker,codes[0]) && validSide(cell.defender,codes[1])
      if(row?.roll!==roll || !valid) errors.push(prefix+'骰点 '+roll+' 列 '+column+' 缺失或结果矛盾')
    }
  }
}

function auditRoster(units:Record<string,Unit>, deployed:Set<string>, errors:string[]) {
  // lobster-trace: hh.data.roster
  // lobster-trace: hh.data.units
  const removed:string[]=[], armor:string[]=[], reinforcement296:string[]=[], missing:string[]=[]
  const backRequired:string[]=[], reserve:string[]=[], initial:string[]=[], candidates:string[]=[]
  const shortfall:Record<string,number> = {'第六兵团':4,'第八兵团':4}
  for(const u of Object.values(units)) {
    if(u.isMarker) continue
    const {id,formation:f,unitNo:n,parentCode:p}=u
    const kmt=u.faction==='KMT'
    if(kmt && p==='63' && !u.back) backRequired.push(id)
    // 4.21–4.30 and 4.51–4.52. Do not choose the player's two 4-step groups.
    if(['整编','预备','党产物资'].includes(f) || u.commander==='杜聿明') reserve.push(id)
    else if(kmt && (f==='第三绥区' || (p==='JJ' && ['9','18'].includes(n)) ||
        n==='LB' || (p==='55' && n==='181'))) removed.push(id)
    else if(kmt && p==='ZJ') armor.push(id)
    else if(kmt && p==='52' && n==='296') reinforcement296.push(id)
    else if(Object.hasOwn(shortfall,f) && !(f==='第六兵团' && n==='HQ')) {
      if(deployed.has(id)) {shortfall[f]-=u.steps; initial.push(id)}
      else candidates.push(id)
    } else {
      initial.push(id)
      if(!deployed.has(id)) missing.push(id)
    }
  }
  for(const id of [...removed,...reserve,...armor,...reinforcement296])
    if(deployed.has(id)) errors.push(id+' 移除、场外或待援单位误部署')
  for(const [name,value] of Object.entries(shortfall)) if(value) errors.push(name+' 初设兵力差额 '+value)
  for(const id of missing) errors.push(id+' 缺少初设 '+units[id].displayName)
  for(const id of backRequired) errors.push(id+' 63 军需背面，待核')
  return {initial,missing,removed,reserve,candidates,shortfall,armor,reinforcement296,backRequired}
}

function inspectScenario(sc:Scenario, units:Record<string,Unit>, hexes:Record<string,Hex>) {
  // lobster-trace: hh.data.refs
  // lobster-trace: hh.data.unique
  // lobster-trace: hh.data.placement
  const errors:string[]=[], first=new Map<string,string>(), occupied=new Map<string,string>()
  if(!Array.isArray(sc.deployments) || !sc.deployments.length) errors.push('缺部署')
  const references=(Array.isArray(sc.deployments)?sc.deployments:[]).map((d,i)=>{
    const id=d?.counterId, hex=d?.hex, u=units[id]
    const where='deployments['+i+'] '+id+' @'+hex
    if(!u) errors.push(where+' 算子不存在')
    if(first.has(id)) errors.push(where+' 重复，首次 '+first.get(id))
    else first.set(id,where)
    if(typeof hex!=='string' || !hexes[hex]) errors.push(where+' 格号无效')
    else if(u && !u.isMarker) {
      if(hexes[hex].impassable) errors.push(where+' 禁入')
      if(occupied.has(hex) && occupied.get(hex)!==u.faction) errors.push(where+' 敌我同格')
      occupied.set(hex,u.faction)
    }
    return {counterId:id,hex,resolved:!!u}
  })
  const warnings:string[]=[]
  if(sc.id==='scen_3') checkZones(references,units,errors,warnings)
  return {id:sc.id,errors,references,warnings}
}

function freeze<T>(value:T):T {
  // lobster-trace: hh.data.refs
  if(value && typeof value==='object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for(const child of Object.values(value)) freeze(child)
  }
  return value
}

export function loadCatalog(input:Inputs=readInputs()) {
  // lobster-trace: hh.data.input
  // lobster-trace: hh.data.units
  // lobster-trace: hh.data.refs
  const data=structuredClone(input), errors:string[]=[]
  const hexes=index<Hex>(data.map_data?.hexes,'map_data.json',errors)
  const units=index<Unit>(data.counters?.counters,'counters.json',errors)
  const scenariosById=index<Scenario>(data.scenarios?.scenarios,'scenarios.json',errors)
  for(let i=1;i<=6;i++) if(!scenariosById['scen_'+i]) errors.push('scenarios.json 缺少 scen_'+i)
  if(Object.keys(scenariosById).length!==6) errors.push('scenarios.json 剧本数量异常')
  if(Object.keys(units).length!==390) errors.push('counters.json 算子数量异常')
  const formations:Record<string,string[]>={
    KMT:'徐州剿总,整编,第八兵团,党产物资,第二兵团,十六兵团,第六兵团,第七兵团,十三兵团,十二兵团,第三绥区,第一绥区'.split(','),
    PLA:'七纵,九纵,鲁中南,十三纵,整编,渤海,十一纵,十二纵,二纵,四纵,一纵,三纵,六纵,八纵,十纵,冀鲁豫,两广,特纵,江淮,预备,苏北,豫皖苏,陕南,豫西'.split(',')
  }
  for(const u of Object.values(units)) if(typeof u.isMarker!=='boolean' || (!u.isMarker &&
      (!Object.hasOwn(formations,u.faction) || !formations[u.faction].includes(u.formation) ||
       !u.parentCode || !Number.isInteger(u.steps) || u.steps<1 || typeof u.smallScale!=='boolean')))
    errors.push('counters.json '+u.id+' 编制、阵营或兵力异常')
  checkMap(data.map_data,hexes,errors)
  checkTables(data.game_tables,errors)
  const checked=Object.values(scenariosById).map(sc=>inspectScenario(sc,units,hexes))
  const s3=checked.find(s=>s.id==='scen_3')
  const roster=auditRoster(units,new Set(s3?.references.map(r=>r.counterId)),s3?.errors??[])
  const scenarios=checked.map(s=>({...s,allowed:!errors.length && !s.errors.length,
    errors:s.errors.map(e=>'scenarios.json '+s.id+' '+e)}))
  const allowed=Object.fromEntries(scenarios.filter(s=>s.allowed).map(s=>[s.id,scenariosById[s.id]]))
  const catalog=errors.length?null:{version:'hh.m0.1',hexes,units,tables:data.game_tables,scenarios:allowed}
  return freeze({catalog,errors,scenarios,roster})
}
