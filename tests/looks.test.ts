import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches} from '../src/composed/guide'
import {askedOf} from '../src/composed/brief'
import {contrast as onColor} from '../src/composed/colors'
import {colorsIn,readColor,swatches} from '../src/composed/colorWords'
import {applyLook,lookFor,lookText,moods,palettes,readLook,writeLook} from '../src/composed/looks'

const briefs=['스터디 카페 빈자리와 요금을 보고 싶어.','운동 기록 앱','중고 전공책 거래','펜션 찾기 앱','가계부 앱','동네 모임 채팅 앱','점심 메뉴 투표 앱','독서 기록 앱']
const contrast=(a:string,b:string)=>{
 const l=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)
 const [x,y]=[l(a),l(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)
}
const hue=(c:string)=>{const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),hi=Math.max(r,g,b),d=hi-Math.min(r,g,b)||1;return 60*(hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4)}
const near=(a:string,b:string)=>{const d=Math.abs(hue(a)-hue(b));return Math.min(d,360-d)<14}
const pick=(point:string|undefined,...colors:string[])=>writeLook({point,colors,moods:[],rest:''})

test('a family dresses every home and the point colour only what stands out',()=>{
 for(const text of briefs)for(const [name,point] of swatches)for(const palette of palettes){
  const look=pick(point,palette.name),label=[text,name,palette.name].join(' ')
  const bare=localComposition(text,'app',3,undefined,pick(undefined,palette.name)).variants
  localComposition(text,'app',3,undefined,look).variants.forEach((v,i)=>{
   assert.equal(v.bg,bare[i].bg,label+' paper')
   if(!['네이비','차콜'].includes(name))assert.ok(near(v.accent,point),label+' '+v.accent)
   assert.ok(contrast(v.accent,v.bg)>=3.1,label+' accent '+contrast(v.accent,v.bg))
   assert.ok(contrast(v.ink,v.bg)>=6.9,label+' ink')
   assert.ok(contrast(v.tones!.muted,v.bg)>=4.4,label+' muted')
   assert.ok(contrast(onColor(v.accent),v.accent)>=4.4,label+' button')
   assert.equal(contrast(v.bg,'#ffffff')>8,palette.name==='어두운 배경',label)
  })
 }
})
test('several families are shared out over the drafts',()=>{
 for(const text of briefs){
  const [a,b,c]=localComposition(text,'app',3,undefined,pick(undefined,'따뜻한 색','차가운 색','자연의 색')).variants
  for(const [v,p] of [[a,palettes[0]],[b,palettes[1]],[c,palettes[2]]] as const)assert.ok(p.accents.some(x=>near(x,v.accent)),text+v.accent)
 }
})
test('picks replace the colours of a request, for a plan and without one',()=>{
 const text='파란색 운동 기록 앱',red=pick('#D3394A')
 assert.equal(applyLook('파란색 고딕',red),'포인트 #D3394A, 고딕')
 assert.equal(applyLook('파란색 고딕',''),'고딕')
 assert.equal(applyLook('파란색 고딕',undefined),'파란색 고딕')
 assert.equal(applyLook('파란색 다크 고딕',pick(undefined,'따뜻한 색')),'따뜻한 색, 고딕')
 const plan=devicePlan(text),dressed={...plan,style:applyLook(plan.style,red)}
 for(const v of [...localComposition(text,'app',3,undefined,red).variants,...localComposition(text,'app',3,dressed).variants])assert.ok(near(v.accent,'#D3394A'),v.accent)
 const plain=localComposition('운동 기록 앱').variants.map(v=>v.accent)
 assert.deepEqual(localComposition(text,'app',3,undefined,'').variants.map(v=>v.accent),plain)
 assert.deepEqual(localComposition(text).variants,localComposition(text,'app',3,undefined,undefined).variants)
})
test('colours never change what the app does',()=>{
 for(const text of briefs)for(const palette of palettes){
  const base=devicePlan(text),plan={...base,style:applyLook(base.style,pick('#E36352',palette.name))}
  const {design}=finish(text,plan,localComposition(text,'app',3,plan))
  assert.ok(design.variants.every(v=>matches(v,plan)),text+palette.name)
 }
})
test('colours in a request are found, names of things are not',()=>{
 const point=(t:string)=>colorsIn(t).point,of=(name:string)=>swatches.find(s=>s[0]===name)![1]
 for(const [text,name] of [['파란색 운동 기록 앱','블루'],['파란 느낌의 독서 앱','블루'],['대표색은 네이비. 포근한 앱','네이비'],['민트로 깔끔한 앱','민트'],['핑크 앱','로즈'],['보라색 앱','라벤더'],['배경은 노란색, 버튼은 남색으로','네이비']])assert.equal(point(text),of(name),text)
 assert.equal(point('색은 #a58ed2. 애플 음악 앱 참고.'),'#A58ED2')
 assert.equal(point('분홍색 말고 파란색으로'),of('블루'))
 for(const text of ['파란 하늘 사진을 모으는 앱','블루베리 농장 예약 앱','빨간펜 학습지 앱','블랙박스 영상 앱','유리 조각의 색과 모양을 기록하는 앱','한번 만들어 보라','녹음 앱','금융 앱','오렌지 주스 가게','골드바 거래 앱','와인 추천 앱','따뜻한 느낌의 독서 앱','어두운 길 안전 귀가 앱'])assert.deepEqual(colorsIn(text),{point:undefined,colors:[]},text)
 assert.deepEqual(colorsIn('검은 배경에 노란색 포인트'),{point:of('옐로'),colors:['어두운 배경']})
 for(const [text,name] of [['파스텔톤 다이어리','파스텔 색'],['다크모드 가계부','어두운 배경'],['따뜻한 색으로 만든 앱','따뜻한 색']])assert.deepEqual(colorsIn(text).colors,[name],text)
 assert.deepEqual(['진한 청록','#abc','무지개',''].map(readColor),[of('민트'),'#AABBCC',undefined,undefined])
})
test('the style line keeps its picks, and its words stay out of the features',()=>{
 const look=readLook('따뜻한 색/#123456, 귀여운 느낌, 포인트 #3565e5, 고딕')
 assert.deepEqual(look,{colors:['따뜻한 색','#123456'],moods:['귀여운 느낌'],point:'#3565e5',rest:'고딕'})
 assert.equal(writeLook(look),'따뜻한 색/#123456, 귀여운 느낌, 포인트 #3565e5, 고딕')
 assert.equal(writeLook({colors:[],moods:[],rest:'파란색 고딕'}),'파란색 고딕')
 assert.equal(lookFor('파란색 고딕',4).text,'파란색 고딕')
 assert.ok(pick('#3565E5',...palettes.map(p=>p.name).sort((a,b)=>b.length-a.length).slice(0,3)).length<=60)
 assert.ok(moods.length)
 assert.equal(askedOf('카페 앱\n\n'+lookText(pick('#3565E5','따뜻한 색','자연의 색'))),askedOf('카페 앱'))
 assert.equal(lookText(undefined),'')
})
