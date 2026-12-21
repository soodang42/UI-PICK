import assert from 'node:assert/strict'
export async function verify(host,v){
  const find=selector=>host.locator(selector)
  const click=selector=>find(selector).first().click()
  const role=name=>host.getByRole('button',{name,exact:true})
  if(v===0){await role('다음 재료').click();await role('이전 재료').click()}
  if(v===1){
    await find('[data-dy=side]').last().click()
    await role('쑥 2회 · 20분').click()
    assert.match(await find('.dy-wheeltext').innerText(),/쑥/)
  }
  await click('[data-dy=record]')
  await role('쪽').click()
  await role('담근 횟수 늘리기').click()
  await role('한 번에 담근 시간 늘리기').click()
  await click('[data-dy=save]')
  assert.match(await host.innerText(),/견본 19/)
  await click('[data-dy=compare]')
  await find('[aria-label="두 색 경계"]').press('ArrowRight')
  assert.equal(await find('[aria-label="두 색 경계"]').inputValue(),'51')
  await find('[data-dy=side]').last().click()
  await find('select').selectOption('1')
  assert.equal(await find('.dy-archive button').count(),3)
  await click('.dy-archive button')
  assert.match(await find('.dy-duo').innerText(),/양파 껍질/)
  await click('[data-qa=back]')
  await click('[data-dy=archive]')
  await find('select').selectOption('4')
  assert.equal(await find('.dy-archive button').count(),4)
  await click('[data-qa=back]')
}
