#!/usr/bin/env node
import {readFileSync, writeFileSync, mkdirSync, statSync, realpathSync, lstatSync} from 'node:fs'
import {dirname, isAbsolute, relative, sep} from 'node:path'
import {spawnSync} from 'node:child_process'

const manifest = 'spec/manifest.json'
const starter = {
  version: 1, required: ['test'],
  requirements: [{
    id: 'REQ-001', statement: 'Replace with an observable behavior',
    specification: {format: 'inline'},
    implementation: [], checks: []
  }]
}
const usage = 'spec init [--skill] | spec gaps [--json] | spec verify [--json]'
const [action, ...flags] = process.argv.slice(2)
const json = flags.includes('--json')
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
const string = x => typeof x === 'string' && x.trim() && !x.includes('\0')
const strings = xs => Array.isArray(xs) && xs.every(string)
function file(path) {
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
function inspect() {
  assert(file(manifest), 'Missing manifest. Run spec init')
  const m = JSON.parse(readFileSync(manifest,'utf8'))
  assert(m.version === 1 && strings(m.required) && m.required.length &&
    Array.isArray(m.requirements), 'Expected version 1, nonempty required modes and requirements array')
  const ids = new Set()
  const rows = m.requirements.map(r => {
    const {id, statement, specification:s, implementation, checks} = r
    assert(string(id) && !ids.has(id), 'Missing or duplicate ID ' + id)
    ids.add(id)
    assert(string(statement) && string(s?.format) && strings(implementation) &&
      Array.isArray(checks) && strings(r.additional ?? []), 'Invalid fields in ' + id)
    const gaps = []
    if (s.format !== 'inline' && !s.file) gaps.push('Missing specification binding')
    if (s.file !== undefined && !file(s.file)) gaps.push('Missing specification ' + s.file)
    if (!implementation.length) gaps.push('Missing implementation binding')
    for (const path of implementation) if (!file(path)) gaps.push('Missing implementation ' + path)
    for (const c of checks) {
      assert(string(c.mode) && strings(c.command) && c.command.length, 'Invalid check in ' + id)
    }
    for (const mode of new Set([...m.required, ...r.additional ?? []])) {
      if (!checks.some(c => c.mode === mode)) gaps.push('Missing verifier for ' + mode)
    }
    return {id, statement, specification:s, implementation, gaps,
      checks:checks.map(({mode,command}) => ({mode,command,status:'unrun'}))}
  })
  return {action, gaps:rows.length ? [] : ['No requirements declared'], requirements:rows}
}
function run() {
  if (!action || ['help','--help','-h'].includes(action)) return console.log(usage)
  if (action === 'init') {
    assert(flags.every(f=>f==='--skill'),usage)
    create(manifest, JSON.stringify(starter,null,2)+'\n')
    if (flags.length) create('.agents/skills/spec/SKILL.md', readFileSync(new URL('./SKILL.md',import.meta.url)))
    return
  }
  assert(['verify','gaps'].includes(action) && flags.every(f=>f==='--json'),usage)
  const report = inspect()
  let count = report.gaps.length
  for (const r of report.requirements) {
    if (action === 'verify') for (const c of r.checks) {
      const [exe,...args] = c.command
      const p = spawnSync(exe,args,{encoding:'utf8',timeout:120000, stdio:['ignore','pipe','pipe']})
      c.status = !p.error && p.status === 0 ? 'passed' : 'failed'
      c.exit = p.status
      if (c.status === 'failed') {
        c.detail = [p.error?.message,p.signal,p.stderr,p.stdout].filter(Boolean).join('\n').slice(-3000)
        r.gaps.push('Failed ' + c.mode + ' ' + JSON.stringify(c.command))
      }
    }
    count += r.gaps.length
  }
  report.gapCount = count
  if (json) console.log(JSON.stringify(report,null,2))
  else {
    for (const msg of report.gaps) console.log(msg)
    for (const r of report.requirements) {
      console.log(r.id, r.statement)
      for (const msg of r.gaps) console.log('  -',msg)
      for (const c of r.checks) console.log(' ',c.mode,c.status,c.detail || '')
    }
    console.log(count, 'gap(s)')
  }
  process.exitCode = count ? 1 : 0
}
try { run() } catch (e) {
  if (json) console.log(JSON.stringify({error:e.message}))
  else console.error(e.message)
  process.exitCode = 2
}
