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
