import assert from 'node:assert/strict'
export async function verify(host,v){
  const tap=name=>host.getByRole('button',{name,exact:true}).click()
  const back=()=>tap('뒤로')
  if(v===0){await tap('제주 감귤 구매 완료');await tap('제주 감귤 구매 취소')}
  if(v===1){await tap('제주 감귤 하나 담기');await tap('바구니 보기')}
  await tap(v===2?'분담 바꾸기':'가족 분담')
  await tap('제주 감귤 담당 민호');await tap('완료')
  await tap('예산 조절')
  await host.locator('.bt-form input').fill('20000')
  await tap('예산 저장')
  await tap('물건 추가')
  await host.getByLabel('물건 검색').fill('당근')
  await tap('흙당근 선택')
  await tap('수량 늘리기')
  await tap('유진')
  await tap('바구니에 담기')
  assert.equal(await host.locator('.bt-line').count(),6)
  await tap('흙당근 구매 완료')
  await tap('흙당근 구매 취소')
  await tap('흙당근 수정')
  assert.equal(await host.locator('.bt-party button[aria-pressed=true]').innerText(),'유진')
  await tap('바구니에서 빼기');await tap('빼기')
  assert.equal(await host.locator('.bt-line').count(),5)
  if(v===1)await back()
  await tap('가족 공유 체험');await tap('민호');await tap('민호 역할로 체험하기')
}
