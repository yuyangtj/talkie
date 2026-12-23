import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Live, billable. Requires npm start. Chrome uses synthetic microphone input.
const browser=await chromium.launch({channel:process.env.CHROME?'chrome':undefined,
 args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
try{
 const page=await browser.newPage({viewport:{width:390,height:860}})
 page.setDefaultTimeout(8000)
 await page.addInitScript(()=>{
   window.starts=[]
   const request=window.fetch
   window.aborts=0
   window.fetch=(url,options)=>{
     if(url==='/api/assistant/stream')options.signal.addEventListener('abort',()=>window.aborts++)
     return request(url,options)
   }
   const start=AudioBufferSourceNode.prototype.start
   window.scheduled=[]
   AudioBufferSourceNode.prototype.start=function(at){
     if(!window.scheduled.length){
       const meter=this.context.createAnalyser()
       window.meter=meter
       const values=new Float32Array(meter.fftSize)
       const check=()=>{
         meter.getFloatTimeDomainData(values)
         if(values.some(x=>Math.abs(x)>.01))window.voiced=performance.now()-window.begin
         else if(meter.context.state==='running')requestAnimationFrame(check)
       }
       requestAnimationFrame(check)
     }
     this.connect(window.meter)
     window.scheduled.push(performance.now()-window.begin+1000*(at-this.context.currentTime))
     return start.call(this,at)
   }
   const Native=window.Audio
   window.Audio=class extends Native{
     constructor(){
       super()
       this.addEventListener('playing',()=>window.starts.push(performance.now()-window.begin))
     }
   }
 })
 await page.goto('http://127.0.0.1:5173/')
 const button=name=>page.getByRole('button',{name,exact:true})
 await button('Assistant').click()
 const reply=page.getByLabel('Assistant reply')
 const provider=page.getByLabel('Speech provider')
 assert.equal(await provider.inputValue(),'gemini')
 for(const [lang,text] of [['Svenska','Jag tänkte att vi kunde ta en fika efter jobbet.'],['English','Would you like me to open your notes while you wait?']]){
   await button(lang).click()
   await reply.fill(text)
   await page.evaluate(()=>{
     performance.clearResourceTimings()
     window.scheduled=[]
     window.voiced=undefined
     window.begin=performance.now()
     document.querySelector('.voice .primary').click()
   })
   await page.getByText('Playing',{exact:true}).waitFor()
   await page.waitForFunction(()=>Number(document.querySelector('[data-jaw]')?.dataset.jaw)>0)
   await page.getByText('Finished',{exact:true}).waitFor()
   const timing=await page.evaluate(()=>{
     const resource=performance.getEntriesByType('resource').find(t=>t.name.endsWith('/api/assistant/stream'))
     return {first:Math.round(resource.responseStart-window.begin),play:Math.round(window.scheduled[0]),
       voiced:Math.round(window.voiced),end:Math.round(resource.responseEnd-window.begin),chunks:window.scheduled.length}
   })
   console.log(lang,'Gemini first bytes, scheduled playback, response end (ms)',timing)
   assert.ok(timing.chunks>1&&timing.play<timing.end&&timing.voiced<timing.end)
 }
 await page.evaluate(()=>{window.scheduled=[];void window.talkie.speak('This sentence should be interrupted before the entire response has been sent to the browser.','en')})
 await page.getByText('Playing',{exact:true}).waitFor()
 await button('Stop').click()
 await page.getByText('Stopped',{exact:true}).waitFor()
 const stopped=await page.evaluate(()=>window.scheduled.length)
 await page.waitForTimeout(500)
 assert.equal(await page.evaluate(()=>window.scheduled.length),stopped)
 assert.equal(await page.evaluate(()=>window.aborts),1)
 await provider.selectOption('cloud')
 for(const [lang,text] of [['Svenska','Jag vill köpa en blå bil.'],['English','Your coffee is ready. How are you?']]){
   await button(lang).click()
   await reply.fill(text)
   await page.evaluate(()=>{window.starts=[];window.begin=performance.now();document.querySelector('.voice .primary').click()})
   await page.getByText('Playing',{exact:true}).waitFor()
   await page.waitForFunction(()=>Number(document.querySelector('[data-jaw]')?.dataset.jaw)>0)
   await page.getByText('Finished',{exact:true}).waitFor()
   const starts=await page.evaluate(()=>window.starts)
   assert.equal(starts.length,lang==='English'?2:1)
   console.log(lang,'click to playing events (ms)',starts.map(Math.round))
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 // Exercise replacement and microphone interruption without further Cloud requests.
 const sample=await import('node:fs').then(fs=>fs.readFileSync('apps/demo/src/sample/sample.wav','base64'))
 await page.route('**/api/assistant',route=>{
   const {text,language}=route.request().postDataJSON()
   return route.fulfill({json:{transcript:text,language,mimeType:'audio/wav',audioBase64:sample,cues:[{start:0,end:2,pose:'open'}]}})
 })
 await page.evaluate(()=>{void window.talkie.speak('First. Second.','en')})
 await page.getByText('First.',{exact:true}).waitFor()
 await page.evaluate(()=>{void window.talkie.speak('Replacement.','en')})
 await page.getByText('Replacement.',{exact:true}).waitFor()
 await button('Stop').click()
 await page.getByText('Stopped',{exact:true}).waitFor()
 await page.evaluate(()=>{AnalyserNode.prototype.getFloatTimeDomainData=function(a){a.fill(.15)}})
 await page.getByLabel('Interrupt with microphone').check()
 await button('▶ Speak').click()
 await page.getByText('Stopped',{exact:true}).waitFor()
 await page.getByLabel('Interrupt with microphone').uncheck()
 console.log('Replacement, stop and simulated microphone interruption passed')
}finally{await browser.close()}
