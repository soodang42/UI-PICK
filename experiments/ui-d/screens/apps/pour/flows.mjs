import assert from 'node:assert/strict'
export async function verify(host,v){
 const click=q=>host.locator(q).click(),tap=id=>click('[data-qa="'+id+'"]')
 await tap('start')
 if(v!==1){await click('[aria-label="원두 1g 늘리기"]');await tap('run')}
 await tap('pause')
 assert.match(await host.locator('.pw-dial').innerText(),/일시 정지/)
 for(let k=0;k<4;k++)await tap('next')
 await click('[aria-label="5점"]')
 await host.locator('input').fill('고소한 한 잔')
 await tap('save')
 assert.match(await host.locator('.pw-records').innerText(),/고소한 한 잔/)
 await tap('back')
 await click('[data-my-record]')
 await click('[aria-label="기록 삭제"]')
 await tap('confirm')
 assert.match(await host.locator('.pw-records').innerText(),/내린 커피 0잔/)
 await tap('back')
 await tap('start')
 if(v!==1)await tap('run')
 await tap('back')
 await tap('confirm')
 assert.equal(await host.locator('.pw-home').count(),1)
}
