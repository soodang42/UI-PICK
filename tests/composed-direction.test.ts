import test from 'node:test'
import assert from 'node:assert/strict'
import directionsModel from '../server/mobile_directions.json'
import heights from '../src/composed/heights.json'
import {directions} from '../src/composed/directions'
import {localComposition} from '../src/composed/local'
import {estimateBlock,footprint} from '../src/composed/measureLayout'
import {validComposition,pattern,type Kind} from '../src/composed/schema'
import {contrast} from '../training/mobile_palette'

const cave='동굴 탐사대의 소음 추이를 그래프로 보고 통계 요약과 구간별 사진, 지도, 경로 검색, 메모, 점검 목록, 다음 일정, 투표를 쓰고 싶어. 채팅은 빼고 밝은 바탕에 #624FB7 강조색.'
const kiln='도예 작업자가 유약 배합 메모와 소성 온도 그래프, 통계 요약, 시편 사진, 건조 체크리스트를 남기고 싶어. 어두운 바탕에 #73CBBA 포인트.'

test('mobile model inputs have compatible reference vectors, sparse indices and height splits',()=>{
  const {groups,weights}=directionsModel
  const dimensions=groups[0].refs[0].form.z.length
  assert.ok(dimensions>0&&Object.keys(weights).length)
  assert.equal(new Set(groups.map(g=>g.key)).size,groups.length)
  for(const {refs} of groups){
    assert.equal(refs.length,3) // directions() indexes references by group*3 + slot
    for(const {form,style} of refs){
      assert.match(style,/^[esbdc]$/)
      assert.equal(form.z.length,dimensions)
      assert.ok(form.z.every(Number.isFinite))
    }
  }
  for(const [gram,row] of Object.entries(weights)){
    assert.ok(row.length>0&&row.length%2===0,gram)
    for(let i=0;i<row.length;i+=2){
      assert.ok(Number.isInteger(row[i])&&groups[row[i]]&&Number.isFinite(row[i+1]),gram)
    }
  }
  function checkTree(node:unknown){
    if(typeof node==='number')return assert.ok(Number.isFinite(node)&&node>0)
    assert.ok(Array.isArray(node)&&node.length===4)
    const [index,threshold,left,right]=node
    assert.ok(Number.isInteger(index)&&heights.features[index]&&Number.isFinite(threshold))
    checkTree(left)
    checkTree(right)
  }
  for(const [kind,tree] of Object.entries(heights.trees)){
    assert.ok(Object.hasOwn(pattern,kind))
    checkTree(tree)
  }
})

test('extending three choices to six and nine preserves the complete earlier designs and rotates leads',()=>{
  const three=localComposition(cave)
  const six=localComposition(cave,'app',6)
  const nine=localComposition(cave,'app',9)
  for(const [design,size] of [[three,3],[six,6],[nine,9]] as const){
    assert.equal(design.variants.length,size)
    assert.deepEqual(design.variants,nine.variants.slice(0,size))
    assert.ok(validComposition({origin:'local',design,index:size-1}))
  }
  const refs=directions(cave)
  assert.equal(new Set(refs.map(r=>r.id)).size,9)
  const leads=new Set<Kind>(),docks:string[]=[],buttons:string[]=[]
  for(const [i,v] of nine.variants.entries()){
    const {z,...form}=refs[i].form
    assert.deepEqual(v.proportions,form)
    const home=v.pages[0].blocks
    const primary=home.find(b=>b.kind!=='text'&&b.kind!=='button')!
    const action=home.find(b=>b.kind==='button')!
    assert.ok(primary&&action?.look&&v.suggestedDock)
    assert.ok(v.pages.slice(1).some(p=>p.name===action.items[0]))
    // The first three open on a liked home; the rest rotate what they lead with.
    if(i>2)leads.add(primary.kind)
    assert.ok(!docks.slice(-6).includes(v.suggestedDock))
    // The first three wear the button of their liked home.
    if(i>2)assert.ok(!buttons.slice(3).slice(-4).includes(action.look))
    docks.push(v.suggestedDock)
    buttons.push(action.look)
    const ctx={nav:v.nav,brief:cave,form}
    for(const b of home){
      assert.ok(Object.hasOwn(heights.trees,b.kind))
      for(const width of [306,390])assert.ok(estimateBlock(b,ctx,b===primary,width)>0)
    }
    assert.ok(Number.isFinite(footprint(home,ctx)))
  }
  assert.equal(leads.size,6)
  for(let i=0;i<9;i+=3)assert.equal(new Set(nine.variants.slice(i,i+3).map(v=>v.nav)).size,3)
})

test('explicit accents survive every direction and readable companion colors follow light and dark requests',()=>{
  for(const [brief,accent,dark] of [[cave,'#624FB7',false],[kiln,'#73CBBA',true]] as const){
    for(const v of localComposition(brief,'app',9).variants){
      assert.equal(v.accent.toUpperCase(),accent)
      assert.ok(v.tones)
      assert.equal(contrast(v.bg,'#fff')>contrast(v.bg,'#000'),dark)
      assert.ok(contrast(v.accent,v.tones.onAccent)>=4.5)
      for(const paper of [v.bg,v.tones.surface]){
        assert.ok(contrast(paper,v.ink)>=4.5&&contrast(paper,v.tones.muted)>=4.5)
      }
    }
  }
})

const readings:[string,RegExp,string,Kind[],Kind[]][]=[
  [cave,/소리|소음/,'dB',['photo','map','search','field','checklist','list','calendar','vote'],['chat']],
  [kiln,/소성 온도/,'°C',['field','photo','checklist'],[]],
  ['고문서 보존실 습도 변화 그래프와 통계 요약. 점검 일정과 메모를 남기고 사진은 빼줘.',/습도/,'%',['checklist','calendar','field'],['photo']],
  ['관측선에서 기온 변화 그래프와 통계 요약, 측정 위치와 관측 메모를 보는 앱.',/온도/,'°C',['map','field'],[]],
  ['풍력 발전기 충전량을 그래프로 비교하고 통계 요약, 점검 일정과 사진을 관리할래.',/충전량/,'%',['cards','checklist','calendar','photo'],[]],
  ['우편 가방 무게 변화 그래프와 통계 요약, 수량과 출발일 메모를 남기는 앱.',/무게/,'kg',['counter','field'],[]],
  ['등대 순찰선 이동 거리 그래프와 주간 통계, 위치와 소요 시간을 재고 기록하는 앱.',/거리/,'km',['map','timer','field'],['counter']],
  ['사막 횡단 중 물 섭취 변화 그래프와 통계 요약, 시간대별 기록.',/기록|섭취/,'ml',['field'],[]]
]
for(const [brief,label,unit,required,excluded] of readings){
  test('all nine drafts retain controls, chart units and summaries for '+brief.split(' ')[0]+' ('+unit+')',()=>{
    const design=localComposition(brief,'app',9)
    for(const v of design.variants){
      const blocks=v.pages.flatMap(p=>p.blocks)
      const find=(kind:Kind)=>blocks.find(b=>b.kind===kind)
      for(const k of required)assert.ok(find(k),v.title+' missing '+k)
      for(const k of excluded)assert.ok(!find(k),v.title+' unexpected '+k)
      const chart=find('chart'),summary=find('stats')
      assert.ok(chart&&summary)
      assert.match(chart.label,label)
      assert.match(summary.label,label)
      assert.notEqual(summary.label,chart.label)
      assert.match(summary.label,/요약$/)
      assert.equal(chart.items.length,6)
      const ticks=chart.items.map(item=>item.split('|')[0])
      if(brief===kiln)assert.ok(ticks.every(t=>/^\d+시$/.test(t)))
      else assert.deepEqual(ticks,['월','화','수','목','금','토'])
      const values=chart.items.map(item=>{
        const [tick,reading]=item.split('|')
        assert.ok(tick&&reading.endsWith(unit))
        const number=reading.slice(0,-unit.length)
        assert.match(number,/^\d+(?:\.\d+)?$/)
        return Number(number)
      })
      assert.deepEqual(summary.items,['최근|'+values.at(-1)+unit,'최저|'+Math.min(...values)+unit,'최고|'+Math.max(...values)+unit])
    }
    assert.ok(validComposition({origin:'local',design,index:8}),'ninth choice must survive project validation')
  })
}
