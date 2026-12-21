import assert from 'node:assert/strict'
export async function verify(host,v){
 const el=s=>host.locator('.ry-root '+s)
 const tap=name=>host.getByRole('button',{name,exact:true}).click()
 const back=()=>el('[data-qa=back]').click()
 await el('[data-qa=start]').click()
 await tap('함께 달리기');await tap('취소');await tap('함께 달리기');await tap('참여 확정')
 await tap('대화방 열기');await el('input').fill('저도 함께할게요');await tap('전송')
 assert.equal(await el('.ry-sent').last().innerText(),'저도 함께할게요')
 await back();await tap('크루 탈퇴');await tap('유지하기');await tap('크루 탈퇴');await tap('탈퇴 확정')
 assert.match(await el('.ry-page').innerText(),/탈퇴 완료/)
 await back();await tap('모집하기')
 await el('input').nth(0).fill('봄바람');await el('input').nth(1).fill('서울광장')
 await tap('모집 시작');await back();await tap('내 일정')
 await el('.ry-row').filter({hasText:'봄바람'}).click()
 await tap('모집 취소');await tap('모집 취소 확정');await back()
}
