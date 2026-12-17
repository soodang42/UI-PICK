import {useSyncExternalStore} from 'react'
import type {Project} from '../../types'

export const stores=[
  {name:'모닝포레',street:'연남로 18길',distance:'230m',opening:'08:00 – 19:00',signature:'소금빵과 커피',description:'따뜻한 빵을 매일 아침 구워요. 정원이 보이는 창가 자리가 있어요.'},
  {name:'리틀 코스트',street:'동교로 21길',distance:'420m',opening:'09:00 – 20:00',signature:'라테와 디저트',description:'느긋한 오후에 어울리는 작은 카페. 원두와 우유를 고를 수 있어요.'},
  {name:'피크닉 베이크',street:'성미산로 4길',distance:'680m',opening:'10:00 – 18:00',signature:'계절 과일 케이크',description:'계절마다 신선한 과일을 올려요. 햇살이 잘 드는 테라스가 있어요.'}
]
export const products=[
  {title:'버터 소금빵',detail:'천일염과 발효 버터',price:3800},
  {title:'오트 라테',detail:'고소한 귀리 음료',price:5400},
  {title:'딸기 케이크',detail:'생딸기와 순우유 크림',price:6800}
]
export const tasks=['물 한 잔 마시기','책 10쪽 읽기','가벼운 산책','하루 일기 쓰기']
export const duration=36
export const currency=(price:number)=>price.toLocaleString('ko-KR')+'원'
export const replace=<T,>(list:T[],at:number,value:T)=>list.map((item,i)=>i===at?value:item)
export const toggle=(list:number[],n:number)=>list.includes(n)?list.filter(id=>id!==n):[...list,n]
export const dayKey=(d:Date)=>[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')
export const addDays=(d:Date,n:number)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)
export const dateLabel=(d:Date)=>(d.getMonth()+1)+'월 '+d.getDate()+'일'
export type Post={author:string;title:string;body:string;art:number;comments:string[];liked:boolean}
type State={
  place:number;favorites:number[];quantity:number[];pickup:boolean;stage:number;posts:Post[];post:number;draft:string;headline:string;cover:number
  date:Date;checks:Record<string,number[]>;track:number;position:number;muted:boolean
}
function fresh():State{
  const date=new Date()
  const checks:Record<string,number[]>={}
  ;[3,1,2,4,1,3,2].forEach((count,i)=>{checks[dayKey(addDays(date,i-6))]=[0,1,2,3].slice(0,count)})
  return {
    place:0,favorites:[],quantity:[1,1,0],pickup:false,stage:0,post:0,draft:'',headline:'',cover:0,
    posts:[
      {author:'소담',title:'한강에서 보낸 느린 오후',body:'강을 따라 조금 걷다가 돗자리를 펼쳤어요. 해가 지기 직전 물빛이 참 예뻤어요.',art:0,comments:['노을이 참 예뻐요.'],liked:false},
      {author:'유진',title:'아침 산책을 시작했어요',body:'집 근처 작은 숲을 걸었어요. 눈을 감고 들으니 새소리도 여럿이더라고요.',art:1,comments:['저도 내일부터 걸어 볼래요.'],liked:true},
      {author:'윤슬',title:'파도 소리를 담은 하루',body:'바다에서 보낸 오후를 그림으로 남겼어요. 천천히 움직이는 구름이 오래 기억에 남아요.',art:2,comments:[],liked:false}
    ],date,checks,track:0,position:0,muted:false
  }
}
type Session={get:()=>State;set:(patch:Partial<State>)=>void;sub:(fn:()=>void)=>()=>void}
const memory=new Map<string,Session>()
export function useStory(p:Project){
  if(!memory.has(p.id)){
    const observers=new Set<()=>void>()
    let value=fresh()
    memory.set(p.id,{
      get:()=>value,
      set:patch=>{value={...value,...patch};observers.forEach(fn=>fn())},
      sub:fn=>{observers.add(fn);return()=>{observers.delete(fn)}}
    })
  }
  const session=memory.get(p.id)!
  const s=useSyncExternalStore(session.sub,session.get,session.get)
  const count=s.quantity.reduce((a,b)=>a+b,0)
  const cost=s.quantity.reduce((a,b,i)=>a+b*products[i].price,0)
  const fee=s.pickup||count===0?0:2000
  const active=s.posts[s.post]
  const updatePost=(patch:Partial<Post>)=>session.set({posts:replace(s.posts,s.post,{...active,...patch})})
  return {s,set:session.set,active,updatePost,cost,fee,count,total:cost+fee,place:stores[s.place]}
}
export type Story=ReturnType<typeof useStory>
