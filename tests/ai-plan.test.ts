import assert from 'node:assert/strict'
import test from 'node:test'
import {complete,devicePlan,finish,matches,type StudioPlan,type Tool} from '../src/composed/guide'
import {localComposition} from '../src/composed/local'

const looks='\n\n대표색 라벤더 #8971DE 중심으로 색상을 조화롭게 구성해 주세요.\n디자인의 참고 대상이나 분위기는 “고급스럽게”입니다.\n이미지 스타일은 “실사 사진”입니다.'
const ai=(required:Tool[],examples:string[],more:Partial<StudioPlan>={}):StudioPlan=>({purpose:'요청한 일을 편하게 한다',audience:'일반 사용자',subject:'앱',style:'라벤더 #8971DE',required,excluded:[],examples,details:[],unsupported:[],...more})
const blended=(text:string,plan:StudioPlan)=>{
 const {design}=finish(text,plan,localComposition(text,'app',9,plan))
 assert.ok(design.variants.every(v=>matches(v,plan)),text)
 return design.variants.slice(0,3).every(v=>v.pages[0].blocks.some(b=>b.part))
}
test('sentences about the look do not change what the app does',()=>{
 for(const text of ['맛집 추천 앱','음악 앱','택시 호출 앱','미용실 예약 앱','웹툰 앱']){
  const plain=devicePlan(text),dressed=devicePlan(text+looks)
  assert.deepEqual(dressed.required,plain.required,text)
  assert.deepEqual(dressed.examples,plain.examples,text)
  assert.match(dressed.style,/#8971DE/);assert.match(dressed.style,/고급스럽게/)
 }
})
test('a thin AI plan is completed for a known kind of app',()=>{
 for(const [text,plan] of [['맛집 추천 앱',ai(['list','search'],['라벤더 키친','달빛 정원','소담 식당'])],['음악 앱',ai(['audio'],['가','나','다'])],['뉴스 앱',ai(['list'],['가','나','다'])],['택시 호출 앱',ai(['map','field'],['집','회사','역'])],['버스 도착 앱',ai(['list'],['가','나','다'])],['채팅 앱',ai(['chat'],['민수','지우','하나'])],['영어 단어 앱',ai(['cards'],['apple','bus','cat'])]] as [string,StudioPlan][])
  for(const brief of [text,text+looks]){
   const whole=complete(plan,brief)
   assert.ok(whole.details.length,text);assert.ok(plan.required.every(k=>whole.required.includes(k)),text)
   assert.ok(!(whole.required.includes('list')&&whole.required.includes('cards'))||/단어/.test(text),text+' repeats its rows')
   assert.ok(blended(brief,whole),text)
  }
})
test('names, details and exclusions from the AI stay',()=>{
 const own=['라벤더 키친','달빛 정원','소담 식당'],kept=complete(ai(['list'],own),'강남 파스타 맛집 추천 앱')
 assert.deepEqual(kept.examples,own);assert.ok(kept.details.length)
 const details=[{name:'가격대',values:['2만원대','1만원대','3만원대'],badge:false},{name:'주차',values:['주차 가능','주차 불가','주차 가능'],badge:true}]
 assert.deepEqual(complete(ai(['cards'],own,{details}),'맛집 추천 앱. 가격대와 주차 여부를 보고 싶어').details,details)
 assert.ok(!complete(ai(['list'],own,{excluded:['map']}),'맛집 추천 앱').required.includes('map'))
 assert.ok(!complete(ai(['cards'],own),'맛집 추천 앱').required.includes('cards'))
 assert.ok(!complete(ai(['list'],own),'지도 빼고 맛집 추천 앱').required.includes('map'))
 const seats=ai(['seats','list'],['창가','일반','집중']);assert.equal(complete(seats,'스터디 카페 빈자리 앱'),seats)
 const other=ai(['list','calendar'],['초진','재진','검진']),visit=complete(other,'병원 예약 앱')
 // A booking takes nothing more than details, when the AI gave none, and drops a colour nobody named.
 assert.deepEqual({...visit,examples:0,details:0},{...other,style:'',examples:0,details:0});assert.deepEqual(visit.required,other.required)
})
