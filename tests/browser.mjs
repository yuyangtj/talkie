import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const html=readFileSync('dist/Talkie-Svenska.html','utf8')
const url=pathToFileURL(resolve('dist/Talkie-Svenska.html')).href
for(const engine of process.env.WEBKIT?[chromium,webkit]:[chromium]){
 const browser=await engine.launch(process.env.CHROME&&engine===chromium?{channel:'chrome'}:{})
 try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:860},reducedMotion:'reduce'})
  const click=name=>page.getByRole('button',{name:new RegExp(name)}).click({timeout:4000})
  const pose=()=>page.locator('[data-pose]').getAttribute('data-pose')
  await page.goto(url)
  await page.getByLabel('Practice phrase').selectOption({label:'Bil, by, bu, bo.'})
  await page.getByRole('button',{name:'yː',exact:true}).click()
  assert.equal(await pose(),'front')
  await click('Silent preview')
  await click('Stop')
  await page.getByRole('button',{name:'English',exact:true}).click()
  await click("Recordings")
  await click('Play sample')
  await page.waitForTimeout(300)
  await click('Pause')
  const jaw=page.locator('.stage [data-jaw]')
  const initial=await jaw.getAttribute('data-jaw')
  await click('Appearance')
  await click('Use Pippin')
  assert.equal(await jaw.getAttribute('data-jaw'),initial)
  assert.equal(await jaw.locator('path').first().getAttribute('stroke'),'#362544')
  await click('Reset')
  await click('Motion')
  const before=await pose()
  await click('Pippin')
  assert.equal(await pose(),before)
  await click('No mouth')
  assert.equal(await page.locator('[data-pose]').count(),0)
  await click('Mouth only')
  assert.equal(await pose(),before)
  await click('Full face')
  await click('Emma')
  await click('pucker')
  assert.equal(await pose(),'pucker')
  await click('Auto sync')
  assert.equal(await pose(),before)
  const frozen=await pose()
  await page.waitForTimeout(100)
  assert.equal(await pose(),frozen)
  for(const [t,p] of [[1.34,'pucker'],[.49,'closed'],[.83,'bite'],[1.435,'closed'],[1.68,'closed'],[2.54,'rest']]){
    const actual=await page.getByLabel('Seek').evaluate((input,t)=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,String(t))
      input.dispatchEvent(new Event('input',{bubbles:true}))
      return new Promise(resolve=>requestAnimationFrame(()=>resolve(document.querySelector('[data-pose]').dataset.pose)))
    },t)
    assert.equal(actual,p)
  }
  await click('Resume')
  await page.getByText('Finished',{exact:true}).waitFor({timeout:4000})
  assert.equal(await pose(),'rest')
  await click('Replay');await click('Replay');await click('Stop')
  assert.equal(await pose(),'rest')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await page.getByText('Open a Talkie clip').click()
  const upload=data=>page.getByLabel('Talkie clip').setInputFiles({
    name:'speech.talkie.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
  })
  const clip={transcript:'Imported clip',mimeType:'audio/wav',
    audioBase64:readFileSync('apps/demo/src/sample/sample.wav','base64'),
    cues:[{start:0,end:2,pose:'front'}]}
  await upload({...clip,cues:[{start:0,end:4,pose:'front'}]})
  await page.getByText(/Choose a valid Talkie/).waitFor({timeout:3000})
  await upload(clip)
  await page.getByText(/Imported clip/).waitFor({timeout:3000})
  await page.getByRole('button',{name:'▶ Play',exact:true}).click({timeout:3000})
  await page.locator('[data-pose="front"]').waitFor({timeout:3000})
  await click('Stop')
  await page.route('http://pippin.test/**',async route=>{
   const path=new URL(route.request().url()).pathname
   if(path==='/')return route.fulfill({contentType:'text/html',body:html})
   if(path==='/api/status')return route.fulfill({json:{available:true}})
   return route.abort()
  })
  await page.goto('http://pippin.test/')
  await click('Recordings & Azure')
  await click('Speak')
  await page.getByText(/Try Play sample/).waitFor({timeout:3000})
  await page.evaluate(()=>{
    window.fetch=()=>new Promise(resolve=>{window.finish=()=>resolve(new Response('bad response'))})
  })
  await click('Speak');await click('Cancel');await click('Play sample')
  await page.evaluate(()=>window.finish())
  await page.waitForTimeout(150)
  assert.equal(await page.getByText('Playing',{exact:true}).count(),1)
  assert.equal(await page.getByText(/Try Play sample/).count(),0)
  await page.close()
  console.log(engine.name(),width,'passed')
 }
 }finally{await browser.close()}
}
