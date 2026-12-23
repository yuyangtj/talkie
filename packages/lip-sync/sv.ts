export const dictionary:Record<string,string>={
 södertälje:'sœdɛʈɛlːjɛ',
 jag:'jɑː',vill:'vɪlː',köpa:'ɕøːpa',en:'ɛn',blå:'bloː',bil:'biːl',by:'byː',bu:'bʉː',bo:'buː',
 ful:'fʉːl',full:'fɵlː',glas:'ɡlɑːs',glass:'ɡlasː',fil:'fiːl',sil:'siːl',syl:'syːl',
 sju:'ɧʉː',tjugo:'ɕʉːɡʊ',sjö:'ɧøː',å:'oː',ä:'ɛː',ö:'øː',
 hus:'hʉːs',sol:'suːl',båt:'boːt',äta:'ɛːta',öl:'øːl',hej:'hɛj',hur:'hʉːr',mår:'moːr',du:'dʉː',
 heter:'heːtɛr',är:'ɛːr',och:'ɔk',det:'deː',bra:'brɑː',tack:'takː',för:'føːr',
 mamma:'mamːa',pappa:'papːa',vatten:'vatːɛn',fisk:'fɪsk',lampa:'lamːpa',svenska:'svɛnːska',
 skola:'skuːla',kan:'kanː',inte:'ɪnːtɛ',dig:'dɛj',mig:'mɛj',att:'atː',vi:'viː',på:'poː',
 god:'ɡuːd',morgon:'mɔrːɔn',kaffe:'kafːɛ',mjölk:'mjœlk',katt:'katː',hund:'hɵnːd',
 // Common words that the spelling rules below get wrong.
 de:'dɔmː',dem:'dɔmː',som:'sɔmː',om:'ɔmː',men:'mɛnː',han:'hanː',hon:'hʊnː',den:'dɛnː',min:'mɪnː',din:'dɪnː',sin:'sɪnː',
 mitt:'mɪtː',ett:'ɛtː',i:'iː',ha:'hɑː',har:'hɑːr',var:'vɑːr',vad:'vɑː',vem:'vɛmː',sig:'sɛj',jo:'juː',nej:'nɛj',
 till:'tɪlː',från:'froːn',upp:'ɵpː',ut:'ʉːt',nu:'nʉː',när:'nɛːr',där:'dɛːr',här:'hɛːr',man:'manː',igen:'ɪjɛnː',
 idag:'ɪdɑː',imorgon:'ɪmɔrːɔn',igår:'ɪɡoːr',ikväll:'ɪkvɛlː',också:'ɔksoː',något:'noːɡɔt',någon:'noːɡɔn',några:'noːɡra',
 mycket:'mʏkːɛ',många:'mɔŋːa',säger:'sɛjɛr',säga:'sɛja',sade:'sɑː',sa:'sɑː',göra:'jøːra',gör:'jøːr',gjorde:'juːɖɛ',
 ge:'jeː',ger:'jeːr',get:'jeːt',kom:'kɔmː',komma:'kɔmːa',kommer:'kɔmːɛr',ska:'skɑː',skulle:'skɵlːɛ',kunde:'kɵnːdɛ',
 måste:'mɔsːtɛ',människa:'mɛnːɪɧa',människor:'mɛnːɪɧʊr',flicka:'flɪkːa',pojke:'pɔjkːɛ',barn:'bɑːɳ',bord:'buːɖ',ord:'uːɖ',
 jobb:'jɔbː',jobba:'jɔbːa',dag:'dɑːɡ',gott:'ɡɔtː',bäst:'bɛsːt',ingen:'ɪŋːɛn',inget:'ɪŋːɛt',ingenting:'ɪŋːɛntɪŋ',
 kör:'ɕøːr',kille:'kɪlːɛ',kö:'køː',kök:'ɕøːk',restaurang:'rɛstɔraŋː',station:'staɧuːn',choklad:'ɧʊklɑːd',
 två:'tvoː',tre:'treː',fyra:'fyːra',fem:'fɛmː',sex:'sɛksː',åtta:'ɔtːa',nio:'niːʊ',tio:'tiːʊ',hundra:'hɵnːdra',
 välkommen:'vɛːlkɔmːɛn',tänkte:'tɛŋktɛ',tänka:'tɛŋka',tänker:'tɛŋkɛr',alla:'alːa',allt:'alːt',varför:'varfœr',eller:'ɛlːɛr'
 }
// Unstressed in running speech, so estimated shorter than content words.
export const weak=new Set('en ett i på av att och är det de den som om men för med till jag du vi han hon kan ska vill har min din'.split(' '))
const vowels='aeiouyåäö'
// The first syllable carries stress. Its vowel is long before at most one consonant.
export const rules:[RegExp,string][]=[
 [/([bcdfghjklmnprstv])\1/g,'$1ː'],[/ck/g,'kː'],[/x/g,'ks'],[/z/g,'s'],[/w/g,'v'],[/qu/g,'kv'],[/ph/g,'f'],
 [/[st]ion/g,'ɧuːn'],[/sch|skj|stj|sj|^sk(?=[eiyäö])/g,'ɧ'],[/^(?:tj|kj|k(?=[eiyäö]))/,'ɕ'],
 [/^(?:[gdhl]j|g(?=[eiyäö]))/,'j'],[/([lr])g$/,'$1j'],[/ng/g,'ŋː'],[/nk/g,'ŋk'],
 [/rs/g,'ʂ'],[/rt/g,'ʈ'],[/rd/g,'ɖ'],[/rn/g,'ɳ'],
 [new RegExp(`^([^${vowels}ː]*)([${vowels}])(?=[^${vowels}ː]?(?:[${vowels}]|$))`),'$1$2ː'],
 [/aː/g,'ɑː'],[/uː(?!n)/g,'ʉː'],[/oː/g,'uː'],[/åː/g,'oː'],[/äː/g,'ɛː'],[/öː/g,'øː'],
 [/u(?!ː)/g,'ɵ'],[/o(?!ː)/g,'ɔ'],[/å/g,'ɔ'],[/ä/g,'ɛ'],[/ö/g,'œ'],[/e(?!ː)/g,'ɛ'],[/i(?!ː)/g,'ɪ'],[/y(?!ː)/g,'ʏ'],
 [/c(?=[eiyɛɪʏ])/g,'s'],[/c/g,'k'],[/g/g,'ɡ']
]
