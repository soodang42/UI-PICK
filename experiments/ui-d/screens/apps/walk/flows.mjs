import assert from 'node:assert/strict'

// Run against a fresh, visible app node in an offline Playwright page.
export async function verify(host,v){
  const find=selector=>host.locator(selector)
  const click=selector=>find(selector).first().click()
  const role=name=>host.getByRole('button',{name,exact:true})
  if(v===0)await role('잔디밭 달리기').click()
  if(v===1)await role('인계 기록').click().then(()=>click('[data-qa=back]'))
  if(v===2)await role('아빠').click()
  await click('[data-qa=start]')
  await role('정민').click()
  await find('[data-wo=range]').nth(v).click()
  await role('물 마셨어요').click()
  await click('[data-wo=send]')
  assert.match(await host.innerText(),/나 → 정민/)
  assert.match(await host.innerText(),/물 마셨어요/)
  assert.equal(await find('.wo-mini .wo-map image').count(),v===2?1:0)
  await click('[data-qa=back]')
  await role('인계 기록').click()
  assert.equal(await find('.wo-record').count(),2)
  await click('.wo-record')
  await role('인계 취소').click()
  await click('[data-wo=revoke]')
  await role('인계 기록').click()
  assert.equal(await find('.wo-record').count(),1)
  await click('[data-qa=back]')
}
