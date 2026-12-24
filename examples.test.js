import test from 'node:test'
import assert from 'node:assert/strict'
import {cpSync} from 'node:fs'
import {fixture} from './fixture.js'
for (const project of ['hardware','server','game']) test(project,t=>{
  const {cwd,run,write}=fixture(t)
  cpSync('examples/'+project,cwd,{recursive:true})
  const p=run('verify','--json')
  assert.equal(p.status,0,p.stdout)
  assert.equal(JSON.parse(p.stdout).covered,1)
  if (project==='hardware') {
    write('output-mV.txt','5500')
    assert.equal(run('verify').status,1)
  }
})

test('an editorial check needs only a manifest and a command',t=>{
  const {run,write}=fixture(t)
  run('init')
  write('spec/manifest.json',JSON.stringify({
    version:2, project:'memo', required:['editorial'],
    requirements:[{id:'DECISION',statement:'The memo has a Decision heading.'}],
    bindings:[{requirement:'DECISION',file:'memo.md'}],
    verification:[{id:'heading',requirements:['DECISION'],mode:'editorial',
      command:[process.execPath,'-e',"require('assert').ok(require('fs').readFileSync('memo.md','utf8').split('\\n').includes('## Decision'))"]}]
  }))
  write('memo.md','# Memo')
  assert.equal(run('verify').status,1)
  write('memo.md','# Memo\n## Decision')
  assert.equal(run('verify').status,0)
})
