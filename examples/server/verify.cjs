import('./server.js').then(async ({server})=>{
  const app = server()
  app.listen(0,'127.0.0.1')
  await require('node:events').once(app,'listening')
  try {
    const response = await fetch('http://127.0.0.1:'+app.address().port+'/health')
    require('node:assert/strict').equal(response.status,200)
  } finally {
    app.close()
  }
})
