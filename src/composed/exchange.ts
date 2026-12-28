import type {Block,Design,Page,Variant} from './schema'
import {briefName} from '../intake/model'

export function exchangeDesign(input:string,count:number):Design|undefined{
 const t=input.replace(/\s/g,'')
 if(!/포토카드|포카|굿즈|photocard/i.test(t)||!/(교환|맞교환|물물교환|swap|trade)/i.test(t))return
 if(/교환(?:은|을|이|기능은|기능을)?(?:없이|아닌|빼|말고|제외|안해|하지않|불가)|교환및환불|교환\/환불/.test(t))return
 if(!/(?:포토카드|포카|굿즈|photocard).{0,32}(?:교환|swap|trade)|교환상대|순환교환/i.test(t))return
 const title=input.slice(0,240).match(/(?:^|\n)\s*([가-힣]{2,10})[ \t]*[A-Z]{3,20}\s*(?:\n|$)/m)?.[1]
 const name=(briefName(input)||title||'교환마켓').slice(0,24)
 const card=/포토카드|포카|photocard/i.test(t)
 const triple=/3인|세사람|삼자|3자|순환교환/.test(t)
 const b=(kind:Block['kind'],label:string,...items:string[]):Block=>({kind,label,items,span:'full'})
 const page=(name:string,...blocks:Block[]):Page=>({name,blocks})
 const go=(label:string,target:string)=>b('button',label,target)
 const items=card?['봄날 A ver.|희망 · 여름 B','여름 B ver.|희망 · 봄날 A','투어 한정판|희망 · 첫 앨범','첫 앨범|희망 · 투어 한정판']:['별빛 키링|희망 · 배지','달빛 배지|희망 · 키링','한정 엽서|희망 · 스티커','스티커 세트|희망 · 엽서']
 const mode=/현장/.test(t)&&/온라인/.test(t)?'현장 · 온라인':'교환'
 const event=/행사|콘서트|팝업/.test(t)
 const variants=Array.from({length:count},(_,i):Variant=>{
  const slot=i%3
  const shelf=b('cards',card?'교환할 포토카드':'교환할 굿즈',...items)
  const register=go('내 굿즈 등록하기','등록'),matches=go('교환 후보 보기','매칭')
  const intro=b('text',name)
  const home=[
   [intro,shelf,register,matches],
   [intro,b('hero','어떤 굿즈를 찾나요?',mode+' 교환 상대 찾기'),register,b('search','희망 굿즈 검색',...items),matches],
   [intro,...(event?[b('list','참여할 행사','봄날 콘서트|현장 교환','앨범 팝업|온라인 교환'),go('현장 교환 등록','등록')]:[b('text','내 조건에 맞는 교환')]),matches,b('list',triple?'1:1 · 3인 순환 교환':'1:1 교환',...items.slice(0,3)),...(event?[]:[register])]
  ][slot]
  const pages=[page('홈',...home),
   page('탐색',b('search','희망 굿즈 검색',...items),shelf,register),
   page('등록',b('choice','교환 방식',...(/현장/.test(t)?['현장','온라인']:['온라인','직거래'])),b('field','보유 굿즈'),b('field','희망 굿즈'),b('field','상태와 구성품'),go('교환 후보 확인','매칭')),
   page('매칭',b('list','1:1 교환 후보',...items.slice(0,2)),...(triple?[b('list','3인 순환 교환','나 → 유나|A 카드','유나 → 지호|B 카드','지호 → 나|C 카드')]:[]),go('교환 승인 후 채팅','채팅')),
   page('채팅',b('chat','교환 약속','어디에서 만날까요?','행사장 입구에서 만나요.'),go('교환 내역 보기','내 교환')),
   page('내 교환',b('checklist','교환 확인','상대방 승인','굿즈 수령','교환 완료'),b('field','교환 후기'),go('다른 굿즈 찾기','홈'))]
  return {title:['카드부터 둘러보기','희망 굿즈 검색',(event?'행사에서 교환하기':'교환 후보 먼저 보기')][slot],reason:['사진과 희망 조건을 함께 비교해요.','원하는 굿즈를 검색하고 내 물건을 등록해요.',(event?'행사에서 등록하고 교환 상대를 찾아요.':'교환 가능한 조합을 먼저 살펴봐요.')][slot],pages,nav:'tabs',font:'sans',round:16,bg:['#F6F3FF','#FFF5F5','#EFFAF7'][slot],ink:'#241F36',accent:['#6744CE','#B33660','#007465'][slot]}
 })
 return {name,variants}
}
