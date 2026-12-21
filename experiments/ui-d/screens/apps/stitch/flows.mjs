import assert from 'node:assert/strict'
export async function verify(host,v){
 const click=q=>host.locator(q).click(),tap=id=>click('[data-qa="'+id+'"]')
 await tap('start')
 if(v===2)await host.locator('.stt-item').first().click()
 await tap('plus')
 const x=await host.locator('.stt-counter strong').innerText()
 await tap('yarn')
 await host.locator('input').fill('3')
 await tap('apply')
 await tap('save')
 await tap('home')
 await click('[data-my-record]')
 await host.locator('.stt-item').first().click()
 assert.equal(await host.locator('.stt-counter strong').innerText(),x)
 assert.match(await host.locator('[data-qa=yarn]').innerText(),/3m/)
 await click('[aria-label="한 단 취소"]')
 await tap('back')
}
