import { loadCatalog } from './loadCatalog.mts'

export function exitCode(report:{errors:string[],scenarios:{allowed:boolean}[]}) {
  // lobster-trace: hh.data.report
  if(report.errors.length) return 2
  return report.scenarios.some(s=>!s.allowed) ? 1 : 0
}

if(import.meta.main) {
  try {
    const {catalog,...report}=loadCatalog()
    console.log(JSON.stringify({version:catalog?.version, ...report},null,2))
    process.exitCode=exitCode(report)
  } catch(error) {
    console.error(String(error))
    process.exitCode=2
  }
}
