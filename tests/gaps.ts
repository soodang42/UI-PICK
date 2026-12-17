import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Project,Kind,Screen} from '../src/types'
import {featureGaps} from '../src/gaps/rules'

// node --import tsx --test tests/gaps.ts
// Read only the registered scene keys. The browser modules themselves import
// CSS and WebP, so running these checks requires neither a bundler nor a server.
const registered=new Set(['spec.ts','business/index.tsx','trade/index.tsx','more/index.tsx'].flatMap(file=>{
  const src=readFileSync(new URL('../src/screens/'+file,import.meta.url),'utf8')
  return [...src.matchAll(/\bkey:\s*'([a-z]+)'\s*,\s*label:/g)].map(m=>'app-'+m[1])
}))
const screenId=(k:string)=>['home','manage','shipping','records'].includes(k)?k:'app-'+k
function screen(id:string):Screen{
  return {id,name:id,roles:id==='manage'?['admin']:['a'],elements:[]}
}
function setup(kind:Kind,idea:string,order='feed',notes=''):Project{
  const journey=order.split(' ').filter(Boolean).map(screenId)
  return {id:'sample',name:'예시',kind,idea,notes,journey,sample:false,source:'테스트',
    screens:journey.map(screen),history:[],updated:0,ux:'modal',roles:[{id:'a',name:'회원'}],
    plan:{name:'예시',kind,purpose:'',roles:[],features:[],screens:[],optional:[],flow:[],ui:[],exceptions:[],cautions:[],approval:true,capacity:1,question:''},
    rules:{approval:true,capacity:1,safe:true,reversible:true,shipping:kind==='book'},
    design:{palette:'Minimal',shape:'Minimal',accent:'#315eff',dark:false}}
}
function check(p:Project){
  const original=structuredClone(p),gaps=featureGaps(p)
  assert.deepEqual(p,original,'The analysis must not change the project')
  assert.deepEqual(featureGaps(p),gaps,'Output and ids must remain stable')
  const active=(p.journey||p.screens.map(s=>s.id)).filter(k=>p.screens.some(s=>s.id===k))
  const all=gaps.flatMap(g=>g.pages)
  assert.equal(all.length,new Set(all).size,'One destination per recommendation')
  assert.equal(gaps.length,new Set(gaps.map(g=>g.id)).size)
  let optional=false
  for(const g of gaps){
    assert.ok(g.pages.length&&g.title&&g.group&&g.reason)
    assert.ok(!g.after||active.includes(g.after),'Invalid anchor '+g.after)
    if(g.priority==='추천')optional=true
    else {assert.equal(g.priority,'핵심');assert.equal(optional,false)}
    for(const id of g.pages){
      assert(!active.includes(id),id+' already active')
      assert(registered.has(id)||p.screens.some(s=>s.id===id),id+' not a restorable page')
      assert.notEqual(id,'manage')
    }
    const applied=structuredClone(p)
    for(const id of g.pages)if(!applied.screens.some(s=>s.id===id))applied.screens.push(screen(id))
    applied.journey=[...active]
    applied.journey.splice(g.after?active.indexOf(g.after)+1:0,0,...g.pages)
    assert(!featureGaps(applied).some(other=>other.pages.some(id=>g.pages.includes(id))),'An applied gap must close')
  }
  return {
    page:(k:string)=>gaps.find(g=>g.pages.includes(screenId(k))),
    omit:(list:string)=>list.split(' ').forEach(k=>assert(!all.includes(screenId(k)),k+' unexpectedly suggested for '+p.idea+' '+p.notes)),
    need:(list:string)=>list.split(' ').forEach(k=>assert(all.includes(screenId(k)),k+' absent for '+p.idea+' '+p.notes))
  }
}

test('포토카드 교환은 일반 검색과 찜 대신 내 앨범과 거래 단계를 찾는다',()=>{
  const p=setup('other','포토카드 교환과 채팅','feed cards carddetail offer chat')
  const g=check(p)
  g.need('exchanges collection inbox')
  g.omit('saved search market')
  assert.equal(g.page('exchanges')?.after,'app-offer')
  assert.equal(g.page('exchanges')?.priority,'핵심')
  const complete=check(setup('other','포카 교환','feed cards carddetail offer exchanges inbox chat collection alerts my settings'))
  complete.need('review map posts')
  for(const k of ['review','map','posts'])assert.equal(complete.page(k)?.priority,'추천')
})
test('소장 전용, 비회원과 여러 명시적 제외 조건을 존중한다',()=>{
  const g=check(setup('other','포토카드를 교환 없이 소장만 하는 비회원 앱','feed','로그인, 후기와 채팅은 빼고 알림도 필요 없어요.'))
  g.need('cards carddetail collection')
  g.omit('login offer exchanges inbox chat alerts review posts map')
  const postal=check(setup('other','우편으로만 포카 교환. 채팅을 넣고 리뷰만 제외'))
  postal.need('offer chat')
  postal.omit('map review')
})
test('미용 예약과 사진만 보는 포트폴리오를 구별하고 승인 정책을 반영한다',()=>{
  const p=setup('pet','반려동물 미용 예약','feed salon services home')
  p.screens.push(screen('records'),screen('manage'))
  const g=check(p)
  g.need('schedule ticket records')
  assert.equal(g.page('schedule')?.after,'app-services')
  assert.match(g.page('records')!.reason,/승인 대기/)
  p.rules.approval=false
  assert.doesNotMatch(check(p).page('records')!.reason,/승인/)
  p.notes='예약 없이 사진을 구경하는 미용 포트폴리오. 채팅도 제외'
  const photos=check(p)
  photos.omit('salon services schedule ticket records chat inbox')
  photos.need('saved search')
})
test('직거래 전용 설정과 텍스트 제외를 각각 반영한다',()=>{
  const p=setup('book','중고 전공책 거래','feed market home')
  p.screens.push(screen('shipping'),screen('records'))
  check(p).need('delivery checkout shipping records')
  p.rules.shipping=false
  const direct=check(p)
  direct.omit('shipping')
  assert.doesNotMatch(direct.page('delivery')!.reason,/택배|배송/)
  p.rules.shipping=true
  p.notes='택배 거래를 없애고 직거래만. 판매글 작성은 빼고 결제도 생략해요.'
  check(p).omit('sell shipping checkout')
})
test('모임, 주문, 장소, 기록, 미디어, 게시판과 메신저의 다음 단계가 다르다',()=>{
  const cases:[Kind,string,string,string,string][]=[
    ['study','스터디 모집','feed groups home','join members timetable','market cart'],
    ['cafe','카페 주문 배달','feed menu','cart track','sell join'],
    ['cafe','조용한 동네 카페 추천','feed map','place saved review','cart track'],
    ['other','운동 루틴','feed calendar','routine stats','ticket delivery'],
    ['other','개인용 다이어리','feed routine','calendar stats','posts article writer'],
    ['other','음악 스트리밍','feed','search player saved','shipping checkout'],
    ['other','공개 게시판','feed posts','article writer','ticket cart'],
    ['other','채팅 앱','feed inbox','chat','join schedule']
  ]
  for(const [kind,idea,order,need,omit] of cases){
    const g=check(setup(kind,idea,order))
    g.need(need)
    g.omit(omit)
  }
})
test('사용자 답변, 기획 기능, 탈락한 순서와 직접 연결을 함께 점검한다',()=>{
  const p=setup('other','로그인 후 채팅과 후기를 쓰는 앱','feed')
  p.launch={account:'없음',ugc:'없음',review:'없음'}
  p.plan.features=['개인 설정','알림']
  const g=check(p)
  g.omit('login inbox chat review posts writer')
  assert.equal(g.page('settings')?.priority,'핵심')
  p.screens.push({id:'mine',name:'내 기록',roles:['a'],elements:[{id:'b',type:'button',label:'오디오 듣기',action:'navigate',target:'app-player'}]})
  p.journey!.push('mine','app-player')
  const dangling=check(p).page('player')
  assert.equal(dangling?.after,'mine')
  assert.match(dangling!.reason,/오디오 듣기/)
  p.screens.push(screen('app-player'))
  check(p).omit('player')
  p.journey!.pop()
  check(p).need('player')
})
test('기존 직접 만든 화면, 순서 없는 가져오기와 빈 흐름을 처리한다',()=>{
  const p=setup('other','음악 감상','feed')
  p.screens.push({id:'custom',name:'음악 모음',roles:['a'],elements:[{id:'x',type:'app-player-body',label:'연주',action:'demo'}]})
  delete p.journey
  check(p).omit('player')
  p.journey=[]
  check(p).need('player')
  assert.ok(featureGaps(p).every(g=>!g.after))
})
test('흐름 중간 화면을 유지하고 빠진 앞뒤 단계는 각각 제안한다',()=>{
  const p=setup('other','공개 커뮤니티 게시판','feed article')
  p.screens.push(screen('app-writer'))
  const g=check(p)
  assert.deepEqual(g.page('posts')?.pages,['app-posts'])
  assert.deepEqual(g.page('writer')?.pages,['app-writer'])
  assert.equal(g.page('posts')?.after,'app-feed')
  assert.equal(g.page('writer')?.after,'app-article')
})
test('주문 없는 카페 탐색과 비공개 채팅은 별도 흐름으로 다룬다',()=>{
  const cafe=check(setup('cafe','주문 없는 카페 앱. 메뉴판만 따로 보고 싶어요.','feed map place'))
  cafe.need('menu')
  cafe.omit('cart track checkout')
  const p=setup('other','포토카드 교환','feed cards carddetail')
  p.launch={ugc:'1:1 채팅'}
  const privateOnly=check(p)
  privateOnly.need('chat offer exchanges')
  privateOnly.omit('posts article writer')
})
