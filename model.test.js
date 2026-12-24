import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './fixture.js'
test('validate the graph before execution and invalidate shared evidence',t=>{
  const {run,write,read,exists}=fixture(t)
  run('init')
  const path='spec/manifest.json'
  const m=JSON.parse(read(path))
  m.requirements.push({id:'B',statement:'Derived',dependsOn:['REQ-001']})
  m.bindings=[{requirement:'REQ-001',ref:'board',revision:'1'},{requirement:'B',file:'model.txt'}]
  write('model.txt','1')
  m.verification=[{id:'V',mode:'test',requirements:['REQ-001','B'],command:[process.execPath,'-e',
    "require('fs').appendFileSync('ran',JSON.parse(process.env.SPEC_TASK).verifier.id)"]}]
  const save=()=>write(path,JSON.stringify(m))
  for (const dep of ['missing','B']) {
    m.requirements[0].dependsOn=[dep]
    save()
    assert.equal(run('verify').status,2)
    assert.ok(!exists('ran'))
  }
  delete m.requirements[0].dependsOn
  save()
  assert.equal(run('check').status,0)
  assert.equal(run('check','--strict').status,1)
  assert.equal(run('verify','--mode','test').status,0)
  assert.equal(read('ran'),'V')
  assert.equal(run().status,0)
  assert.match(run('report','--format','mermaid').stdout,/requires/)
  assert.equal(JSON.parse(run('inspect','B','--dependencies','--json').stdout).total,2)
  write('model.txt','2')
  assert.match(run('report').stdout,/stale/)
  assert.equal(run('verify','B').status,0)
  m.bindings[0].revision='2'
  save()
  assert.equal(run('report').status,1)
  assert.equal(read('ran'),'VV')
})
