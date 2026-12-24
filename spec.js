#!/usr/bin/env node
import {readFileSync,writeFileSync,mkdirSync,lstatSync} from 'node:fs'
import {dirname,basename} from 'node:path'
import {parseArgs} from 'node:util'
import {load,manifest} from './lib/model.js'
import {evaluate} from './lib/runner.js'

const usage = `spec init [--skill]
spec check [--strict]
spec inspect ID [--dependencies]
spec verify [ID] [--mode MODE]
spec impact --diff REF [--verify]
spec report [--format text|json|mermaid]
Use --json for machine-readable inspection and verification.`
function assert(ok, message) {
  if (!ok) throw Error(message)
}
function create(path, content) {
  let parent = '.'
  for (const part of dirname(path).split('/')) {
    parent += '/' + part
    if (!lstatSync(parent, {throwIfNoEntry:false})) mkdirSync(parent)
    assert(lstatSync(parent).isDirectory(), 'Expected a directory at ' + parent)
  }
  try {
    writeFileSync(path, content, {flag:'wx'})
    console.log('Created ' + path)
  } catch (e) {
    if (e.code !== 'EEXIST') throw e
    console.log('Kept ' + path)
  }
}

function mermaid(report) {
  const lines = ['flowchart TD']
  let n = 0
  for (const r of report.requirements) {
    lines.push('  R_'+r.id+'["'+r.id+'"]')
    for (const dep of r.dependsOn ?? []) lines.push('  R_'+r.id+' -->|requires| R_'+dep)
    for (const b of r.bindings) {
      const label = (b.file ?? b.ref).replace(/[^a-zA-Z0-9_./ -]/g,'_')
      lines.push('  B'+n+++'["'+label+'"] -->|bound to| R_'+r.id)
    }
    for (const c of r.checks) lines.push('  V_'+c.id+'["'+c.id+' ('+c.status+')"] -->|checks| R_'+r.id)
  }
  return lines.join('\n')
}
function print(report,format) {
  if (format==='json') return console.log(JSON.stringify(report,null,2))
  if (format==='mermaid') return console.log(mermaid(report))
  for (const gap of report.gaps) console.log(gap)
  for (const r of report.requirements) {
    console.log(r.id,r.statement)
    if (report.action==='inspect') {
      console.log('  specification',r.source ?? 'inline')
      for (const dep of r.dependsOn ?? []) console.log('  requires',dep)
      for (const b of r.bindings) console.log(' ',b.role ?? 'implements',b.file ?? '',b.ref ?? '',b.revision ?? '')
    }
    for (const msg of r.gaps) console.log('  -',msg)
    for (const c of r.checks) {
      console.log(' ',c.id,c.mode,c.status,c.detail || '')
      if (report.action==='inspect') console.log('   ',JSON.stringify(c.command))
    }
  }
  console.log(report.project,report.covered+'/'+report.total,'with passing evidence,',report.gapCount,'gap(s)')
}
function main() {
  const {values:o,positionals:[cmd='report',id,...extra]} = parseArgs({allowPositionals:true,options:{
    json:{type:'boolean'},skill:{type:'boolean'},dependencies:{type:'boolean'},strict:{type:'boolean'},
    diff:{type:'string'},verify:{type:'boolean'},format:{type:'string'},mode:{type:'string'},help:{type:'boolean',short:'h'}
  }})
  if (o.help || cmd==='help') return console.log(usage)
  const action = cmd==='gaps' ? 'check' : cmd
  const allowed = new Map([['init',['skill']],['check',['strict']],['inspect',['dependencies']],
    ['verify',['mode']],['impact',['diff','verify']],['report',['format']]])
  assert(allowed.has(action) && !extra.length && (!id || ['inspect','verify'].includes(action)),usage)
  for (const key of Object.keys(o)) assert(allowed.get(action).includes(key) || (key==='json' && action!=='init'),usage)
  assert((action!=='inspect'||id) && (action!=='impact'||o.diff) && o.mode!=='',usage)
  if (action==='init') {
    const starter = {version:2,project:basename(process.cwd()) || 'project',required:['test'],
      requirements:[{id:'REQ-001',statement:'Replace with an observable behavior'}],bindings:[],verification:[]}
    create(manifest,JSON.stringify(starter,null,2)+'\n')
    if (o.skill) create('.agents/skills/spec/SKILL.md',readFileSync(new URL('./SKILL.md',import.meta.url)))
    return
  }
  const format = o.json ? 'json' : o.format ?? 'text'
  assert(['text','json','mermaid'].includes(format),usage)
  const report = evaluate(load(),{...o,action,id,strict:o.strict || action==='report'})
  print(report,format)
  process.exitCode = report.gapCount ? 1 : 0
}
try { main() } catch (e) {
  if (process.argv.includes('--json') || process.argv.includes('json') || process.argv.includes('--format=json')) console.log(JSON.stringify({error:e.message}))
  else console.error(e.message)
  process.exitCode=2
}
