import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync,copyFileSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {digest,inspect,reviewers} from './audit.mjs'
import {baseline} from './ranking.mjs'

export const here=dirname(fileURLToPath(import.meta.url)), root=resolve(here,'../../..'), ui=resolve(here,'..')
export const exists=p=>existsSync(join(ui,p))
const read=p=>readFileSync(join(ui,p),'utf8').replace(/^\uFEFF/,'')
const json=p=>JSON.parse(read(p))
const optional=(p,d)=>exists(p)?json(p):d
export function commit(name,data){
  const out=join(here,name)
  mkdirSync(dirname(out),{recursive:true})
  writeFileSync(out+'.new',typeof data==='string'?data:JSON.stringify(data,null,2)+'\n')
  renameSync(out+'.new',out)
}
export function inputs(ignoreScreens=false){
  const catalog=JSON.parse(readFileSync(join(root,'data/ui-catalog.json'),'utf8').replace(/^\uFEFF/,''))
  // A mixed requests folder can contain sealed cases and labels. Assembly never opens it.
  const requests=null
  const parts=exists('parts')?json('parts/catalog.json'):null
  if(parts)assert(exists('parts/index.tsx'),'부품을 받았지만 parts/index.tsx가 없습니다.')
  const manifest=ignoreScreens?null:optional('screens/manifest.json',null)
  return {catalog,requests,parts,manifest}
}
export function panel(state,readShot,preview,fixed=null){
  const shots={},pairs=new Map(),missing=[]
  const apps=state.apps.map(a=>({
    title:a.title,prompt:a.prompt,
    shots:a.variants.map(id=>{
      const img=readShot(id)
      if(!img){missing.push(id);return null}
      const code=digest([a.prompt,id,img]).slice(0,24)
      pairs.set(code,id)
      shots[code]=fixed?{img}:{anchor:id,img}
      return code
    }).filter(Boolean)
  }))
  // Only public part descriptions may appear in a shared review. Never serialize request text.
  const bridges=Object.entries({button:'버튼',nav:'이동 메뉴',table:'비교표',dialog:'확인 창'}).flatMap(([family,query])=>{
    const options=[...state.sh.values()].filter(item=>item.family===family).slice(0,3)
      .map(({easyName,use,pro,caution})=>({easyName,use,pro,caution}))
    return options.length?[{query,options}]:[]
  })
  const data=fixed?{apps,shots,preview:false,bridges:[],parts:0,fixed}:{apps,shots,preview,bridges,parts:state.sh.size}
  const json=JSON.stringify(data).replaceAll('<','\\u003c')
  return {html:read('review/panel.tpl').replace('__REVIEW__',()=>json),pairs,missing}
}

export function tally(pairs,files,round){
  const records=new Map([...pairs.keys()].map(id=>[id,[]])),other=[]
  for(const who of reviewers){
    const file=files[who]
    if(!file)continue
    assert(file.round===round,who+' 고정 홈 평가는 cohort.mjs --collect로만 집계하세요.')
    assert(file.kind==='home'&&file.version===1&&file.reviewer===who&&file.votes&&typeof file.votes==='object',who+' 홈 평가 형식 오류')
    for(const [code,v] of Object.entries(file.votes)){
      if(!records.has(code)){other.push(who+'/'+code);continue}
      assert([0,1,2,null].includes(v.grade)&&typeof v.known==='boolean'&&typeof v.reason==='string',who+' 홈 등급 오류')
      if(v.grade!==null&&v.reason.trim())records.get(code).push(v)
    }
  }
  const rows=[...records].map(([code,vs])=>({
    id:pairs.get(code),count:vs.length,want:vs.filter(v=>v.grade===2).length,recognized:vs.filter(v=>v.known).length
  }))
  const done=rows.filter(v=>v.count===3)
  return {rows,other,done:done.length,pass:done.filter(v=>v.want>=2).length,remaining:rows.reduce((a,r)=>a+3-r.count,0)}
}
const esc=x=>String(x).replaceAll('|','∣').replace(/[\r\n]/g,' ').replaceAll('<','&lt;')
export async function run(mode,full=false){
  assert(!mode,'추천 학습과 최종 확인은 day11/study.py에서만 실행하세요. 기존 --fit과 --evaluate는 차단했습니다.')
  const input=inputs(),s=inspect(input)
  const readShot=id=>{
    const path=join(ui,'screens/shots',id+'.png')
    if(!existsSync(path))return null
    const bytes=readFileSync(path)
    assert(bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&bytes.length>24,id+' PNG 캡처 오류')
    return 'data:image/png;base64,'+bytes.toString('base64')
  }
  const out=panel(s,readShot,exists('screens/preview.html'))
  const homes=tally(out.pairs,Object.fromEntries(reviewers.map(who=>[who,optional('review/ratings/home-'+who+'.json',null)])))
  const rank=await baseline(root)
  // Smoke test against public catalog names. No user query, training record or holdout.
  const smoke=rank.predict('위험한 작업을 다시 묻는 창',['primary-button','alert-dialog'])
  assert(smoke.applied&&smoke.ids[0]==='alert-dialog','기존 추천 함수 실행 실패')
  const now=new Date(Date.now()+9*3600000).toISOString().slice(0,19)+'+09:00'
  const waiting=[]
  if(!s.sj.size)waiting.push('홈 목록 미수신')
  if(!input.parts)waiting.push('팀 부품 미수신')
  if(out.missing.length)waiting.push('홈 캡처 '+out.missing.length+'장 미수신')
  const issues={previousOrUnknownHome:homes.other,missingScreens:out.missing}
  const ready=[...out.pairs.values()]
  const results=[
    '# UI PICK · 앱 시안 검토',
    '',now+' · '+s.mode+' · '+(full?'통합 실행':'자료 구조와 평가 파일 검사'),
    '','[홈 시안 평가](./review.html)'+(exists('screens/preview.html')?' · [앱 직접 체험](../screens/preview.html)':'')+' · [실행 방법](./README.md)',
    '','| 구분 | 수량 또는 상태 |','|---|---|',
    '| 홈 원본 | '+s.sj.size+'안 · 앱 '+s.apps.length+'개 · 평가 가능한 캡처 '+ready.length+'장 |',
    '| 기존 요소 | 도감 '+input.catalog.items.length+'종 · 기존 순위 함수 실행 확인 |',
    '| 화면 동작 | '+(full?'화면 검사 명령 통과':'여기서는 실행하지 않음 · screens/HANDOFF.md 참조')+' |',
    '| 교체 부품 | '+(input.parts?s.sh.size+'종 · 연결 위치 '+s.slots.length+'곳':'미수신 · 기본 요소로만 시험')+' |',
    '| 추천 실험 | 비공개 자료는 열지 않음 · 11일차 별도 확인 |',
    '| 화면 평가 대기 | '+homes.remaining+'표 · 캡처 대기 '+out.missing.length+'장 |',
    '| 제외 | 동일 홈의 OS 차이, 보조 화면, 색상 변경, 모의 입력은 신규 안으로 세지 않음 |',
    '','## 구성 차이',
    '','| 앱 | 홈 수 | 첫 동작 | 배치 | 탐색 |','|---|---:|---:|---:|---:|',
    ...s.inventory.map(i=>'| '+esc(i.title)+' | '+[i.count,i.action,i.layout,i.nav].join(' | ')+' |'),
    '','각 열은 목록에 별도로 기록된 값의 개수입니다. 눈으로 본 차이와 조작 품질은 앱에서 따로 확인하세요.',
    '','## 화면 전체 선호',
    '','자유 검토에서 세 명이 모두 평가한 '+homes.done+'장 중 두 명 이상이 그대로 쓰고 싶다고 고른 화면은 '+homes.pass+'장입니다. 사전에 지정한 홈 10장은 별도 파일로 평가합니다.',
    '','| 홈 원본 | 완료 | 실사용 의향 있음 | 직접 제작 인지 |','|---|---:|---:|---:|',
    ...homes.rows.map(r=>'| '+r.id+' | '+r.count+' / 3 | '+r.want+' | '+r.recognized+' |'),
    '','시안에 손댄 후 캡처를 갱신하면 이전 표는 새 화면에 합산되지 않습니다. 수정 전후 우열, 외부 생성과 재조합 간 우열은 아직 비교하지 않았습니다.',
    '','## 요청에 맞는 요소 추천',
    '','여기서는 공개 도감과 기존 추천 함수의 동작만 확인합니다. [추천 실험 안내](./day11/STUDY.md)에 따라 훈련과 최종 확인을 각각 별도로 진행하세요.',
    '','검사 후 로컬에 생성되는 `review/issues.json`에서 누락된 홈 캡처와 과거 버전 응답을 확인할 수 있습니다.',
    '','## 남은 작업','',...(waiting.length?waiting.map(t=>'- '+t):['- 사람 검토와 적용 판단']),
    ''
  ].join('\n')
  const firstBatch=['sj-app','sj-stage'].flatMap(prefix=>[1,2,3].map(n=>prefix+'-0'+n))
  const pendingIds=[...new Set([...firstBatch.filter(id=>!ready.includes(id)),...out.missing])]
  const progress={version:1,owner:'sujin',baseCommit:'0596e55097b0b2a93c167550b81b02a1994e2263',updatedAt:now,
    passedIds:ready,pendingIds,blocked:waiting,
    nextTask:pendingIds[0]??(homes.remaining?'세 명의 홈 평가':waiting[0]??'결과 검토'),
    lastCheck:(full?'assemble':'check')+' · '+s.mode+' · 홈 자료 '+ready.length+'안 · '+'홈 형식 검사 통과',preview:'review.html'}
  if(exists('review/progress.json')){
    const prev=json('review/progress.json')
    if(prev.passedIds?.length>ready.length&&exists('review/review.html')){
      mkdirSync(join(here,'local'),{recursive:true})
      copyFileSync(join(here,'review.html'),join(here,'local/previous.html'))
    }
  }
  commit('issues.json',issues)
  commit('review.html',out.html)
  commit('results.md',results)
  commit('progress.json',progress)
  console.log(progress.lastCheck+' · 비공개 추천 자료 미열람')
  return progress
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  run(process.argv[2]).catch(e=>{console.error('검사 실패 · '+e.message);process.exitCode=1})
}
