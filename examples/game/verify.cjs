import('./health.js').then(({applyDamage})=>{
  for (let hp=0;hp<=100;hp++) for (let damage=0;damage<=120;damage++)
    require('node:assert/strict').ok(applyDamage(hp,damage)>=0)
})
