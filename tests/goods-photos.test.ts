import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import test from 'node:test'
import {artFor,pictured} from '../src/composed/artCues'
import {localComposition} from '../src/composed/local'
import {complete,devicePlan,finish,matches,type StudioPlan} from '../src/composed/guide'
import {validDesign,type Design} from '../src/composed/schema'

const art=(name:string)=>artFor(name,'',0)?.art
const parts=(d:Design)=>d.variants.map(v=>v.pages[0].blocks.flatMap(b=>b.part?[b.part.view]:[]))
test('an item gets the team picture that shows it, and only that',()=>{
 for(const [name,key] of [['캔버스 스니커즈','shoeCanvas'],['가벼운 백팩','bagPack'],['코튼 에코백','bagEco'],['달콤한 밤식빵','breadLoaf'],['마당이 있는 한옥','stayHanok'],['바닷가의 작은 별채','staySea'],['골목 국숫집','placeNoodle'],['언덕 위 작은 식당','placeKorean'],['비빔 막국수','foodNoodle'],['돼지고기 김치찌개','foodStew'],['딸기 생크림 케이크','breadCake'],['도시가 보이는 호텔 객실','stayHotel'],['바다가 보이는 객실','staySea'],['창이 큰 레스토랑','placeRestaurant'],['도심 풋살장','courtFutsal']]){
  assert.equal(art(name),key,name);assert.ok(existsSync('src/assets/goods/'+key+'.webp'),key)
 }
 for(const [name,key] of [['아침 식빵 6장','bread'],['버터헤드 샐러드 채소','lettuce'],['블루투스 헤드폰','thing0']])assert.equal(art(name),key,name)
 // An indoor tennis court is not a basketball hall.
 assert.equal(art('실내 2번 코트'),'fieldIn')
})
test('food delivery opens on three blends with prices',()=>{
 for(const text of ['배달 앱','음식 배달 앱','햄버거 배달','떡볶이 배달','도시락 주문 앱']){
  const plan=devicePlan(text),{design}=finish(text,plan,localComposition(text,'app',9,plan))
  assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)),text)
  const homes=design.variants.slice(0,3).map(v=>v.pages[0].blocks)
  assert.ok(homes.every(h=>h.some(b=>b.part||b.shop)),text)
  const rows=homes.flatMap(h=>h.filter(b=>b.part&&['hero','grid','choices','cart'].includes(b.part.view)))
  assert.ok(rows.length&&rows.every(b=>b.items.every(i=>/[\d,]+원/.test(i))&&pictured(b.items.map(i=>i.split('|')[0]),b.label)),text)
 }
 assert.equal(new Set(parts(localComposition('배달 앱')).map(p=>p[0])).size,3)
})
test('a restaurant keeps its whole name',()=>assert.equal(localComposition('레스토랑 예약').variants[0].pages[0].blocks[0].label,'레스토랑'))
test('the state of an order is not a menu',()=>{
 assert.ok(parts(localComposition('배달 상태를 확인하는 앱. 조리 중인지 출발했는지')).every(p=>!p.includes('cart')))
})
test('goods an AI names for any shop come with pictures',()=>{
 const ai=(examples:string[]):StudioPlan=>({purpose:'상품을 산다',audience:'일반 사용자',subject:'쇼핑',style:'',required:['cards','list'],excluded:[],examples,unsupported:[],details:[{name:'가격',values:['59,000원','24,000원','45,000원'],badge:false}]})
 const own=ai(['무선 이어폰','텀블러','백팩']);assert.ok(pictured(own.examples,''));assert.equal(complete(own,'쇼핑앱'),own)
 const swapped=complete(ai(['무선 이어폰','행운 상자','백팩']),'쇼핑 앱');assert.ok(pictured(swapped.examples,''));assert.equal(swapped.details[0].values.length,3)
 // A shop that says what it sells keeps its goods, pictured or not.
 const named=ai(['고래 키링','별 키링','달 키링']);assert.deepEqual(complete(named,'키링 쇼핑몰').examples,named.examples)
 const plan=complete(own,'쇼핑앱'),{design}=finish('쇼핑앱',plan,localComposition('쇼핑앱','app',9,plan))
 assert.deepEqual(parts(design).slice(0,2).map(p=>p[0]),['hero','market'])
})
