import assert from 'node:assert/strict'

// Run against a fresh, visible app node in an offline Playwright page.
export async function verify(host,v){
  const find=selector=>host.locator(selector)
  const click=selector=>find(selector).first().click()
  const role=name=>host.getByRole('button',{name,exact:true})
  if(v!==1){
   await role("A동").click()
   await click('[data-qa=start]')
   assert.ok((await host.innerText()).includes("정상 범위"))
   await role('C동 고온 경고 확인').click()
  }else await click('[data-qa=start]')
  assert.ok(await find('[data-ga=next]').isDisabled())
  await click('[data-ga=ack]')
  await click('[data-ga=next]')
  await find('[data-ga=person]').nth(1).click()
  await find('textarea').fill('공조기 점검')
  await click('[data-ga=submit]')
  assert.match(await host.innerText(),/이한결/)
  await click('[data-qa=back]')
  await role("인계 일지").click()
  assert.match(await host.innerText(),/공조기 점검/)
  await role("인계 취소").click();await click('[data-ga=cancel]')
  assert.match(await host.innerText(),/없어요/)
  await click('[data-qa=back]')
}
