import assert from 'node:assert/strict'
export async function verify(host,v){
 const click=q=>host.locator(q).click(),tap=id=>click('[data-qa="'+id+'"]')
 await tap('start')
 await click('.skx-pick button:has-text("내일")')
 assert.ok(await host.locator('[data-qa=alarm]').isDisabled())
 await click('.skx-pick button:has-text("모레")')
 await tap('best')
 await tap('alarm')
 await click('.skx-pick button:last-child')
 await tap('save')
 await tap('home')
 await click('[data-my-record]')
 await tap('preview')
 assert.match(await host.locator('.skx-alert').innerText(),/30분 후/)
 await tap('cancel')
 assert.equal(await host.locator('article').count(),0)
 await tap('home')
}
