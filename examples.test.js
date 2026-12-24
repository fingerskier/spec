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
