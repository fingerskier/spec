import {mkdtempSync,rmSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
export function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(),'spec-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const cli = fileURLToPath(new URL('./spec.js',import.meta.url))
  return { cwd,
    run:(...args)=>spawnSync(process.execPath,[cli,...args],{cwd,encoding:'utf8'}),
    write:(file,data)=>writeFileSync(join(cwd,file),data),
    read:file=>readFileSync(join(cwd,file),'utf8'),
    exists:file=>existsSync(join(cwd,file))
  }
}
