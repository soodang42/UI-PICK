import assert from 'node:assert/strict'
export async function verify(host,v){
 const tap=name=>host.getByRole('button',{name,exact:true}).click()
 const has=async t=>assert.ok((await host.innerText()).includes(t),t)
 const next=()=>host.locator('.tal-foot button').first().click()
 await host.locator('[data-qa=start]').first().click()

 if(v===2)await host.locator('.tal-parts button').first().click()
 const field=host.locator('input').last()
 await field.fill('0')
 assert.ok(await host.locator('.tal-foot button').isDisabled())
 await field.fill(String(Number(await host.locator('input').first().inputValue())-6.5))
 await tap('안감 보강')
 await tap('견적 확인')
 await has('5cm 초과')
 await tap('피팅 일정 선택')
 assert.ok(await host.locator('.tal-pick').nth(1).isDisabled())
 await host.locator('.tal-pick').last().click();await tap('예약 확정')
 await tap('피팅 취소');await tap('예약 유지')
 await tap('피팅 후 치수 확정');await tap('수선 시작으로 진행');await tap('수선 완료로 진행')
 await has('수선 완료')
 await tap('처음으로');await tap('예약 내역');await has('17:30');await has('수선 완료')
}
