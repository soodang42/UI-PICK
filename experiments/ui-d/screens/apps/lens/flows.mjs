import assert from 'node:assert/strict'
export async function verify(host,v){
 const click=q=>host.locator(q).click(),tap=id=>click('[data-qa="'+id+'"]')
 await tap('start')
 await click('.brd-colors button:last-child')
 await click('.brd-chirp')
 await tap('write')
 await click('[aria-label="늘리기"]')
 await host.locator('input').last().fill('돌다리 근처')
 await tap('save')
 await tap('home')
 await click('[data-my-record]')
 assert.match(await host.locator('.brd-entry').innerText(),/돌다리 근처/)
 await click('.brd-entry')
 await tap('remove')
 await tap('delete')
 assert.equal(await host.locator('.brd-entry').count(),0)
 await tap('home')
}
