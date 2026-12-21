import assert from 'node:assert/strict'
export async function verify(host,v){
  const tap=name=>host.getByRole('button',{name,exact:true}).click()
  if(v===2)await tap('대전역')
  else{
    await tap('도착역 선택')
    await tap('대전')
    await tap('노선 적용')
  }
  if(v!==1)await tap('열차 조회')
  await host.locator('.rl-days button').nth(1).click()
  await host.locator('.rl-depart').first().click()
  const seat=host.locator('.rl-seating button:enabled').first()
  const id=await seat.innerText()
  await seat.click()
  await host.locator('.rl-foot .rl-primary').click()
  await tap('결제하고 발급하기')
  await host.locator('[data-do=pay]').click()
  await host.locator('[data-do=finish]').click()
  assert((await host.locator('.rl-ticket').innerText()).includes(id))
  await tap('처음으로')
  await tap('내 승차권')
  await tap('예매 취소')
  await tap('승차권 유지')
  await tap('예매 취소')
  await tap('취소 확정')
  assert.equal(await host.locator('.rl-ticket').count(),0)
  await tap('뒤로')
}
