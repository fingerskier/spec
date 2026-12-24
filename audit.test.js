import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './fixture.js'
const path='spec/manifest.json'
test('gaps and evidence are distinct',t=>{
  const {run,read,write,exists}=fixture(t)
  run('init')
  const m={version:1,required:['test'],requirements:[{id:'R',statement:'Legacy',specification:{format:'inline'},implementation:[],checks:[]}]}
  const r=m.requirements[0]
  const save=()=>write(path,JSON.stringify(m))
  const audit=(action,status)=>{
    const p=run(action,'--json')
    assert.equal(p.status,status,p.stdout)
    return JSON.parse(p.stdout)
  }
  assert.equal(audit('gaps',1).gapCount,2)
  r.implementation=['code.js']
  r.specification={format:'quint',file:'model.qnt'}
  r.additional=['model']
  r.checks=[{mode:'test',command:[process.execPath,'-e',"require('fs').writeFileSync('ran','1')"]}]
  save()
  assert.equal(audit('gaps',1).gapCount,3)
  write('code.js','')
  write('model.qnt','')
  r.checks.push({mode:'model',command:[process.execPath,'-e','process.exit(3)']})
  save()
  for (const action of ['check','report','inspect']) {
    const p = action==='inspect' ? run(action,'R') : run(action)
    assert.equal(p.status,action==='report'?1:0)
  }
  assert.equal(audit('gaps',0).requirements[0].checks[0].status,'unrun')
  assert.ok(!exists('ran'))
  m.requirements.push(r)
  save()
  assert.match(audit('verify',2).error,/duplicate/)
  assert.ok(!exists('ran'))
  m.requirements.pop()
  save()
  assert.deepEqual(audit('verify',1).requirements[0].checks.map(c=>c.status),['passed','failed'])
  assert.ok(exists('ran'))
  r.checks.pop()
  r.additional=[]
  save()
  audit('verify',0)
  m.requirements=[]
  save()
  audit('gaps',1)
})
