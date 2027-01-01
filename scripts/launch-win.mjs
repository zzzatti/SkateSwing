import {spawn} from 'node:child_process'
import {serve} from './serve.mjs'

const server=await serve('build',0)
const address=server.address()
if(!address||typeof address==='string')throw new Error('Could not bind the local game server')
const url=`http://127.0.0.1:${address.port}/`
console.log('SkateSwing is running at '+url)

if(process.platform==='win32'&&!process.argv.includes('--no-browser')) {
  const browser=spawn('cmd.exe',['/c','start','',url],{stdio:'ignore',windowsHide:true})
  browser.on('error',error=>console.error('Could not open the browser:',error.message))
}

for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)))
