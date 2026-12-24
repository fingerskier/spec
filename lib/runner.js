import {normalize,sep} from 'node:path'
import {spawnSync,execFileSync} from 'node:child_process'
import {mkdirSync,lstatSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {manifest,closure,inputs,verifierInputs,file,fingerprint,readEvidence} from './model.js'

export function impact(m,ref) {
  const git = (...args)=>execFileSync('git',args,{encoding:'utf8',stdio:'pipe'}).split('\0').filter(Boolean)
  const base = git('rev-parse','--verify','--end-of-options',ref+'^{commit}')[0].trim()
  const changed = new Set([...git('diff','--no-ext-diff','--no-renames','--name-only','-z',base,'--'),
    ...git('ls-files','--others','--exclude-standard','-z')])
  const touched = path=>changed.has(normalize(path).split(sep).join('/'))
  const affected = new Set()
  for (const v of m.verification) {
    if (verifierInputs(m,v).paths.some(touched)) {
      for (const id of v.requirements) affected.add(id)
    }
  }
  const ids = m.requirements.map(r=>r.id).filter(id=>{
    if (changed.has(manifest)) return true
    const deps = closure(m,[id])
    return [...deps].some(dep=>affected.has(dep)) || inputs(m,deps).paths.some(touched)
  })
  return {changed:[...changed],ids}
}

function execute(m,v,path,digest,original) {
  const [exe,...args] = v.command
  const p = spawnSync(exe,args,{
    encoding:'utf8',timeout:120000,stdio:['ignore','pipe','pipe'],
    env:{...process.env,SPEC_TASK:JSON.stringify({version:1,verifier:v})}
  })
  if (!original.equals(readFileSync(manifest))) throw Error('Manifest changed during verification')
  const changed = digest !== fingerprint(m,v)
  const result = !changed && !p.error && p.status === 0 ? 'passed' : 'failed'
  const record = {version:1,verifier:v.id,requirements:v.requirements,mode:v.mode,
    timestamp:new Date().toISOString(),result,fingerprint:digest}
  mkdirSync('.spec',{recursive:true})
  if (!lstatSync('.spec').isDirectory()) throw Error('Expected a local .spec directory')
  const temp = '.spec/'+randomUUID()
  writeFileSync(temp,JSON.stringify(record,null,2)+'\n',{flag:'wx'})
  renameSync(temp,path)
  return result === 'failed' ? [p.error?.message,p.signal,p.stderr,p.stdout,
    changed && 'Inputs changed during verification'].filter(Boolean).join('\n').slice(-3000) : ''
}

export function evaluate(m,options) {
  const {action,id,mode,strict,diff,dependencies} = options
  const gaps = m.requirements.length ? [] : ['No requirements declared']
  const changes = diff ? impact(m,diff) : undefined
  if (id && !m.requirements.some(r=>r.id === id)) throw Error('Unknown requirement '+id)
  const selected = id ? (dependencies ? closure(m,[id]) : new Set([id])) :
    new Set(changes?.ids ?? m.requirements.map(r=>r.id))
  const checks = new Map()
  // Validate every path before starting any process.
  for (const path of inputs(m,new Set(m.requirements.map(r=>r.id))).paths) file(path)
  for (const v of m.verification) {
    const missing = (v.inputs ?? []).filter(path=>!file(path))
    const path = '.spec/check-'+v.id+'.json'
    const record = readEvidence(path)
    const digest = fingerprint(m,v)
    const status = !record ? 'unrun' : record.fingerprint === digest && record.verifier === v.id ? record.result : 'stale'
    checks.set(v.id,{...v,status,missing,path,digest,timestamp:record?.timestamp})
  }
  const run = action === 'verify' || options.verify
  if (mode && !m.verification.some(v=>v.mode === mode && v.requirements.some(i=>selected.has(i)))) {
    throw Error('No matching verifier for '+mode)
  }
  if (run) {
    const original = readFileSync(manifest)
    for (const c of checks.values()) {
      if (!c.requirements.some(i=>selected.has(i)) || (mode && c.mode !== mode)) continue
      // Earlier checks may have created, removed or rewritten inputs.
      c.missing = c.inputs.filter(path=>!file(path))
      if (c.missing.length) { c.status='blocked'; continue }
      const v = m.verification.find(v=>v.id === c.id)
      c.digest = fingerprint(m,v)
      c.detail = execute(m,v,c.path,c.digest,original)
      const record = readEvidence(c.path)
      c.status = record.result
      c.timestamp = record.timestamp
      c.executed = true
    }
    for (const v of m.verification) {
      const c = checks.get(v.id)
      if (c.digest !== fingerprint(m,v)) c.status = 'stale'
    }
  }
  const requirements = m.requirements.filter(r=>selected.has(r.id)).map(r=>{
    const issues = []
    const bindings = m.bindings.filter(b=>b.requirement===r.id)
    if (!bindings.length) issues.push('Missing implementation binding')
    for (const b of bindings) {
      if (b.file && !file(b.file)) issues.push('Missing implementation '+b.file)
      if (!b.file && !b.revision) issues.push('Missing revision for '+b.ref)
    }
    if (r.format && r.format !== 'inline' && !r.source) issues.push('Missing specification binding')
    if (r.source && !file(r.source)) issues.push('Missing specification '+r.source)
    const linked = [...checks.values()].filter(c=>c.requirements.includes(r.id))
    for (const required of new Set([...m.required,...r.additional ?? []])) {
      if (!linked.some(c=>c.mode===required)) issues.push('Missing verifier for '+required)
    }
    for (const c of linked) {
      for (const path of c.missing) issues.push('Missing input '+path)
      if ((strict || (run && (!mode || mode===c.mode))) && c.status!=='passed') issues.push(c.id+' '+c.status)
    }
    return {...r,bindings,checks:linked,gaps:issues}
  })
  const gapCount = gaps.length + requirements.reduce((sum,r)=>sum+r.gaps.length,0)
  const covered = requirements.filter(r=>!r.gaps.length && r.checks.every(c=>c.status==='passed')).length
  return {project:m.project,action,changes,gaps,requirements,gapCount,covered,total:requirements.length}
}
