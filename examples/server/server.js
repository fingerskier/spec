import {createServer} from 'node:http'
export function server() {
  return createServer((req,res)=>{
    res.writeHead(req.url === '/health' ? 200 : 404)
    res.end()
  })
}
