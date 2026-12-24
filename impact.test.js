import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fixture} from './fixture.js'
test('impact follows indirect dependencies and ignores unrelated files',t=>{
  const {cwd,run,write,read}=fixture(t)
  const git=(...args)=>execFileSync('git',args,{cwd})
  git('init','-q','-b','main')
  run('init')
  const path='spec/manifest.json'
  const m=JSON.parse(read(path))
  m.requirements=['A','B','C','D'].map((id,n)=>({id,statement:id,dependsOn:n===1?['A']:n===2?['B']:[]}))
  for (const {id} of m.requirements) {
    write(id+'.txt','original')
    m.bindings.push({requirement:id,file:'./'+id+'.txt'})
    m.verification.push({id:'V'+id,mode:'test',requirements:[id],command:[process.execPath,'-e','process.exit(0)']})
  }
  write(path,JSON.stringify(m))
  git('add','.')
  git('-c','user.name=Spec','-c','user.email=test@example.org','-c','commit.gpgsign=false','commit','-qm','baseline')
  write('A.txt','changed')
  write('other','untracked')
  const p=run('impact','--diff','main','--verify','--json')
  assert.equal(p.status,0,p.stdout+p.stderr)
  const report=JSON.parse(p.stdout)
  assert.deepEqual(report.changes.ids,['A','B','C'])
  assert.equal(report.covered,3)
})
