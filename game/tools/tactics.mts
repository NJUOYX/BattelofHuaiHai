import {readFileSync,writeFileSync} from 'node:fs'
import {loadCatalog} from '../data/loadCatalog.mts'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8').replaceAll('\r\n','\n')
const image=path=>'data:image/svg+xml;base64,'+Buffer.from(read(path)).toString('base64')

export function scenario(){
  const {catalog:c}=loadCatalog()
  if(!c) throw Error('共享数据未通过 M0')
  const setup={
    A:['02C07','2912','二纵 4 师'],B:['02C08','2912','二纵 5 师'],
    C:['03C03','2809','一纵 1 师'],D:['03C04','2809','一纵 2 师'],
    H1:['03C02','2709','一纵指挥部'],H2:['02C06','2913','二纵指挥部'],
    T:['07C04','2709','坦克大队'],PE:['07C03','2808','华野工兵'],P:['06C00','2710','华野重炮'],
    E:['05C09','2810','44 军 150 师'],F:['04C08','3010','100 军 44 师'],G:['04C09','2910','100 军 63 师'],
    HQ:['04C00','3009','第七兵团部'],KE:['10C04','3008','徐剿工兵'],KP:['09C07','3010','徐剿重炮'],
    K:['09C01','3109','装甲营 1-1'],J:['04C01','3109','25 军 40 师']
  }
  const units={}
  for(const [id,[cell,hex,name]] of Object.entries(setup)){
    const code=(['A','B','C','D','H1','H2','T','PE','P'].includes(id)?'SHEET1_PLA_R':'SHEET2_KMT_R')+cell
    const u=c.units[code]
    if(!u || c.hexes[hex]?.impassable!==false)throw Error(code+' 预设不可用')
    const independent=u.stripeColor==='none'
    const gun=u.unitType.startsWith('artillery')
    units[id]={id,code,name,hex,side:u.faction,formation:independent?id:u.formation,independent,
      type:u.unitType,small:u.smallScale,steps:u.steps,attack:gun?0:u.attack??u.defense,defense:gun?0:u.defense,
      range:u.cmdRange,support:gun?u.attack:u.special==='gold_support'?1:0,quality:u.quality,
      move:u.move,mp:u.move,status:0,done:false,walked:0,spent:false}
  }
  const map={}
  for(const h of Object.values(c.hexes)){
    map[h.id]={id:h.id,x:h.center.x,y:h.center.y,q:h.axial.q,r:h.axial.r,terrain:h.terrain,
      town:h.settlement?.type==='town',village:h.settlement?.type==='village',name:h.settlement?.name,
      water:h.impassable,n:h.neighbors,river:h.rivers,road:h.roads,rail:h.railways}
  }
  const {crtPLA,crtKMT,prisonerTable}=c.tables
  return {units,map,PLA:crtPLA.rows,KMT:crtKMT.rows,prisoner:prisonerTable.rows}
}

export function build(){
  const data=scenario(), {catalog}=loadCatalog()
  const pieces=Object.fromEntries(Object.values(data.units).map(u=>[u.id,image('../'+catalog.units[u.code].vectorSvg)]))
  const scripts=['core/tactics.mts','core/storage.mts','ui/tactics.js'].map(path=>read(path).replace(/^export function /gm,'function ')).join('\n')
  return read('ui/tactics.html').replace('BOARD_URI',()=>image('../assets/vector/map_full.svg'))
    .replace('/*CSS*/',()=>read('ui/game.css')+'\n'+read('ui/tactics.css'))
    .replace('/*GAME*/',()=>"'use strict';\nconst data="+JSON.stringify(data)+', pictures='+JSON.stringify(pieces)+';\n'+scripts)
}
if(import.meta.main)writeFileSync(new URL('../tactics.html',import.meta.url),build())
