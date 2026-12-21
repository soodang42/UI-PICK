import assert from 'node:assert/strict'
export async function verify(s,v){
 const p=s.page(),find=q=>s.locator(q),click=q=>find(q).first().click()
 const action=()=>click('[data-slot=button]')
 const change=(label,i)=>p.locator('.ui-edit select[aria-label="'+label+'"]').selectOption({index:i})

 await click('[data-qa=start]')
 await click('.sa-inner .sa-chart button:last-child')
 await click('.sa-plan-control button[aria-label="30분 미루기"]')
 assert.match(await find('.sa-title').innerText(),/외딴 포구/)
 await click('[data-qa=check]')
 assert.ok(await find('[data-qa=depart]').isDisabled())
 for(let i=0;i<3;i++)await find('.sa-task').nth(i).click()
 await click('[data-qa=depart]')
 await click('.sa-transport button:first-child')
 assert.ok(await find('[data-qa=arrive]').isDisabled())
 await click('[data-qa=back]')
 await click('.sa-dim [data-qa=back]')
 for(let i=0;i<4;i++)await click('[data-qa=advance]')
 await click('[data-qa=arrive]')
 await find('textarea').fill('갈매기를 만났어요.')
 await click('[data-qa=back]')
 await click('.sa-trip')
 assert.equal(await find('textarea').inputValue(),'갈매기를 만났어요.')
 await click('[data-qa=back]')
 await click('[data-qa=back]')
 assert.equal(await find('.sa-inner').count(),0)

}
