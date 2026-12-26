import assert from 'node:assert/strict'
import test from 'node:test'
import {localComposition} from '../src/composed/local'
import {devicePlan,finish,matches} from '../src/composed/guide'
import {validDesign} from '../src/composed/schema'
import {socialFor} from '../src/composed/social'
import {lifeFor} from '../src/composed/studyMoney'
import {topicsFrom} from '../src/composed/topics'

const views=(p:{blocks:{part?:{view:string}}[]})=>p.blocks.flatMap(b=>b.part?[b.part.view]:[])
const steps=['talk','comments','meetup']
const first=(text:string)=>{
 const plan=devicePlan(text),design=finish(text,plan,localComposition(text,'app',9,plan)).design
 assert.ok(validDesign(design,undefined,9)&&design.variants.every(v=>matches(v,plan)),text)
 return design.variants.slice(0,3)
}
test('messengers, feeds, boards and groups are told apart',()=>{
 for(const [text,mode] of [['채팅 앱','talk'],['메신저','talk'],['친구들과 채팅하는 앱','talk'],['SNS 앱','feed'],['사진 공유 앱','feed'],['커뮤니티 앱','board'],['대학생 익명 게시판 앱','board'],['동네 모임 앱','meet'],['취미 모임 찾기','meet']])assert.equal(socialFor(text)?.mode,mode,text)
 for(const text of ['AI 채팅 앱','고객 상담 채팅','중고 거래 커뮤니티','모임 일정 관리','동아리 회비 관리','팀 프로젝트 마감 일정을 달력으로 보고 팀원들과 채팅하고 싶어.','자전거 모임에서 코스 투표를 하고 단체 채팅을 하고 싶어.'])assert.equal(socialFor(text),undefined,text)
 assert.equal(lifeFor('모임 통장')?.mode,'bank')
})
test('each opens on three different homes and leads to a page where people talk',()=>{
 for(const [text,step,places] of [['채팅 앱','talk',['rooms','friends']],['SNS 앱','comments',['gallery','post','friends']],['사진 공유 앱','comments',['gallery','post']],['커뮤니티 앱','comments',['threads','topics','post']],['동네 모임 앱','meetup',['meets','joined','post','talk']]] as [string,string,string[]][]){
  const three=first(text)
  assert.ok(three.every(v=>v.pages[0].blocks.some(b=>b.part)),text+' is blended')
  assert.equal(new Set(three.map(v=>views(v.pages[0])[0])).size,3,text)
  for(const v of three){
   const inner=v.pages.slice(1),seen=inner.flatMap(views)
   assert.ok(seen.includes(step)&&places.every(p=>seen.includes(p)),text+' '+seen)
   assert.ok(inner.every(p=>p.blocks.every(b=>b.part)),text+' keeps one look')
   assert.ok(v.pages.filter(p=>!views(p).some(x=>steps.includes(x))).length<=5,text)
  }
 }
})
test('what was left out stays out',()=>{
 for(const v of first('채팅 빼고 커뮤니티 앱')){assert.ok(v.pages[0].blocks.some(b=>['threads','hot','topics'].includes(b.part?.view||'')),v.title);assert.ok(v.pages.every(p=>p.blocks.every(b=>b.kind!=='chat')))}
 for(const v of first('댓글 말고 검색 빼고 커뮤니티 앱'))assert.ok(v.pages.every(p=>p.blocks.every(b=>b.kind!=='search')))
})
test('topics follow the rows',()=>{
 assert.deepEqual(topicsFrom(['가|운동 · 6/8명','나|독서 · 2/4명'],['전체','생활']),['전체','운동','독서'])
 assert.deepEqual(topicsFrom(['가|생활 · 좋아요 3'],['전체','생활','질문']),['전체','생활','질문'])
})
