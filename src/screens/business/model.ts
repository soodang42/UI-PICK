import {useSyncExternalStore} from 'react'
import type {Project} from '../../types'
import type {BlockProps} from '../shared'

export const salons=[
 {name:'몽글살롱 연남',where:'연남동',km:'240m',score:'4.98',tag:'1인 미용실'},
 {name:'소소한 발자국',where:'동교동',km:'420m',score:'4.92',tag:'스파 전문'},
 {name:'보들보들 클럽',where:'서교동',km:'650m',score:'4.95',tag:'첫 미용 추천'},
 {name:'멜로우 펫',where:'합정동',km:'1.2km',score:'4.89',tag:'주차 가능'}
]
export const services=[
 {name:'포근한 전체 미용',duration:90,price:45000,tag:'목욕 + 얼굴 + 몸'},
 {name:'보송보송 스파',duration:60,price:32000,tag:'탄산 입욕 + 보습'},
 {name:'발바닥 케어',duration:20,price:15000,tag:'발톱 + 패드 보습'},
 {name:'첫 퍼피 미용',duration:45,price:27000,tag:'적응 + 위생 미용'}
]
export type Book={name:string;price:number;condition:string;cover:number;area:string}
export const books:Book[]=[
 {name:'디자인의 이해',price:12000,condition:'최상',cover:0,area:'학생회관'},
 {name:'현대 경제학',price:8500,condition:'상',cover:1,area:'후문'},
 {name:'색채 이론',price:14000,condition:'최상',cover:2,area:'중앙도서관'},
 {name:'건축과 도시',price:9900,condition:'중',cover:3,area:'정문'}
]
export const groups=[
 {name:'아침 영어 스터디',where:'온라인',day:'토',time:'09:00',tag:'영어',start:19,topic:['가벼운 자기소개','취미에 대해 말하기','여행 영어 연습','뉴스로 토론하기']},
 {name:'저녁 독서 클럽',where:'북카페',day:'금',time:'19:30',tag:'독서',start:18,topic:['함께 읽을 책 정하기','책 속 문장 나누기','인물 분석하기','나만의 서평 쓰기']},
 {name:'코딩 한 걸음',where:'온라인',day:'일',time:'14:00',tag:'개발',start:20,topic:['팀과 주제 정하기','화면 설계하기','코드 리뷰하기','작은 앱 발표하기']},
 {name:'포트폴리오 랩',where:'스터디룸',day:'목',time:'18:00',tag:'디자인',start:17,topic:['작업물 소개하기','목차와 순서 설계','디자인 피드백','모의 면접 연습']}
]
export const members=[
 {name:'지오',tag:'모임장',note:'모임 진행과 자료 준비를 맡아요.'},
 {name:'소이',tag:'기록',note:'매주 핵심 내용을 짧게 정리해요.'},
 {name:'하루',tag:'발표',note:'이번 주 첫 발표를 준비하고 있어요.'},
 {name:'이든',tag:'멤버',note:'꾸준히 참여하는 게 목표예요.'}
]
export const meetingPlaces=['학생회관 앞','중앙도서관 앞','정문 벤치']
export const profiles=['구름','새싹','여름']
export const levels=['입문','기초','중급']
export const aims=['꾸준한 습관','실력 향상','함께 완주']
export const sizes=['소형견','중형견','대형견']
export const money=(value:number)=>value.toLocaleString('ko-KR')+'원'
export const defaultBooking={date:'12월 18일',time:'14:00'}
export const initial={
 salon:0,service:0,size:0,booking:defaultBooking,reminder:false,
 product:0,listing:undefined as Book|undefined,
 draft:{name:'시각 디자인 입문',price:10000,cover:2,area:meetingPlaces[0],condition:'최상'} as Book,
 method:0,place:0,points:false,group:0,profile:0,level:1,aim:0,
 joined:-1,member:0,attending:[] as string[],selectedSession:0
}
export type State=typeof initial
type Session={data:State;listeners:Set<()=>void>}
const sessions=new Map<string,Session>()
function session(id:string){
 let store=sessions.get(id)
 if(!store){store={data:initial,listeners:new Set()};sessions.set(id,store)}
 return store
}
export function useDemo(p:Project,live:boolean){
 const store=live?session(p.id):undefined
 const state=useSyncExternalStore(fn=>{
  store?.listeners.add(fn)
  return ()=>{store?.listeners.delete(fn)}
 },()=>store?.data??initial,()=>initial)
 function update(value:Partial<State>){
  if(!store)return
  store.data={...store.data,...value}
  store.listeners.forEach(fn=>fn())
 }
 return {state,update}
}
export type Props=BlockProps&ReturnType<typeof useDemo>&{v:number;book?:(next:typeof defaultBooking)=>void}
export function order(p:Project,state:State){
 const product=state.product===4&&state.listing?state.listing:books[state.product]||books[0]
 const ship=(p.kind!=='book'||p.rules.shipping)&&state.method===1
 const delivery=ship?3200:0
 const discount=state.points?Math.min(1000,product.price):0
 const total=product.price+delivery-discount
 return {product,ship,delivery,discount,total}
}
export function appointment(state:State){
 const salon=salons[state.salon],service=services[state.service]
 return {salon,service,price:money(service.price+state.size*8000),duration:service.duration+state.size*15}
}
export function businessSelection(p:Project){
 const state=sessions.get(p.id)?.data
 if(p.kind==='other'&&p.journeyName==='일정 예약'){
  const {date,time}=p.booking||state?.booking||defaultBooking
  return {item:p.name,price:'일정 확인',detail:p.idea,info:date+' · '+time}
 }
 if(!state||state===initial)return undefined
 if(p.kind==='pet'&&p.screens.some(s=>['app-salon','app-services','app-schedule','app-ticket'].includes(s.id))){
  const {salon,service,price,duration}=appointment(state)
  const {date,time}=p.booking||state.booking
  return {item:service.name,price,detail:salon.name+' · '+sizes[state.size]+' · '+duration+'분',info:date+' · '+time}
 }
 if(p.kind==='book'&&p.screens.some(s=>['app-market','app-sell','app-delivery','app-checkout'].includes(s.id))){
  const {product,ship}=order(p,state)
  return {item:product.name,price:money(product.price),detail:'상태 '+product.condition+' · '+product.area,info:ship?'택배 거래 · 시연용':meetingPlaces[state.place]+' · 직거래'}
 }
 if(p.kind==='study'&&p.screens.some(s=>['app-groups','app-join','app-members','app-timetable'].includes(s.id))){
  const g=groups[state.group]
  return {item:g.name,price:'참가비 무료',detail:g.where+' · '+g.tag+' · 60분',info:'매주 '+g.day+'요일 · '+g.time}
 }
 return undefined
}
