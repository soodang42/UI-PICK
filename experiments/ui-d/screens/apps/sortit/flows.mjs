import assert from 'node:assert/strict'
export async function verify(host,v){
 const root=host.locator('.srt-root')
 const tap=name=>root.getByRole('button',{name,exact:true}).click()
 const el=s=>root.locator(s)
 await el('[data-qa=start]').click()
 await tap('가상 인식 시작');await tap('재질 수정');await tap('금속');await tap('선택 적용')
 await tap('배출 일정 확인');await el('.srt-guide .srt-line').first().click();await tap('별빛동');await tap('선택 적용')
 await el('.srt-guide .srt-line').last().click();await el('input[type=time]').fill('20:30');await tap('시각 적용')
 await tap('보관함에 저장');await tap('홈으로');await el('[data-my-record]').click()
 assert.match(await root.innerText(),/별빛동 · 토요일 20:30/)
 await el('.srt-saved .srt-line').first().click();assert.match(await root.innerText(),/금속/)
 await el('[data-qa=back]').click()
}
