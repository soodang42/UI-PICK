import assert from 'node:assert/strict'

// Run against a fresh, visible app node in an offline Playwright page.
export async function verify(host,v){
  const find=selector=>host.locator(selector)
  const click=selector=>find(selector).first().click()
  const role=name=>host.getByRole('button',{name,exact:true})
  await click('[data-qa=start]')
  await find('input').fill('해 지기 전 도서관에서 나오기')
  await click('[data-mi=save]')
  await click('[data-mi=toggle]')
  await click('.mi-logbtn')
  assert.match(await find('.mi-overlay').innerText(),/도서관/)
  assert.equal(await find('.mi-stat strong').innerText(),['850 m','17 구간','17 광년'][v])
  await click('.mi-overlay .mi-row')
  assert.doesNotMatch(await find('.mi-overlay').innerText(),/도서관/)
  assert.equal(await find('.mi-stat strong').innerText(),['800 m','16 구간','16 광년'][v])
  await click('[data-qa=back]')
  if(v===1){
    await role('다음 미션').click()
    assert.match(await find('.mi-ticktop').innerText(),/책 20쪽/)
    await role('이전 미션').click()
  }
  if(v===2){
    await role('책 20쪽 읽기').click()
    await role('책 20쪽 읽기').click()
    assert.equal(await find('.mi-finish').getAttribute('aria-pressed'),'true')
    await role('책 20쪽 읽기').click()
    assert.equal(await find('.mi-finish').getAttribute('aria-pressed'),'false')
    await role('전체 미션').click()
    await find('[data-mi=choose]').last().click()
    assert.match(await find('.mi-deck').innerText(),/스트레칭/)
  }
}
