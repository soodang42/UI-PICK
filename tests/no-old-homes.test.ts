// Every draft opens on one of the liked homes, whatever is asked for.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches} from '../src/composed/guide'
import type {Design} from '../src/composed/schema'
import type {StudioPlan} from '../src/composed/guide'
// The older layouts only ever hold these plain parts, or none.
const plain=/^(?:write|trio|all|today|week|clock|find)$/
const old=(d:Design)=>d.variants.filter(v=>!v.pages[0].blocks.some(b=>b.part&&(b.part.big||b.part.form||!plain.test(b.part.view)))).length
const nouns='헬스장,펜션,요가 수업,뜨개질,도자기,자연 소리,염색약,수영,공연 티켓,항공권,중고차,날씨,가족 일정,독서 모임,와인,반려견,오디오북,할 일,맛집 리뷰,환자 명단,좌석,투표,타이머,회의록,가계부'.split(',')
const long:string[]=JSON.parse(readFileSync(new URL('../experiments/ui-d/screens/manifest.json',import.meta.url),'utf8')).apps.map((a:{prompt:string})=>a.prompt)
const asks=[...nouns.flatMap(n=>['','예약 ','기록 ','쇼핑몰 ','추천 ','찾기 '].map(e=>n+' '+e+'앱')),...long,'할 일만 있으면 돼. 목록은 빼줘','펜션 찾기 앱. 목록은 빼줘','카운터 앱','계산기 앱','달력 앱','그래프만 보여주는 앱','앱']
const bad=(list:string[],draft:(text:string)=>Design)=>list.map(t=>[t,old(draft(t))] as const).filter(([,n])=>n)
test('no request opens on an older home',()=>{
 assert.deepEqual(bad(asks,t=>localComposition(t)),[])
})
test('nor does a request read by the device or an AI, whatever tools the plan names',()=>{
 assert.deepEqual(bad(asks,t=>{const p=devicePlan(t);return finish(t,p,localComposition(t,'app',3,p)).design}),[])
 const kinds=['field','search','counter','timer','calendar','chart','stats','progress','checklist','choice','map','audio','photo','people','chat','vote'] as StudioPlan['required'],base:StudioPlan={purpose:'동네 소식 정리',subject:'소식',audience:'주민',style:'',required:[],excluded:[],examples:['골목 음악회','벼룩시장','주말 청소'],details:[],unsupported:[]}
 for(const required of [...kinds.map(k=>[k]),...kinds.map((k,i)=>[k,kinds[(i+3)%kinds.length]])]){
  const p={...base,required},text='동네 소식을 정리하는 앱',d=finish(text,p,localComposition(text,'app',3,p)).design
  assert.equal(old(d),0,required.join());assert.ok(d.variants.every(v=>matches(v,p)),required.join())
 }
})
test('a tool the review brings forward joins the liked home',()=>{
 const text='펜션 찾기 앱',p=devicePlan(text),note={promote:'field' as const,reason:'기록을 바로 남겨요.'}
 const d=finish(text,p,localComposition(text,'app',3,p),{best:1,notes:[note,note,note]} as never).design
 assert.equal(old(d),0);assert.ok(d.variants.every(v=>v.pages[0].blocks.some(b=>b.kind==='field')))
})
test('a search field on a home stands right under the title',()=>{
 let seen=0
 for(const t of asks)for(const v of localComposition(t).variants){const home=v.pages[0].blocks,at=home.findIndex(b=>b.part?.view==='find');if(at<0)continue
  seen++;assert.ok(home.slice(0,at).every(b=>b.kind==='text'),t)}
 assert.ok(seen>20)
})
