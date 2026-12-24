import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './fixture.js'
test('skill is optional and init preserves edits',t=>{
  const {run,read,exists,write}=fixture(t)
  const skill='.agents/skills/spec/SKILL.md'
  assert.equal(run('init').status,0)
  assert.ok(!exists(skill))
  write('spec/manifest.json','custom')
  assert.equal(run('init','--skill').status,0)
  assert.match(read(skill),/spec check/)
  write(skill,'local')
  assert.equal(run('init','--skill').status,0)
  assert.equal(read(skill),'local')
  assert.equal(read('spec/manifest.json'),'custom')
})
