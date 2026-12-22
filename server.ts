import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {createRequire} from 'node:module'
import {plain,synthesize} from './azure.ts'
if(existsSync('.env'))process.loadEnvFile('.env')
const {AZURE_SPEECH_KEY:key,AZURE_SPEECH_REGION:region}=process.env
const sdk=key&&region?createRequire(import.meta.url)('microsoft-cognitiveservices-speech-sdk'):null
const prod=process.argv.includes('--prod')
const vite=prod?null:await (await import('vite')).createServer({server:{middlewareMode:true,hmr:false},appType:'spa'})
createServer(async(req,res)=>{
 function send(code:number,v:unknown){
   res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
   res.end(JSON.stringify(v))
 }
 if(req.url==='/api/status')return send(200,{available:!!sdk})
 if(req.url==='/api/speech'){
   if(req.method!=='POST')return send(405,{})
   if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(415,{})
   let text=''
   try{
     let input=''
     req.setEncoding('utf8')
     for await(const part of req){input+=part;if(input.length>4096)return send(413,{})}
     text=plain(JSON.parse(input).text)
   }catch{return send(400,{})}
   if(!text)return send(400,{})
   if(!sdk)return send(503,{})
   const abort=new AbortController()
   res.once('close',()=>abort.abort())
   const timeout=setTimeout(()=>abort.abort(),20000)
   try{
     const config=sdk.SpeechConfig.fromSubscription(key,region)
     config.speechSynthesisVoiceName='en-US-JennyNeural'
     config.speechSynthesisOutputFormat=sdk.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm
     const clip=await synthesize(new sdk.SpeechSynthesizer(config,null),text,sdk.ResultReason.SynthesizingAudioCompleted,abort.signal)
     send(200,clip)
   }catch(e){if(!res.destroyed)send(abort.signal.aborted?504:/429|quota|TooManyRequests/i.test(String(e))?429:502,{})}
   finally{clearTimeout(timeout)}
   return
 }
 if((req.url==='/apps/mini/'||req.url==='/apps/lab/')&&!vite){
   const html=await readFile(req.url==='/apps/lab/'?'dist/Timing.html':'dist/Signal.html').catch(()=>null)
   if(!html)return send(404,{})
   res.writeHead(200,{'Content-Type':'text/html'})
   res.end(html)
   return
 }
 if(vite)return vite.middlewares(req,res)
 if(req.url==='/'||req.url==='/index.html'){
   try{const html=await readFile('dist/Talkie-Svenska.html');res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return}catch{}
 }
 send(404,{})
}).listen(5173,'127.0.0.1',()=>console.log('Talkie at http://127.0.0.1:5173'))
