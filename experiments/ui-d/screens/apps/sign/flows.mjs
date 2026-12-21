import assert from 'node:assert/strict'
export async function verify(host,v){
 const click=q=>host.locator(q).click(),tap=id=>click('[data-qa="'+id+'"]')
 await tap('start')
 if(v!==2)await tap('quiz')
 await click('.sq-options button:last-child')
 await tap('check')
 await tap('back')
 await click('[data-my-record]')
 assert.equal(await host.locator('.sq-review').count(),1)
 await tap('retry')
 await tap('quiz')
 await click('.sq-options button:nth-child('+(v===1?1:2)+')')
 await tap('check')
 await tap('next')
 assert.match(await host.locator('.sq-badge').innerText(),/1 \/ 1/)
 await tap('home')
}
