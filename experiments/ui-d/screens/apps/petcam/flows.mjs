import assert from 'node:assert/strict'
export async function verify(host,v){
 const root=host.locator('.pct-root')
 const tap=name=>root.getByRole('button',{name,exact:true}).click()
 const el=s=>root.locator(s)
 await el('[data-qa=start]').click()
 await tap('이 순간 저장')
 await tap('연결 끊김 체험');await tap('다시 연결');await tap('홈으로')
 await tap('활동 알림');await tap('휴식');await tap('알림 저장')
 await tap('활동 알림')
 assert.equal(await root.getByRole('button',{name:'휴식',exact:true}).getAttribute('aria-pressed'),'true')
 await tap('취소');await tap('타임라인');await tap('움직임')
 await el('[data-event="2"]').click();await tap('이 순간 저장');await tap('홈으로')
 await el('[data-my-record]').click();assert.match(await root.innerText(),/카메라 가까이/)
 await el('[data-event="2"]').click();await tap('저장 해제')
 await el('[data-qa=back]').click()
}
