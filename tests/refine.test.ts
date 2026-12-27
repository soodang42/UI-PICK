import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,isPlan,matches} from '../src/composed/guide'
import {completeOptions,deviceOptions,isRefinement,readFeatures,toggleDetail,toggleFeature} from '../src/composed/questions'
import {lookFor,moods,palettes,readLook,writeLook} from '../src/composed/looks'

const briefs=['스터디 카페 빈자리와 요금을 보고 싶어.','운동 기록 앱','중고 전공책 거래','반려동물 미용 예약','독서 앱 만들고 싶어',
 '동아리 회비 관리','레시피','여행 계획 앱','가계부','병원 예약','스터디 카페 빈자리를 보여줘. 타이머는 빼줘.','심심할 때 쓰는 앱']
const contrast=(a:string,b:string)=>{
 const l=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)
 const [x,y]=[l(a),l(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)
}
test('every offered answer makes nine drafts that follow it',()=>{
 for(const text of briefs){
  const base=devicePlan(text),options=deviceOptions(text,base)
  assert.ok(options.features.length>=4&&options.audiences.length>=2,text)
  assert.ok(options.audiences.length===4&&options.audiences.some(a=>/중장년|어르신/.test(a)),text)
  assert.ok(options.features.every(f=>!base.excluded.includes(f.tool)),text)
  assert.ok(isRefinement({plan:base,options:{...options,audiences:options.audiences.slice(0,4),details:options.details.slice(0,6)}}),text)
  let p={...base,audience:options.audiences[0],style:writeLook({colors:['따뜻한 색','차가운 색'],moods:['귀여운 느낌'],rest:''})}
  for(const f of options.features)if(!p.required.includes(f.tool)&&p.required.length<5)p=toggleFeature(p,f.tool)
  for(const d of options.details)if(!p.details.includes(d)&&p.details.length<2)p=toggleDetail(p,d)
  for(const first of p.required.slice(0,3)){
   const q={...p,required:[first,...p.required.filter(k=>k!==first)]}
   assert.ok(isPlan(q),text)
   const {design}=finish(text,q,localComposition(text,'app',9,q))
   assert.ok(design.variants.every(v=>matches(v,q)),text)
   design.variants.forEach((v,i)=>assert.ok(palettes[i%2].accents.includes(v.accent as never),text+i))
  }
 }
})
test('colours and moods are shared out and stay readable',()=>{
 const text=briefs[0]
 for(const palette of palettes)for(const mood of ['',...moods]){
  const p={...devicePlan(text),style:writeLook({colors:[palette.name],moods:mood?[mood]:[],rest:''})}
  const {variants}=localComposition(text,'app',9,p)
  // The first three wear the colour the way their liked home does.
  assert.equal(new Set(variants.slice(3).map(v=>v.accent)).size,3)
  for(const [i,v] of variants.entries()){
   assert.ok(contrast(v.ink,v.bg)>=7,palette.name+mood)
   assert.ok(contrast(v.accent,v.bg)>=4.3,palette.name+mood+v.accent+v.bg+contrast(v.accent,v.bg))
   if(i>2||palette.name==='어두운 배경')assert.equal(contrast(v.bg,'#ffffff')>8,palette.name==='어두운 배경')
  }
 }
 const three={...devicePlan(text),style:'차가운 색/자연의 색/#d45b89, 깔끔한 느낌/고급스러운 느낌'}
 const {variants}=localComposition(text,'app',9,three)
 assert.ok([5,8].every(i=>variants[i].accent==='#d45b89'))
 assert.deepEqual([0,3].map(i=>variants[i].font),['sans','serif'])
})
test('style line keeps picks and typeface, replaces a written colour',()=>{
 const look=readLook('따뜻한 색/#123456, 귀여운 느낌, 고딕')
 assert.deepEqual(look,{colors:['따뜻한 색','#123456'],moods:['귀여운 느낌'],rest:'고딕'})
 assert.equal(writeLook(look),'따뜻한 색/#123456, 귀여운 느낌, 고딕')
 assert.equal(writeLook({colors:['차가운 색'],moods:[],rest:'파란색 고딕'}),'차가운 색, 고딕')
 assert.equal(writeLook({colors:[],moods:[],rest:'파란색 고딕'}),'파란색 고딕')
 assert.equal(lookFor('파란색 고딕',4).text,'파란색 고딕')
 assert.ok(writeLook({colors:palettes.slice(0,3).map(p=>p.name),moods:moods.slice(3),rest:''}).length<=60)
})
test('answers never leave an impossible plan',()=>{
 const base=devicePlan(briefs[0])
 const none=toggleFeature(base,'list')
 assert.deepEqual([none.required,none.details],[['seats'],[]])
 const back=toggleDetail(none,deviceOptions(briefs[0],base).details[1])
 assert.ok(isPlan(back)&&back.required.includes('list'))
 assert.deepEqual(readFeatures('친구 초대하기',base),['invite'])
 assert.deepEqual(readFeatures('홍채 인식',base),[])
 assert.ok(!readFeatures('타이머',devicePlan(briefs[10])).includes('timer'))
 assert.ok(completeOptions({audiences:[],features:[],details:[]},base).features.length===2)
})
test('answers fit the topic',()=>{
 const names=(text:string)=>deviceOptions(text,devicePlan(text)).details.map(d=>d.name)
 assert.ok(!names('강아지 산책 기록').includes('난이도'))
 assert.ok(!names('레시피 앱').includes('거리'))
 assert.ok(names('동네 맛집 찾기').includes('거리'))
})
