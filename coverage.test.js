import test from 'node:test'
import assert from 'node:assert/strict'
import {unlinkSync} from 'node:fs'
import {join} from 'node:path'
import {fixture} from './fixture.js'

function project(t) {
  const f = fixture(t)
  f.run('init')
  const ids = ['A','B','C','D']
  const m = {
    version:2, project:'review', required:['test'],
    requirements:ids.map(id=>({id,statement:id})),
    bindings:ids.map(requirement=>({requirement,file:requirement+'.txt'})),
    verification:ids.map(id=>({id:'V'+id,requirements:[id],mode:'test',
      command:[process.execPath,'-e',"require('fs').appendFileSync('ran',JSON.parse(process.env.SPEC_TASK).verifier.id)"]}))
  }
  for (const b of m.bindings) f.write(b.file,'original')
  function query(status,...args) {
    f.write('spec/manifest.json',JSON.stringify(m))
    const p = f.run(...args,'--json')
    assert.equal(p.status,status,p.stdout+p.stderr)
    return JSON.parse(p.stdout)
  }
  return {...f,m,query}
}

test('check identifies missing bindings and each missing mode even with passing checks',t=>{
  const {m,query}=project(t)
  m.bindings.shift()
  m.requirements[0].additional=['review']
  m.verification.pop()
  const {requirements:r,covered}=query(1,'verify')
  assert.equal(covered,2)
  assert.equal(r[0].checks[0].status,'passed')
  assert.deepEqual(r[0].gaps,['Missing implementation binding','Missing verifier for review'])
  assert.deepEqual(query(1,'check').requirements[3].gaps,['Missing verifier for test'])
})

test('inspect traces exact links and evidence without running commands',t=>{
  const {m,query,exists,read}=project(t)
  m.requirements[1].dependsOn=['A']
  m.requirements[2].dependsOn=['B']
  const direct=query(0,'inspect','C').requirements
  assert.equal(direct.length,1)
  assert.deepEqual(direct[0].dependsOn,['B'])
  assert.equal(direct[0].checks[0].status,'unrun')
  assert.ok(!exists('ran'))
  query(0,'verify','C')
  const rows=query(0,'inspect','C','--dependencies').requirements
  assert.deepEqual(rows.map(r=>r.id),['A','B','C'])
  assert.deepEqual(rows.map(r=>r.bindings[0]),m.bindings.slice(0,3))
  assert.deepEqual(rows.map(r=>r.checks[0].id),['VA','VB','VC'])
  assert.deepEqual(rows[2].checks[0].command,m.verification[2].command)
  assert.equal(rows[2].checks[0].status,'passed')
  assert.equal(read('ran'),'VC')
  m.bindings[0].ref='revised'
  assert.equal(query(0,'inspect','C').requirements[0].checks[0].status,'stale')
})

test('selection runs a shared check once and blocked checks preserve evidence',t=>{
  const {m,query,read,cwd}=project(t)
  const v=m.verification[0]
  v.requirements.push('B')
  v.inputs=['A.txt']
  m.verification.push({...v,id:'extra',mode:'review'})
  query(0,'verify','A','--mode','test')
  const path='.spec/check-VA.json'
  const saved=read(path)
  assert.deepEqual(JSON.parse(saved).requirements,['A','B'])
  assert.equal(query(0,'inspect','B').requirements[0].checks[0].status,'passed')
  unlinkSync(join(cwd,'A.txt'))
  assert.equal(query(1,'verify','A').requirements[0].checks[0].status,'blocked')
  assert.equal(read(path),saved)
  assert.equal(read('ran'),'VA')
})

test('coverage requires all checks, including extra modes, for the exact claim and check',t=>{
  const {m,query}=project(t)
  const extra={...m.verification[0],id:'extra',mode:'review',command:[process.execPath,'-e','process.exit(1)']}
  m.verification.push(extra)
  assert.equal(query(0,'verify','A','--mode','test').covered,0)
  assert.equal(query(1,'verify','A').covered,0)
  extra.command[2]='process.exit(0)'
  assert.equal(query(0,'verify','A').covered,1)
  m.requirements[0].statement='revised'
  assert.equal(query(1,'report').requirements[0].checks[0].status,'stale')
  query(0,'verify','A')
  extra.command[2]='true'
  assert.equal(query(1,'check','--strict').requirements[0].checks[1].status,'stale')
})

test('a check cannot lend a pass to file contents that it never tested',t=>{
  const {m,query,write,read}=project(t)
  const v=m.verification[0]
  v.command[2]="require('fs').writeFileSync('A.txt','changed')"
  m.verification.push({...v,id:'later',command:[process.execPath,'-e',
    "require('assert').equal(require('fs').readFileSync('A.txt','utf8'),'changed')"]})
  query(1,'verify')
  assert.equal(JSON.parse(read('.spec/check-VA.json')).result,'failed')
  write('A.txt','original')
  const report=query(1,'report')
  assert.equal(report.covered,3)
  assert.equal(report.requirements[0].checks[1].status,'stale')
})

test('manifest edits during execution stop the run before publishing a pass',t=>{
  const {m,query,exists}=project(t)
  m.verification[0].command[2]="require('fs').writeFileSync('spec/manifest.json','{}')"
  assert.match(query(2,'verify').error,/Manifest changed/)
  assert.ok(!exists('.spec/check-VA.json'))
  assert.ok(!exists('ran'))
})
