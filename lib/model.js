import {readFileSync,realpathSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {isAbsolute,relative,sep} from 'node:path'
function assert(ok, message) {
  if (!ok) throw Error(message)
}
const string = x => typeof x === 'string' && x.trim() && !x.includes('\0')
export function file(path) {
  assert(string(path) && !isAbsolute(path) && !path.split(/[\\/]/).includes('..'), 'Invalid project path ' + path)
  try {
    const rel = relative(realpathSync('.'), realpathSync(path))
    assert(!isAbsolute(rel) && rel.split(sep)[0] !== '..', 'Outside project ' + path)
    return statSync(path).isFile()
  } catch (e) {
    if (['ENOENT','ENOTDIR'].includes(e.code)) return false
    throw e
  }
}
export const manifest = 'spec/manifest.json'
const schema = name => JSON.parse(readFileSync(new URL('../standard/'+name+'.schema.json', import.meta.url)))
const model = schema('manifest')
const evidence = schema('evidence')

// Interpret only the keywords used in the bundled schemas.
function validate(value, rule, path) {
  if (rule.$ref) return validate(value, model.$defs[rule.$ref.split('/').pop()], path)
  const error = 'Invalid ' + path
  if ('const' in rule) assert(value === rule.const, error)
  if (rule.enum) assert(rule.enum.includes(value), error)
  if (rule.type === 'string') assert(string(value) && new RegExp(rule.pattern).test(value), error)
  if (rule.type === 'array') {
    assert(Array.isArray(value) && value.length >= rule.minItems, error)
    value.forEach((item,n)=>validate(item,rule.items,path+'['+n+']'))
  }
  if (rule.type === 'object') {
    assert(value && typeof value === 'object' && !Array.isArray(value),error)
    for (const key of rule.required) assert(Object.hasOwn(value,key), 'Missing '+path+'.'+key)
    for (const [key,item] of Object.entries(value)) {
      assert(Object.hasOwn(rule.properties,key),'Unknown field '+path+'.'+key)
      validate(item,rule.properties[key],path+'.'+key)
    }
  }
}
export function readEvidence(path) {
  if (!file(path)) return
  const record = JSON.parse(readFileSync(path))
  validate(record,evidence,path)
  return record
}
function upgrade(m) {
  const bindings = [], verification = []
  const requirements = m.requirements.map(({id,statement,specification,implementation,checks,additional},n)=>{
    assert(Array.isArray(implementation) && Array.isArray(checks) && string(specification.format),'Invalid v1 requirement')
    for (const path of implementation) bindings.push({requirement:id,file:path})
    checks.forEach(({mode,command},j)=>verification.push({id:'legacy-'+n+'-'+j,requirements:[id],mode,command}))
    const r = {id,statement,format:specification.format}
    if (additional !== undefined) r.additional = additional
    if (specification.file !== undefined) r.source = specification.file
    return r
  })
  return {version:2,project:'legacy',required:m.required,requirements,bindings,verification}
}
export function load() {
  assert(file(manifest),'Missing manifest. Run spec init')
  const raw = JSON.parse(readFileSync(manifest))
  const m = raw.version === 1 ? upgrade(raw) : raw
  validate(m,model,'manifest')
  const ids = new Set()
  for (const {id} of [...m.requirements,...m.verification]) {
    assert(!ids.has(id),'Missing or duplicate ID '+id)
    ids.add(id)
  }
  const req = new Map(m.requirements.map(r=>[r.id,r]))
  const visited = new Set(), active = new Set()
  function visit(id) {
    assert(req.has(id),'Unknown requirement '+id)
    assert(!active.has(id),'Dependency cycle at '+id)
    if (visited.has(id)) return
    active.add(id)
    for (const dep of req.get(id).dependsOn ?? []) visit(dep)
    active.delete(id)
    visited.add(id)
  }
  for (const id of req.keys()) visit(id)
  for (const b of m.bindings) {
    visit(b.requirement)
    assert(b.file || b.ref,'Binding needs file or ref for '+b.requirement)
  }
  for (const v of m.verification) {
    v.requirements.forEach(visit)
    v.inputs = [...new Set([...m.inputs ?? [], ...v.inputs ?? []])]
  }
  return m
}
export function closure(m,ids) {
  const result = new Set(ids)
  const index = new Map(m.requirements.map(r=>[r.id,r]))
  for (const id of result) for (const dep of index.get(id).dependsOn ?? []) result.add(dep)
  return result
}
export function inputs(m,ids) {
  const requirements = m.requirements.filter(r=>ids.has(r.id))
  const bindings = m.bindings.filter(b=>ids.has(b.requirement))
  const paths = [...requirements.map(r=>r.source), ...bindings.map(b=>b.file)].filter(Boolean)
  return {requirements,bindings,paths}
}
export function verifierInputs(m,v) {
  const data = inputs(m,closure(m,v.requirements))
  data.paths.push(...v.inputs ?? [])
  return data
}
export function fingerprint(m,v) {
  const {requirements,bindings,paths} = verifierInputs(m,v)
  const hash = createHash('sha256')
  // Discard cache entries from runners that sampled inputs only at run start.
  hash.update('spec-fingerprint-v2')
  hash.update(JSON.stringify([m.project,m.required,v,requirements,bindings]))
  for (const path of paths) {
    const digest = file(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : null
    hash.update(JSON.stringify([path,digest]))
  }
  return hash.digest('hex')
}
