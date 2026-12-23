export const dictionary:Record<string,string>={
 södertälje:'sœdɛʈɛlːjɛ',
 jag:'jɑː',vill:'vɪlː',köpa:'ɕøːpa',en:'ɛn',blå:'bloː',bil:'biːl',by:'byː',bu:'bʉː',bo:'buː',
 ful:'fʉːl',full:'fɵlː',glas:'ɡlɑːs',glass:'ɡlasː',fil:'fiːl',sil:'siːl',syl:'syːl',
 sju:'ɧʉː',tjugo:'ɕʉːɡʊ',sjö:'ɧøː',å:'oː',ä:'ɛː',ö:'øː',
 hus:'hʉːs',sol:'suːl',båt:'boːt',äta:'ɛːta',öl:'øːl',hej:'hɛj',hur:'hʉːr',mår:'moːr',du:'dʉː',
 heter:'heːtɛr',är:'ɛːr',och:'ɔk',det:'deː',bra:'brɑː',tack:'takː',för:'føːr',
 mamma:'mamːa',pappa:'papːa',vatten:'vatːɛn',fisk:'fɪsk',lampa:'lamːpa',svenska:'svɛnːska',
 skola:'skuːla',kan:'kanː',inte:'ɪnːtɛ',dig:'dɛj',mig:'mɛj',att:'atː',vi:'viː',på:'poː',
 god:'ɡuːd',morgon:'mɔrːɔn',kaffe:'kafːɛ',mjölk:'mjœlk',katt:'katː',hund:'hɵnːd'
 }
export const rules:[RegExp,string][]=[[/sch|skj|stj|sj|sk(?=[eiyäö])/g,'ɧ'],[/tj|kj|k(?=[eiyäö])/g,'ɕ'],[/g(?=[eiyäö])|[ldh]j/g,'j'],[/ng/g,'ŋ'],[/ck/g,'kː'],[/([bcdfghjklmnprstv])\1/g,'$1ː'],[/å/g,'o'],[/ä/g,'ɛ'],[/ö/g,'ø'],[/u/g,'ʉ'],[/x/g,'ks'],[/c/g,'s'],[/w/g,'v']]
