import test from 'node:test'
import assert from 'node:assert/strict'
import {overlap} from '../src/composed/distinct'
import type {Variant} from '../src/composed/schema'

const draft=(items:string[],accent='#D44123'):Variant=>({
 title:'편집',reason:'작업을 바로 시작',bg:'#F1F3FD',ink:'#242428',accent,nav:'tabs',font:'sans',round:4,
 pages:[{name:'편집',blocks:[{kind:'layout',span:'full',label:'작업',items}]}]
})
const circle='shape=ellipse x=148 y=160 w=140 h=140'
const diamond='shape=path d=M 150 104 L 205 160 L 150 216 L 95 160 Z'
const stamp='shape=path d=M 80 92 C 120 40 220 40 260 92 L 260 228 C 220 272 120 272 80 228 Z'
const marks=(...shapes:string[])=>shapes.map(s=>'1|mark||'+s)
const stage='0|stage||h=340 fields=x,y'
const base=draft([stage,...marks(circle,diamond,stamp),'0|range|농도|key=x','0|save|저장|key=prints'])
const same=(a:Variant,b:Variant,expected:boolean)=>{
 assert.equal(overlap(a,b),expected)
 assert.equal(overlap(b,a),expected)
}
test('이동·재배색·순서 변경 및 보조선 추가에도 같은 판과 타원, 마름모 조합을 인식한다',()=>{
 const moved=draft(['0|input|작품명|key=name','0|stage||h=360',...marks(
  'shape=path d=M 85 90 C 120 45 220 45 255 90 L 245 218 C 200 270 140 270 95 218 Z',
  'shape=path d=M 160 95 L 210 155 L 160 215 L 110 155 Z fill=#EEEEFF',
  'shape=ellipse x=160 y=150 w=132 h=174 fill=#442233',
  'shape=line x=140 y=132 xend=140 yend=184',
  'shape=rect x=50 y=18 w=220 h=304 fill=#FFFDEE'
 ),'0|row||','1|range|농도|key=x','1|step|맞춤|key=z'],'#2467BE')
 same(base,moved,true)
})
test('같은 도형 종류라도 중심 위치와 윤곽, 핵심 조작 배치가 다르면 통과한다',()=>{
 const alt=draft(['0|row||','1|range|농도|key=x','1|save|저장|key=prints',
  stage,...marks('shape=ellipse x=56 y=160 w=90 h=66','shape=path d=M 20 70 L 120 70 L 120 250 L 20 250 Z',
   'shape=path d=M 32 60 C 40 280 140 50 280 50 L 260 90 C 170 90 40 285 32 160 Z')])
 same(base,alt,false)
})
test('장식·여백·문구·버튼 색상만 바꾸거나 읽기 전용 값을 덧붙여도 같은 흐름이다',()=>{
 const a=draft(['0|input|제목|key=name','0|range|농도|key=x','0|save|저장|key=prints'])
 const b=draft(['0|col||bg=#FFECAD gap=12','1|badge|오늘|','1|input|이름|key=label',
  '1|icon||value=heart','1|read|농도|key=amount','1|range|농도|key=amount','1|save|보관|key=store form=pill'])
 same(a,b,true)
 same(a,draft(['0|row||','1|input|제목|key=name','1|range|농도|key=x','0|save|저장|key=prints']),false)
})
test('작은 장식이 겹쳐도 조작 방식이 다르면 각각 남긴다',()=>{
 const tiny=[stage,...marks('shape=rect x=0 y=0 w=320 h=340','shape=circle x=35 y=80 r=5')]
 same(draft([...tiny,'0|range|강도|key=x']),draft([...tiny,'0|step|강도|key=x']),false)
})
test('같은 그림 한 장은 중복이고 다른 윤곽의 그림 한 장은 통과한다',()=>{
 same(draft([stage,...marks(diamond)]),draft([stage,...marks(diamond+' fill=#FF4422')]),true)
 same(draft([stage,...marks(diamond)]),draft([stage,...marks(stamp)]),false)
})
