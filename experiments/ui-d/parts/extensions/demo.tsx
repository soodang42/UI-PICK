import {useState,useEffect} from 'react'
import {Extension} from './index'
import registry from './index.json'
type Entry={id:string,label:string,detail?:string}
export function examples(family:string,scene:number,mode:number){
 const rows:Entry[]=scene?[{id:'stage1',label:'서쪽 무대',detail:'연습실 A · 15:30'},{id:'stage2',label:'여름 합주',detail:'공간 미정 · 15:30'}]:[{id:'a',label:'Luma M35',detail:'12,000원 · 460g'},{id:'b',label:'Luma X6',detail:'9,000원 · 610g'}]
 const people=[{id:'a',label:'윤슬',detail:scene?'무대 감독':'대여 담당자'},{id:'b',label:'하루',detail:scene?'연주자':'회원'}]
 const fixed:Record<string,Entry[]>={
  map:[{id:'station',label:'시청역',detail:'출발'},{id:'park',label:'문화공원',detail:'중간 지점'},{id:'studio',label:scene?'연습실':'대여점',detail:'도착'}],
  week:Array.from({length:7},(_,i)=>({id:'2026-12-'+(21+i),label:'월화수목금토일'[i]+' '+(21+i),detail:i===1?'14:00 '+(scene?'합주':'반납'):'일정 없음'})),
  checklist:[{id:'a',label:'일정 확인'},{id:'b',label:'예약 정보 정리'}],
  chart:[0,4,2,8,5].map((n,i)=>({id:'d'+i,label:'월화수목금'[i],detail:String(n)})),
  stats:[0,4,2,8,5].map((n,i)=>({id:'d'+i,label:'월화수목금'[i],detail:String(n)})),
  profile:people,invite:people,
  chat:people.map((p,i)=>({...p,detail:i?'내일 일정 확인했어요.':'몇 시에 도착하시나요?'})),
  inbox:[{id:'a',label:'일정 변경',detail:'시작 시각이 바뀌었어요.'},{id:'b',label:'새 답장',detail:'확인할 메시지가 있어요.'}],
  message:[{id:'yes',label:'확인했어요'},{id:'thanks',label:'감사합니다'}],
  date:Array.from({length:7},(_,i)=>({id:'2026-12-'+(21+i),label:'12월 '+(21+i)+'일',detail:'월화수목금토일'[i]+'요일'})),
  time:Array.from({length:6},(_,i)=>({id:(14+Math.floor(i/2))+':'+(i%2?'30':'00'),label:(14+Math.floor(i/2))+':'+(i%2?'30':'00')})),
  sort:[{id:'name',label:'이름순'},{id:'reverse',label:'이름 역순'}],
  filter:rows.map(r=>({...r,label:r.detail?.split(' · ')[0]||r.label})),
 }
 const entries=fixed[family]||rows
 const items=mode===2?[]:entries.map((e,i)=>mode===1&&i===1?{...e,label:(['profile','chat','invite'].includes(family)?'':e.label+' · 사전 예약이 필요한 장기 이용 고객과 현장 운영 담당자 안내')} : i===0&&mode===1?{...e,label:'아주 긴 이름으로 참여한 한여름 청소년 오케스트라'}:e)
 return {items,rows}
}
export function Playground({session,id,scene,mode,record}:{session:{value:string},id:string,scene:number,mode:number,record:(t:string,k?:string)=>void}){
 const info=registry.items.find(t=>t.id===id)!
 const family=info.family
 const {items,rows}=examples(family,scene,mode)
 const [value,set]=useState(session.value)
 const [now,updateClock]=useState(Date.now)
 useEffect(()=>{
   if(family!=='timer'||!value.startsWith('run:'))return
   const delay=Number(value.slice(4))-Date.now()
   const handle=setTimeout(()=>updateClock(Date.now()),Math.max(0,delay))
   return ()=>clearTimeout(handle)
 },[family,value])
 const [fail,retry]=useState(mode===3)
 const current=items.find(t=>t.id===value)
 let shown=current?.label||value||'선택 전'
 if(value.startsWith('['))try{
   const keys=JSON.parse(value)
   if(Array.isArray(keys))shown=keys.map(id=>items.find(t=>t.id===id)?.label||id).join(' · ')||'없음'
 }catch{}
 const text:Record<string,string>={retry:'다시 시작',draft:'입력 유지',stop:'중단',undo:'되돌림',restore:'적용',create:'새로 만들기',example:'예시',skip:'직접 입력',allow:'허용 체험',on:'켜짐',off:'꺼짐'}
 if(['feedback','loading','settings','permission','recovery','empty'].includes(family))shown=text[value]||shown
 if(family==='timer')shown=value.startsWith('run:')?(Number(value.slice(4))<=now?'종료':'진행 중'):value.startsWith('pause:')?'정지':'준비'
 if(family==='stats')shown=({sum:'합계',avg:'하루 평균',peak:'최대'} as Record<string,string>)[value]||'합계'
 if(family==='range')shown=(value||'0-10').replace('-',' ~ ')+'만 원'
 if(family==='quantity')shown=(value||'0')+'개'
 if(family==='goal')shown=(value||'0')+' / 5회'
 if(family==='cam')shown=value==='on'?'모의 켜짐':'꺼짐'
 if(family==='audio')shown=(value||'0-60').replace('-',' ~ ')+'초'
 if(family==='before-after'&&value)shown=value==='after'?'보정 후':'보정 전'
 const title=info.group
 const filtered=family==='filter'?rows.filter(r=>!value||r.id===value):[...rows].sort((a,b)=>a.label.localeCompare(b.label,'ko')*(value==='reverse'?-1:1))
 return <><div className="lab-kicker">{family.toUpperCase()}　/　{scene?'STAGE':'LUMA'}</div>
 <h3>{title}</h3><p>{info.easyName}</p>
 <div className="lab-test">
  {fail?<div role="alert">목록을 불러오지 못했어요.<button className="lab-launch" onClick={()=>retry(false)}>다시 시도</button></div>:
  <Extension id={id} label={title} items={items} value={value} disabled={mode===4} busy={mode===5}
    onAction={(t,k)=>{record(t,k);session.value=k??t;set(session.value)}}/>}
 </div>
 {mode!==2&&['filter','sort'].includes(family)&&filtered.map(r=><p className="lab-selected" key={r.id}>{r.label}　{r.detail}</p>)}
 <p className="lab-selected"><b>현재 값</b><span data-value={value}>{shown}</span></p>
 <p className="lab-caption">{info.use} · {info.pro}</p></>
}
