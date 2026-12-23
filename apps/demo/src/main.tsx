import {Interruption} from './Interruption'
import {useAssistant} from './useAssistant'
import type {Reply} from './assistant'
import {examples} from './examples'
import React,{memo,useEffect,useMemo,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Character,cast,type Name,type Mode} from './Character'
import {sample,usePlayer} from './player'
import {poses,type Pose} from '../../../packages/lip-sync/index.ts'
import config from './characters/config.json'
import {Appearance} from './Appearance'
import {Mouth} from './Mouth'
import {naturalMotionAt,targets} from '../../../packages/lip-sync/index.ts'
import {useBrowserVoice,supported} from './browserVoice'
import {estimate,type Language,type Engine} from '../../../packages/lip-sync/index.ts'
import './style.css'

declare global {
 interface Window {talkie?:{speak:(reply:Reply,language:Language)=>Promise<void>,stop:()=>void}}
}
const Face=memo(Character)
function App(){
 const [lang,changeLang]=useState<Language>('sv')
 const [drafts,write]=useState({sv:examples.sv[0],en:examples.en[0]})
 const text=drafts[lang]
 const [azureText,setAzure]=useState(examples.en[0])
 const [engine,install]=useState<Engine>()
 const [loading,message]=useState('')
 const plan=useMemo(()=>estimate(text,lang,engine),[text,lang,engine])
 const p=usePlayer(),v=useBrowserVoice(lang)
 const [selected,inspect]=useState(-1)
 function setText(value:string){v.stop();auto();write({...drafts,[lang]:value})}
 async function loadEngine(){
   message('Loading…')
   try{
     const url='https://esm.sh/ephone@1.0.2?bundle'
     const module=await import(/* @vite-ignore */ url)
     const instance:Engine=await module.default(module.all)
     instance.setVoice('sv')
     if(!instance.textToIpa('hus').includes('ʉ'))throw Error()
     instance.setVoice('en-us')
     if(!instance.textToIpa('blue').includes('b'))throw Error()
     install(instance);message('Dictionary ready')
   }catch{message('Download unavailable. Built-in guide active.')}
 }
 const [browser,switchMode]=useState(true)
 const assistant=useAssistant()
 const [cloud,setCloud]=useState(false)
 const [gemini,setGemini]=useState(false)
 const [stream,setStream]=useState(false)
 const available=cloud||gemini
 const [chat,setChat]=useState(false)
 const [reply,setReply]=useState({sv:'Hej! Hur mår du?',en:'Hello! How are you?'})
 const active=chat?assistant:browser?v:p
 const busy=active.status==='Preparing',playing=active.status==='Playing'

 const [name,choose]=useState<Name>('Emma')
 const [mode,show]=useState<Mode>('full')
 const [expression,feel]=useState<'calm'|'happy'|'curious'>('calm')
 const [override,setOverride]=useState<Pose|''>('')
 const [online,setOnline]=useState(false)
 const [slow,speed]=useState(false)
 const [edit,editing]=useState(false)
 const [smooth,smoothing]=useState(true)
 const [styles,save]=useState(()=>Object.fromEntries(Object.entries(config).map(([k,v])=>[k,v.style])))
 const appearance=styles[name]
 const pose=override||active.pose
 const movement=override||!smooth||active.status==='Stopped'||active.status==='Finished'||active.status==='Ready'?targets[pose]
   :chat&&assistant.motion?assistant.motion:naturalMotionAt(active.clip.cues,active.time,'loudness' in active.clip?active.clip.loudness?.(active.time):1)
 useEffect(()=>{
   if(location.protocol!=='file:')fetch('/api/status').then(r=>r.json()).then(r=>{setOnline(r.available===true);setCloud(r.google===true);setGemini(r.gemini===true);setStream(r.gemini===true)}).catch(()=>{})
   document.documentElement.style.setProperty('--blink', (3+Math.random()*2)+'s')
 },[])
 function openAssistant(){
   v.stop();p.stop();auto();switchMode(false);setChat(true)
 }
 useEffect(()=>{
   if(!available)return
   window.talkie={stop:assistant.stop,speak:(line,language)=>{
     if(language!=='sv'&&language!=='en')return Promise.reject(Error('Use sv or en.'))
     openAssistant();changeLang(language)
     return assistant.speak(line,language,stream)
   }}
   return ()=>{delete window.talkie}
 },[available,stream])
 function auto(){setOverride('');inspect(-1)}
 return <main>
 <header><b><span>✳</span> Talkie</b><small>SVENSKA  /  ENGLISH</small></header>
 <article>
 <section className="stage" style={{background:config[name].background,'--eye':config[name].eyeY+'px'} as React.CSSProperties}>
 <div className="top"><div className="badge"><i className={playing?'live':''}/>{busy?'Preparing…':active.status}</div>
 <select aria-label="Expression" disabled={mode==='lips'} value={expression} onChange={e=>feel(e.target.value as typeof expression)}><option value="calm">Calm</option><option value="happy">Happy</option><option value="curious">Curious</option></select></div>
 {browser&&<section className="sounds">
 <div className="row"><b>Sounds</b><small>IPA · {lang.toUpperCase()}</small></div>
 <div className="phones">{plan.words.map(w=><div key={w.index}>
 <strong>{w.word}{w.source==='estimated'?'*':''}</strong>
 {w.phones.map(({ipa,cue})=><button key={cue.start} disabled={busy} title={w.word+' /'+ipa+'/ · '+cue.pose} aria-pressed={selected===cue.start||(!override&&(playing||active.status==='Paused')&&v.time>=cue.start&&v.time<cue.end)} onClick={()=>{if(playing)v.pause();if(mode==='base')show('full');setOverride(cue.pose);inspect(cue.start)}}>{ipa}</button>)}
 </div>)}</div>
 <p>{plan.words.some(w=>w.source==='estimated')?'* Approximate sounds from spelling. ':''}Select a sound to hold its mouth shape. ː marks length.</p>
 </section>}
 <Face {...{name,pose,mode,expression,appearance,movement}}/>
 <div className="layers">{(['full','base','lips'] as const).map((m,i)=><button key={m} aria-pressed={mode===m} onClick={()=>show(m)}>{['Full face','No mouth','Mouth only'][i]}</button>)}</div>
 </section>
 <section className="desk">
 <div className="cast">{(Object.keys(cast) as Name[]).map(n=><button key={n} aria-pressed={n===name} onClick={()=>choose(n)}>{n}</button>)}</div>
 <h1>Meet {name}<span>.</span></h1>
 {browser&&!supported&&<footer>Speech unavailable here. Try silent preview or open in Chrome.</footer>}
 <div className="sources">
 <button aria-pressed={browser} onClick={()=>{if(!browser){assistant.stop();setChat(false);p.stop();auto();switchMode(true)}}}>Practice</button>
 <button aria-pressed={!browser&&!chat} onClick={()=>{if(browser||chat){assistant.stop();setChat(false);v.stop();auto();switchMode(false)}}}>{online?'Recordings & Azure':'Recordings'}</button>
 {available&&<button aria-pressed={chat} onClick={openAssistant}>Assistant</button>}
 </div>
 {chat?<div className="voice">
 <div className="lang">{(['sv','en'] as const).map(l=><button key={l} aria-pressed={l===lang} onClick={()=>{assistant.stop();auto();changeLang(l)}}>{l==='sv'?'Svenska':'English'}</button>)}</div>
 <label>Speech provider
 <select value={stream?'gemini':'cloud'} onChange={e=>{assistant.stop();auto();setStream(e.target.value==='gemini')}}>
 {gemini&&<option value="gemini">Gemini · Kore · Streaming</option>}
 {cloud&&<option value="cloud">Cloud TTS · Standard A · Word marks</option>}
 </select></label>
 <textarea aria-label="Assistant reply"  lang={lang} value={reply[lang]} onChange={e=>setReply({...reply,[lang]:e.target.value})}/>
 <div className="controls">
 <button className="primary" disabled={!reply[lang].trim()} onClick={()=>{auto();void assistant.speak(reply[lang],lang,stream).catch(()=>{})}}>{busy||playing?'Replace':'▶ Speak'}</button>
 <button disabled={!playing&&!busy} onClick={()=>{auto();assistant.stop()}}>Stop</button>
 </div>
 {playing&&<p className="quote">{assistant.clip.transcript}</p>}
 <Interruption active={playing||busy} stop={assistant.stop}/>
 <footer role="status">{assistant.error||('Each sentence is sent to '+(stream?'Gemini TTS':'Google Cloud Text-to-Speech')+'. Spell out numbers.')}</footer>
 </div>:browser?<div className="voice">
 <div className="lang">{(['sv','en'] as const).map(l=><button key={l} aria-pressed={l===lang} onClick={()=>{v.stop();auto();changeLang(l)}}>{l==='sv'?'Svenska':'English'}</button>)}</div>
 <label>Voice
 <select disabled={!v.voices.length} value={v.voice?.voiceURI??''} onChange={e=>{v.stop();auto();v.select(e.target.value)}}>
 {!v.voices.length&&<option value="">No {lang==='sv'?'Swedish':'English'} voice found</option>}
 {v.voices.map((voice,i)=><option key={i} value={voice.voiceURI}>{voice.name} · {voice.lang} · {voice.localService?'Local':'Online'}</option>)}
 </select></label>
 <select className="example" aria-label="Practice phrase" value={examples[lang].includes(text)?text:''} onChange={e=>setText(e.target.value)}>
 <option value="" disabled>Practice phrases</option>
 {examples[lang].map(x=><option key={x}>{x}</option>)}</select>
 <textarea lang={lang} aria-label="Practice text" maxLength={300} value={text} onChange={e=>setText(e.target.value)}/>
 <div className="row"><label>Speed <select aria-label="Speech speed" value={v.rate} onChange={e=>{v.stop();auto();v.speed(+e.target.value)}}>
 {[.6,.8,.9,1,1.1,1.25,1.5].map(x=><option key={x} value={x}>{x}×</option>)}</select></label><small>{text.length} / 300</small></div>
 <div className="controls">
 <button className="primary" disabled={!text.trim()||busy||!v.voice} onClick={()=>{auto();v.speak(text,plan)}}>{busy?'Starting…':playing||v.status==='Paused'?'↻ Restart':'▶ Speak'}</button>
 <button disabled={!playing&&v.status!=='Paused'} onClick={()=>{auto();if(playing)v.pause();else v.resume()}}>{v.status==='Paused'?'Resume':'Pause'}</button>
 <button onClick={()=>{auto();v.stop()}}>{busy?'Cancel':'Stop'}</button>
 </div>
 <div className="preview"><button disabled={!plan.cues.length} onClick={()=>{auto();v.speak(text,plan,true)}}>▷ Silent preview</button>
 <small>{v.voice?.localService?'Local voice':v.voice?'Online voice':'Visual mode'}</small></div>
 <footer role="status">{v.error||(!v.voice?'Use silent preview or enable a matching system voice and reopen Chrome.':v.voice.localService?'Lip timing is estimated.':'This voice may send text to a speech provider. Lip timing is estimated.')}</footer>
 <details className="dictionary"><summary>Optional pronunciation dictionary</summary>
 <p>Load the eSpeak language pack from esm.sh for unfamiliar words. The download runs in this page. Pronunciation analysis happens locally.</p>
 <button disabled={!!engine||loading==='Loading…'||playing||busy||v.status==='Paused'} onClick={loadEngine}>{loading||'Load eSpeak'}</button></details>
 </div>:<>
 <p className="quote">“{p.clip.transcript}”</p>
 <div className="track"><input aria-label="Seek" type="range" min="0" max={p.length||1} step=".001" value={p.time} disabled={busy||!p.length} onChange={e=>{auto();p.seek(+e.target.value)}}/><output>{p.time.toFixed(2)} / {p.length.toFixed(2)}s</output></div>
 <div className="controls">
 {busy?<button onClick={p.stop}>Cancel</button>:<button className="primary" onClick={()=>{auto();if(playing)active.pause();else void p.play()}}>{playing?'Ⅱ  Pause':active.status==='Paused'?'▶  Resume':p.clip===sample?'▶  Play sample':'▶  Play'}</button>}
 <button disabled={busy} onClick={()=>{auto();p.stop()}}>■  Stop</button><button disabled={busy} onClick={()=>{auto();p.replay()}}>↻  Replay</button>
 <button aria-label="Half speed" aria-pressed={slow} onClick={()=>{p.rate(slow?1:.5);speed(!slow)}}>½×</button>
 </div>
 <details className="dictionary"><summary>Open a Talkie clip</summary>
 <p>Load a .talkie.json file with audio and mouth cues. It stays in this browser.</p>
 <input aria-label="Talkie clip" type="file" accept=".json" disabled={busy} onChange={e=>{
   const file=e.target.files?.[0]
   e.target.value=''
   if(file){auto();void p.importClip(file)}
 }}/>
 </details>
 {p.clip!==sample&&<button className="sample" onClick={()=>{auto();p.replay(sample)}}>Play sample</button>}
 </>}
 <hr/>
 <div className="row"><div className="cast"><button aria-pressed={!edit} onClick={()=>editing(false)}>Motion</button><button aria-pressed={edit} onClick={()=>editing(true)}>Appearance</button></div>
 <button className="sync" aria-pressed={smooth} onClick={()=>smoothing(!smooth)}>{smooth?'Smooth':'Stepped'}</button></div>
 {edit?<Appearance name={name} style={appearance} update={v=>save({...styles,[name]:v})}/>:<>
 <div className="shapes">{poses.map(v=>{

 return <button key={v} disabled={busy} aria-pressed={mode!=='base'&&pose===v} onClick={()=>{if(playing)active.pause();if(mode==='base')show('full');inspect(-1);setOverride(v)}}>
 <svg aria-hidden="true" viewBox="-43 -23 86 60" style={{overflow:'hidden'}}><Mouth movement={targets[v]} style={appearance}/></svg>{v}</button>})}</div>
 </>}
 <div className="meters">{(['jaw','width','round','protrusion','compression'] as const).map(key=><div key={key}>{key==="protrusion"?"forward":key==="compression"?"press":key}<div><i style={{transform:'scaleX('+movement[key]+')'}}/></div></div>)}</div>
 <div className="hint"><button className="sync" aria-pressed={!override} onClick={auto}>Auto sync</button><footer aria-live="polite">{mode==='base'?'Mouth layer hidden.':override?'Manual pose. Press play or Auto sync to follow the audio.':edit?'Edits apply to '+name+' for this session.':'Choose a shape to pause and inspect it.'}</footer></div>
 {!browser&&!chat&&online?<details open><summary>Write a line</summary>
 <textarea aria-label="English text" maxLength={300} value={azureText} onChange={e=>setAzure(e.target.value)}/>
 <div className="row"><small>{azureText.length} / 300</small><button className="primary" disabled={!azureText.trim()} onClick={()=>{auto();p.speak(azureText)}}>{busy?'Replace':'Speak'}　→</button></div>
 </details>:null}
 {!browser&&!chat&&<footer role="status">{p.error|| (busy?'Preparing speech…':online?'Custom text is sent to Azure Speech.':p.clip===sample?'English sample • Annotated timing.':'Local recording • Embedded timing.')}</footer>}
 </section></article></main>
}
createRoot(document.getElementById('root')!).render(<App/>)
