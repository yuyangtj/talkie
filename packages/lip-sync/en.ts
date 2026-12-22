export const dictionary:Record<string,string>={
 bob:'bɑb',made:'meɪd',five:'faɪv',blue:'bluː',paper:'peɪpɚ',boats:'boʊts',ship:'ʃɪp',sheep:'ʃiːp',
 full:'fʊl',fool:'fuːl',bit:'bɪt',beat:'biːt',think:'θɪŋk',sink:'sɪŋk',
 hello:'həloʊ',how:'haʊ',are:'ɑɹ',you:'juː',please:'pliːz',move:'muːv',my:'maɪ',purple:'pɝpəl',
 bike:'baɪk',we:'wiː',see:'siː',three:'θɹiː',green:'ɡɹiːn',trees:'tɹiːz'
 }
export const rules:[RegExp,string][]=[[/([^aeiou])e$/,'$1'],[/th/g,'θ'],[/sh/g,'ʃ'],[/ch/g,'tʃ'],[/ph/g,'f'],[/ng/g,'ŋ'],[/ee|ea/g,'iː'],[/oo/g,'uː'],[/ou|ow/g,'aʊ'],[/oa/g,'oʊ'],[/ai|ay/g,'eɪ'],[/c(?=[eiy])/g,'s'],[/c/g,'k'],[/j/g,'dʒ'],[/y/g,'j'],[/r/g,'ɹ']]
