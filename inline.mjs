import fs from 'node:fs'
// The bundles contain CMUdict data, whose license requires this notice.
const notice='<!--\n'+fs.readFileSync('packages/lip-sync/LICENSE-cmudict','utf8').replaceAll('--','- -')+'-->\n'
const withNotice=html=>html.replace(/^\s*<!doctype html>/i,doctype=>doctype+'\n'+notice)
const html=fs.readFileSync('dist/index.html','utf8')
 .replace(/<script [^>]+src="([^"]+)"><\/script>/,(_,path)=>'<script type="module">'+fs.readFileSync('dist'+path,'utf8').replaceAll('</script','<\\/script')+'</script>')
 .replace(/<link [^>]+href="([^"]+)">/,(_,path)=>'<style>'+fs.readFileSync('dist'+path,'utf8')+'</style>')
if(!html.includes('data:audio/wav;base64,')||html.includes('src="/assets/'))throw Error('Bundle incomplete')
fs.writeFileSync('dist/Talkie-Svenska.html',withNotice(html))
const mini=fs.readFileSync('dist/mini/index.html','utf8')
 .replace(/<script [^>]+src="\.\/assets\/([\w.-]+)"><\/script>/,(_,file)=>'<script type="module">'+fs.readFileSync('dist/mini/assets/'+file,'utf8')+'</script>')
if(!mini.includes('<script type="module">'))throw Error('Missing mini scene')
fs.writeFileSync('dist/Signal.html',withNotice(mini))
const lab=fs.readFileSync('dist/lab/index.html','utf8')
 .replace(/<script [^>]+src="\.\/assets\/([\w.-]+)"><\/script>/,(_,file)=>'<script type="module">'+fs.readFileSync('dist/lab/assets/'+file,'utf8')+'</script>')
if(!lab.includes('<script type="module">'))throw Error('Missing lab scene')
fs.writeFileSync('dist/Timing.html',withNotice(lab))
