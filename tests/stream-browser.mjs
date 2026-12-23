import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Offline. Every request is intercepted and speech comes from the bundled sample.
const wav=readFileSync('apps/demo/src/sample/sample.wav')
const browser=await chromium.launch({channel:process.env.CHROME?'chrome':undefined,args:['--autoplay-policy=no-user-gesture-required']})
try{
 const page=await browser.newPage()
 page.setDefaultTimeout(8000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
   const {pathname}=new URL(route.request().url())
   if(pathname==='/')return route.fulfill({contentType:'text/html',body:readFileSync('dist/Talkie-Svenska.html')})
   if(pathname==='/api/status')return route.fulfill({json:{available:false,google:false,gemini:true}})
   if(pathname==='/api/assistant/stream')return route.fulfill({contentType:'application/octet-stream',body:wav.subarray(wav.indexOf('data')+8)})
   return route.abort()
 })
 await page.addInitScript(()=>{
   // Simulate a Bluetooth headset.
   Object.defineProperty(AudioContext.prototype,'outputLatency',{get:()=>.25})
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(at){
     window.context=this.context
     window.first??=at
     return start.call(this,at)
   }
   window.opened=[]
   const watch=()=>{
     const jaw=Number(document.querySelector('.stage [data-jaw]')?.getAttribute('data-jaw'))
     if(window.context&&jaw>0)window.opened.push(window.context.currentTime-window.first)
     requestAnimationFrame(watch)
   }
   requestAnimationFrame(watch)
 })
 await page.goto('http://127.0.0.1:5173/')
 await page.getByRole('button',{name:/Assistant/}).click()
 await page.getByRole('button',{name:'English',exact:true}).click()
 await page.locator('textarea').fill('Bob made five blue paper boats.')
 await page.getByRole('button',{name:/Speak/}).click()
 await page.getByText('Finished').first().waitFor()
 const opened=await page.evaluate(()=>window.opened)
 assert.ok(opened.length>20,'mouth moved in '+opened.length+' frames')
 assert.ok(opened[0]>=.25,'mouth opened '+opened[0]+' s after audio was scheduled')
 assert.deepEqual(errors,[])
 console.log('mouth first opened',opened[0].toFixed(3),'s after scheduling, with 0.25 s simulated output delay')
}finally{await browser.close()}
