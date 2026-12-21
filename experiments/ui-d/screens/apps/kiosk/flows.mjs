import assert from 'node:assert/strict'
export async function verify(host,v){
 const tap=name=>host.getByRole('button',{name,exact:true}).click()
 const has=async t=>assert.ok((await host.innerText()).includes(t),t)
 const next=()=>host.locator('.kcf-foot button').first().click()
 await host.locator('[data-qa=start]').first().click()

 await tap('샷 추가')
 await tap('크게 +600원')
 await tap('가득')
 await next()
 await has('샷 1개 추가')
 await next();await has('진동벨 대기')
 await tap('주문 취소');await tap('주문 유지')
 await tap('제조 시작으로 진행');await tap('진동벨 울리기')
 await has('픽업 가능');await tap('음료 받았어요');await tap('메뉴로')
 await host.locator('.kcf-main button').filter({hasText:'품절'}).last().click()
 await tap('유자 에이드 보기')
 await next();await next();await tap('주문 취소');await tap('취소 확정')
 await tap('처음으로');await tap('내 주문')
 await has('수령 완료');await has('취소됨')
}
