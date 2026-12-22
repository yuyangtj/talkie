import fs from 'node:fs'
const html=fs.readFileSync('dist/index.html','utf8')
 .replace(/<script [^>]+src="([^"]+)"><\/script>/,(_,path)=>'<script type="module">'+fs.readFileSync('dist'+path,'utf8').replaceAll('</script','<\\/script')+'</script>')
 .replace(/<link [^>]+href="([^"]+)">/,(_,path)=>'<style>'+fs.readFileSync('dist'+path,'utf8')+'</style>')
if(!html.includes('data:audio/wav;base64,')||html.includes('src="/assets/'))throw Error('Bundle incomplete')
fs.writeFileSync('dist/Talkie-Svenska.html',html)
