import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {parseBrief} from '../src/brief/parse'
import {partNames} from '../src/screens/cards/partNames'

test('one sentence combines the mood, the photograph and local positioning',()=>{
  const b=parseBrief('하늘색에 차분한 느낌으로 사진은 크게 두고 하트는 왼쪽 아래로 옮겨줘')
  assert.equal(b.color,'#80ceff')
  assert.equal(b.mood,'차분한')
  assert.equal(b.scale,120)
  assert.deepEqual(b.parts,{heart:{x:'left',y:'bottom'}})
  assert.deepEqual(b.themes,['Minimal','Natural','Monochrome'])
  assert.equal(b.designs[0],'poster')
  assert.ok(b.labels.some(s=>s.includes('하트')))
})

test('background and foreground colours do not leak across layers',()=>{
  const b=parseBrief('검정 배경, 핑크 하트, 제목은 상단 중앙에 작게, 잡지처럼')
  assert.equal(b.dark,true)
  assert.equal(b.color,'#111111')
  assert.equal(b.themes[0],'Editorial')
  assert.equal(b.designs[0],'poster')
  assert.equal(b.scale,undefined)
  assert.deepEqual(b.parts,{heart:{color:'#f46b9e'},title:{x:'center',y:'top',scale:80}})
  const c=parseBrief('하트는 검은색으로, 제목은 흰색으로')
  assert.equal(c.dark,undefined)
  assert.equal(c.color,undefined)
  assert.deepEqual(c.parts,{heart:{color:'#111111'},title:{color:'#ffffff'}})
})

test('unquoted replacement text respects case, spaces and particles',()=>{
  const b=parseBrief('하트 150%로 키우고 제목은 Love Dive로 바꿔줘')
  assert.deepEqual(b.parts,{heart:{scale:150},title:{text:'Love Dive'}})
  assert.equal(b.scale,undefined)
  assert.deepEqual(parseBrief('제목을 더 작은 크기로 바꿔줘').parts,{title:{scale:80}})
  assert.deepEqual(parseBrief('타이틀은 흰색으로 바꿔줘').parts,{title:{color:'#ffffff'}})
})

test('quoted copy remains literal, including design vocabulary and punctuation',()=>{
  const b=parseBrief('제목은 “Blue Heart, 영화”로 바꾸고 상단 문구는 "DARK", 교환 상태는 ‘교환 완료’')
  assert.deepEqual(b.parts,{title:{text:'Blue Heart, 영화'},edition:{text:'DARK'},status:{text:'교환 완료'}})
  assert.equal(b.color,undefined)
  assert.equal(b.dark,undefined)
  assert.deepEqual(b.themes,[])
  assert.deepEqual(b.designs,[])
})

test('positions include corners, independent axes, relative movement and implicit continuation',()=>{
  const b=parseBrief('왼쪽 아래에 핑크 하트, 화살표는 우상단, 제목은 왼쪽 가운데. 이름은 오른쪽으로 16픽셀, 위로 8px')
  assert.deepEqual(b.parts,{
    heart:{x:'left',y:'bottom',color:'#f46b9e'},arrow:{x:'right',y:'top'},
    title:{x:'left',y:'middle'},name:{dx:16,dy:-8}
  })
  assert.deepEqual(b.themes,[])
  assert.deepEqual(parseBrief('하트는 정중앙에 150%로 키워줘').parts.heart,{x:'center',y:'middle',scale:150})
  assert.deepEqual(parseBrief('하트 18px 왼쪽, 아래로 조금').parts.heart,{dx:-18,dy:8})
})

test('every editable part has a Korean address',()=>{
  for(const [id,name] of Object.entries(partNames)){
    const b=parseBrief(name+'은 오른쪽으로 5px')
    assert.deepEqual(b.parts,{[id]:{dx:5}},name)
  }
})

test('percentages and multipliers belong to the most recent subject and respect inspector limits',()=>{
  const b=parseBrief('사진은 85%로, 하트는 1.5배로, 제목은 20% 더 크게')
  assert.equal(b.scale,85)
  assert.equal(b.parts.heart.scale,150)
  assert.equal(b.parts.title.scale,120)
  const extreme=parseBrief('하트는 10000%로, 제목 1%로, 사진은 5%로, 모서리 99px')
  assert.deepEqual(extreme.parts,{heart:{scale:300},title:{scale:30}})
  assert.equal(extreme.scale,35)
  assert.equal(extreme.radius,32)
  assert.equal(parseBrief('사진은 2배').scale,150)
})

test('all built-in themes map to real style names in both languages',()=>{
  const source=readFileSync(new URL('../src/visual.ts',import.meta.url),'utf8')
  const themes=Array.from(source.matchAll(/\{name:'([^']+)'[^\n]*?ko:'([^']+)'/g))
  assert.ok(themes.length>=24)
  for(const [,en,ko] of themes){
    assert.equal(parseBrief(ko).themes[0],en,ko)
    assert.equal(parseBrief(en).themes[0],en,en)
  }
})

test('an explicit photo format has priority over a conflicting mood',()=>{
  for(const [example,layout] of Object.entries({
    '표지형':'poster','겹쳐 쌓아줘':'stack','세 열로 모아 보기':'grid',
    '옆으로 넘기는 방식':'carousel','입장권처럼':'ticket','필름 스트립':'film'
  })){
    const b=parseBrief('차분하고 귀여운 분위기, '+example)
    assert.equal(b.designs[0],layout,example)
    assert.equal(new Set(b.designs).size,b.designs.length)
    assert.equal(new Set(b.themes).size,b.themes.length)
  }
  assert.deepEqual(parseBrief('그리드는 싫고 슬라이드 형식으로 바꿔줘').designs,['carousel'])
})

test('app-level colours, typography, spacing and corner instructions',()=>{
  const b=parseBrief('배경은 #eEF, 하트는 #AC2850, 여백이 넉넉하고 모서리는 18픽셀로. 명조체로 해 줘')
  assert.equal(b.color,'#eeeeff')
  assert.equal(b.dark,false)
  assert.equal(b.parts.heart.color,'#ac2850')
  assert.equal(b.density,'airy')
  assert.equal(b.radius,18)
  assert.equal(b.font,'Batang')
  const c=parseBrief('다크 모드에 각진 카드, 촘촘하게')
  assert.equal(c.dark,true)
  assert.equal(c.density,'compact')
  assert.equal(c.radius,0)
})

test('studio examples produce useful labels and repeatable results',()=>{
  for(const prompt of ['여백이 넉넉하고 하늘색인 차분한 앱','검은 배경에 강렬한 네온 포인트로',
    '파스텔톤에 둥글고 귀여운 느낌','차분한 하늘색에 사진은 크게, 하트는 왼쪽 아래로',
    '검정 배경에 핑크 하트, 제목은 위쪽 가운데 작게','한눈에 비교하는 그리드로, 따뜻한 베이지색']){
    const b=parseBrief(prompt)
    assert.ok(b.labels.length>=2,prompt)
    assert.deepEqual(b,parseBrief(prompt))
  }
})

test('negation, exclusions, unknown input and empty input do not invent changes',()=>{
  const b=parseBrief('검정색 말고 연보라색, 하트 위치는 바꾸지 마')
  assert.equal(b.color,'#c6b2f4')
  assert.equal(b.dark,undefined)
  assert.deepEqual(b.parts,{})
  for(const prompt of ['','아무거나 추천해줘','포토카드를 교환하고 싶어요']){
    assert.deepEqual(parseBrief(prompt),{themes:[],designs:[],parts:{},labels:[]})
  }
})
