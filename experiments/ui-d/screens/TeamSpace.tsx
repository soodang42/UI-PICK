import {ArrowRight,Check,ChevronRight,Clock,Crown,Eye,KeyRound,Link2,Link2Off,LogOut,MessageCircle,Pencil,ShieldCheck,UserPlus,Users,UserRound} from 'lucide-react'
import {Choices,Done,Hero,Line,Next,type PageProps} from './Journeys'
import {Accessory} from './Accessory'
import './team-space.css'
import './plus-members.css'
type Person={id:number,role:number}
type Request={id:number,role:number,result?:'승인'|'거절'}
type Team={people:Person[],owner:number,wait:Person[],requests:Request[],token:number,expiry:number,codeRole:number,closed:boolean}
const aliases=['나','지유','시온','다온','민혁','지호','유리','하람','채원']
const colors=['#325876','#A84927','#29826B','#5E3C88','#9F4567','#3354AD','#AA4E25','#6341AD','#93485B']
const role=['보기','댓글','편집']
const explanation=['공유한 자료를 읽을 수 있어요.','읽고 의견을 남길 수 있어요.','자료를 추가하고 바꿀 수도 있어요.']
const icons=[Eye,MessageCircle,Pencil]
const expiry=['1시간','24시간','7일']
const defaults:Team={owner:0,people:[{id:0,role:2},{id:1,role:2},{id:2,role:0}],wait:[],requests:[{id:3,role:1},{id:4,role:0}],token:1,expiry:1,codeRole:0,closed:false}
function Face({id}:{id:number}){
 return <i className="stm-face" style={{background:colors[id]}}>{aliases[id][0]}</i>
}
function Scene({v,ids}:{v:number,ids:number[]}){
 return <div className={'stm-scene stm-'+v} aria-hidden>
 <svg width="100%" height="100%" viewBox="0 0 300 148" preserveAspectRatio="xMidYMid meet">
 {v===0?<><rect x="66" y="28" rx="12" width="166" height="99" fill="var(--j-line)" transform="rotate(-10 150 77)"/><rect x="83" y="20" rx="10" width="149" height="102" fill="var(--j-surface)" stroke="var(--j-accent)" strokeWidth="1.5" transform="rotate(7 153 71)"/>
 <path d="M108 47L196 56M105 61L180 69M103 75L161 81" stroke="var(--j-line)" strokeWidth="6" strokeLinecap="round"/>
 <path d="M130 100L179 91 205 72 186 105Z" fill="var(--j-accent)"/></>:v===1?<><path d="M33 47L241 47M33 99L265 99" stroke="var(--j-muted)" strokeWidth={2} strokeDasharray="5 5"/><circle cx="150" cy="74" r="44" stroke="var(--j-accent)" strokeWidth="2" fill="var(--j-surface)"/><path d="M126 75L144 92 175 56" stroke="var(--j-accent)" fill="none" strokeWidth="9" strokeLinecap="round"/></>:<><g transform="rotate(-12 150 75)"><ellipse cx={150} cy={75} rx={119} ry={44} stroke="var(--j-line)" strokeWidth="3" fill="none"/><ellipse cx={150} cy={75} rx={82} ry={35} stroke="var(--j-line)" strokeWidth="2" fill="none"/></g>
 <circle cx={150} cy={75} r={30} fill="var(--j-strong)"/><path d="M138 75H162M150 63V87" stroke="var(--j-on)" strokeWidth={5} strokeLinecap="round"/></>}
 {ids.slice(0,5).map((i,j)=>{const [x,y]=([[ [66,61],[218,114],[243,28],[109,113],[171,37] ],[[38,47],[239,47],[78,100],[215,100],[266,100]],[[48,98],[223,36],[106,38],[203,110],[260,67]]][v][j])
 return <g key={i}><circle cx={x} cy={y} r={20} fill={colors[i]} stroke="var(--j-surface)" strokeWidth="3"/><text x={x} y={y+5} fontSize="14" fontWeight="700" fill="#FFFFFF" textAnchor="middle">{aliases[i][0]}</text></g>})}
 </svg></div>
}
export function TeamSpace({v,brand,page,go,back,root,data:d,set,notify,close}:PageProps){
 const t:Team=d.stm??defaults,owner=t.owner===0,here=t.people.some(x=>!x.id)
 const actor=t.people.find(x=>x.id===0)
 const free=aliases.map((_,id)=>id).filter(id=>!t.people.some(p=>p.id===id)&&!t.wait.some(p=>p.id===id)&&!t.requests.some(p=>p.id===id&&!p.result))
 const target:number=free.includes(d.stmTarget)?d.stmTarget:free[0]
 const editing=t.people.find(x=>x.id===d.stmEdit&&x.id!==t.owner)
 const pick:number=d.stmRole??editing?.role??0
 const waiting=t.requests.filter(x=>!x.result)
 const request=waiting.find(x=>x.id===d.stmRequest)??waiting[0]
 const candidates=t.people.filter(x=>x.id!==0)
 const next=candidates.find(x=>x.id===d.stmOwner)??candidates[0]
 const member=(p:Person)=>p.id===t.owner?'소유자':role[p.role]
 const save=(x:Partial<Team>)=>set({stm:{...t,...x}})
 const toSpace=()=>root('teamSpace')
 const disclaimer=<div className="j-note">이 공간의 멤버는 모두 가상 인물이에요. 실제 초대나 정보 공유는 이뤄지지 않아요.</div>
 const faceRow=(id:number,desc:string,fn?:()=>void,selected?:boolean,extra?:string)=>{
   const content=<><Face id={id}/><span><b>{aliases[id]}</b><small>{desc}</small></span>{extra&&<strong>{extra}</strong>}{selected!==undefined?selected?<Check size={18}/>:null:fn?<ChevronRight size={17}/>:null}</>
   return fn?<button key={id} className="stm-row" onClick={fn} aria-pressed={selected}>{content}</button>:<div key={id} className="stm-row">{content}</div>
 }
 const view=<Scene ids={t.people.map(x=>x.id)} v={v}/>
 const roles=(r:number,cb:(n:number)=>void)=><div className="j-card">{role.map((s,i)=><Line key={s} label={s} selected={r===i} Icon={icons[i]} desc={explanation[i]} go={()=>cb(i)}/>)}</div>
 function resetRole(person?:Person){set({stmRole:person?.role??0,stmEdit:person?.id??null,stmDrop:false});go('teamRole')}
 function apply(){
  if(!owner)return
  if(editing){
   save({people:t.people.map(p=>p.id===editing.id?{...p,role:pick}:p)})
   notify('권한을 바꿨어요.')
  }else{
   if(target===undefined)return
   save({wait:[...t.wait,{id:target,role:pick}]})
   notify('가상 초대를 만들었어요.')
  }
  set({stmRole:null,stmEdit:null,stmTarget:null});root('teamList')
 }
 function resolve(ok:boolean){
  if(!owner||!request)return
  save({requests:t.requests.map(r=>r.id===request.id?{...r,result:ok?'승인':'거절'}:r),people:ok?[...t.people,{id:request.id,role:d.stmGrant??request.role}]:t.people})
  set({stmGrant:null,stmRequest:null});root('teamRequest');notify(ok?'접근을 승인했어요.':'요청을 거절했어요.')
 }
 if(!here)return <Done title="공유 공간을 나왔어요" caption="멤버 목록에서 내 이름을 지웠어요. 나머지 멤버는 계속 참여할 수 있어요." Icon={LogOut}><Next go={close}>닫기</Next><Next muted go={()=>{set({stm:defaults,stmGrant:null,stmEdit:null,stmTarget:null,stmRole:null,stmOwner:null});toSpace()}}>처음 상태로 돌아가기</Next></Done>
 if(!owner&&!['teamSpace','teamList','teamLeave'].includes(page))return <Done Icon={Crown} title="소유자만 바꿀 수 있어요" caption={'현재 소유자는 '+aliases[t.owner]+'예요.'}><Next go={toSpace}>공유 공간으로</Next></Done>
 switch(page){
 case 'teamSpace':{
  const title=<div className="stm-title"><small>{brand} · {member(actor!)}</small><h1>우리의 공유 공간</h1><p>{t.people.length}명 참여 · {t.wait.length}명 초대 대기</p></div>
  const tools=<div className="stm-actions"><button onClick={()=>go('teamList')}><Users size={20}/>멤버</button>{owner&&<><button onClick={()=>go('teamInvite')}><UserPlus size={20}/>초대</button><button onClick={()=>go('teamLink')}><Link2 size={20}/>공유 링크</button></>}</div>
  const queue=owner?<div className="j-card"><Line label="접근 요청" desc={waiting.length?'기다리는 요청을 확인하세요.':'모든 요청을 확인했어요.'} Icon={ShieldCheck} value={waiting.length+'건'} go={()=>go('teamRequest')}/></div>:<div className="j-note">소유자가 {aliases[t.owner]}님으로 바뀌었어요. {explanation[actor!.role]}</div>
  return <>{v===0?<>{title}{view}{tools}{queue}</>:v===1?<>{title}{queue}{tools}<div className="j-card">{t.people.slice(0,3).map(p=>faceRow(p.id,member(p)))}</div></>:<>{view}{title}{queue}{tools}</>}
    <div className="j-foot"><Next muted go={()=>go('teamLeave')}>공유 공간 나가기</Next></div></>
 }
 case 'teamInvite':
  return <><Hero Icon={UserPlus} label={brand} caption="초대하고 싶은 멤버를 한 명 선택하세요.">누구와 함께할까요?</Hero>
   {free.length?<><Accessory slot="profile" label="초대 대상" value={String(target)}
    items={free.map(id=>({id:String(id),label:aliases[id],detail:'가상 멤버'}))}
    onSelect={value=>{
     const id=free.find(n=>String(n)===value)
     if(id!==undefined)set({stmTarget:id})
    }}>
    <div className="j-card">{free.map(id=>faceRow(id,'가상 멤버',()=>set({stmTarget:id}),target===id))}</div>
   </Accessory>
   <div className="plus-invite-choice" aria-live="polite"><Face id={target}/><span>선택한 멤버</span><b>{aliases[target]}</b><Check size={16}/></div></>:<p className="j-sub">모든 멤버가 참여 중이거나 응답을 기다려요.</p>}
   {disclaimer}<div className="j-foot">{free.length>0&&<Next go={()=>resetRole()}>권한 고르기</Next>}<Next muted go={()=>go('teamList')}>멤버와 초대 확인</Next></div></>
 case 'teamRole':
  if(!editing&&target===undefined)return <Done Icon={Users} title="더 초대할 사람이 없어요" caption="기존 멤버의 권한은 목록에서 바꿀 수 있어요."><Next go={()=>root('teamList')}>멤버 보기</Next></Done>
  return <><div className="j-card">{faceRow(editing?.id??target,editing?'현재 권한 · '+member(editing):'가상 초대')}</div>
   <h2>{editing?'권한을 바꿀까요?':'어떤 권한을 드릴까요?'}</h2>{roles(pick,stmRole=>set({stmRole,stmDrop:false}))}
   <div className="j-foot">{editing&&d.stmDrop?<><p>{aliases[editing.id]}님을 멤버에서 제외할까요?</p>
   <Next warn go={()=>{save({people:t.people.filter(p=>p.id!==editing.id)});set({stmDrop:false,stmEdit:null});root('teamList');notify('멤버에서 제외했어요.')}}>제외 확정</Next><Next muted go={()=>set({stmDrop:false})}>그대로 두기</Next></>:<>
   <Next go={apply}>{editing?'권한 저장':'가상 초대 만들기'}</Next>{editing&&<Next muted go={()=>set({stmDrop:true})}>멤버 제외</Next>}</>}</div></>
 case 'teamLink':
  return <><div className="stm-code"><Link2 size={28}/><small>가상 초대 코드</small><strong>{t.closed?'만료됨':'TEAM — '+(7300+t.token)}</strong><p>외부에서는 사용할 수 없어요.</p></div>
   {!t.closed&&<><h2>참여 권한</h2><Choices items={role} selected={t.codeRole} change={codeRole=>save({codeRole})}/><p className="j-sub">{explanation[t.codeRole]}</p>
    <h2>만료 시점</h2><Choices items={expiry} selected={t.expiry} change={i=>save({expiry:i})}/>
    <div className="j-note">버튼으로 만료 시점을 앞당겨 볼 수 있어요.</div></>}
   <div className="j-foot">{!t.closed?<><Next go={()=>{save({closed:true});go('teamExpire')}}>{expiry[t.expiry]} 뒤로 이동</Next>
    <Next muted go={()=>{save({closed:true});go('teamExpire')}}>지금 링크 끄기</Next></>:<Next go={()=>{save({closed:false,token:t.token+1});notify('새 코드를 만들었어요.')}}>새 초대 링크 만들기</Next>}
   <Next muted go={toSpace}>공유 공간으로</Next></div></>
 case 'teamExpire':
  return <Done Icon={Link2Off} title="초대가 만료됐어요" caption={'이전 코드 TEAM — '+(7300+t.token)+'은 더 이상 사용할 수 없어요.'}>
   <Next go={()=>{save({closed:false,token:t.token+1});root('teamLink')}}>새 링크 만들기</Next>
   <Next muted go={()=>{save({closed:true});toSpace()}}>만료 상태 유지</Next></Done>
 case 'teamRequest':
  return <><Hero Icon={ShieldCheck} label={brand}>기다리는 요청 {waiting.length}건</Hero>
   {waiting.length?<div className="j-card">{waiting.map(r=>faceRow(r.id,role[r.role]+' 권한 요청',()=>{set({stmRequest:r.id,stmGrant:r.role});go('teamApprove')}))}</div>:<div className="j-note">새로운 요청이 없어요.</div>}
   {waiting.length<t.requests.length&&<><h2>처리한 요청</h2><div className="j-card">{t.requests.filter(r=>r.result).map(r=>faceRow(r.id,role[r.role]+' 요청',undefined,undefined,r.result))}</div></>}
   <div className="j-foot"><Next go={()=>root('teamList')}>현재 멤버 보기</Next><Next muted go={toSpace}>공유 공간으로</Next></div></>
 case 'teamApprove':
  if(!request)return <Done title="확인을 마쳤어요" caption="처리한 내용은 요청 목록에 남아요."><Next go={()=>root('teamRequest')}>목록으로</Next></Done>
  return <><div className="j-card">{faceRow(request.id,role[request.role]+' 권한 요청')}</div><h2>허용할 범위를 선택하세요</h2>
   {roles(d.stmGrant??request.role,stmGrant=>set({stmGrant}))}
   <div className="j-foot"><Next go={()=>resolve(true)}>접근 승인</Next><Next muted go={()=>resolve(false)}>요청 거절</Next></div></>
 case 'teamList':
  return <><div className="j-row"><h1>멤버 {t.people.length}명</h1>{owner&&<button className="stm-add" onClick={()=>go('teamInvite')}><UserPlus size={17}/>초대</button>}</div>
   <div className="j-card">{t.people.map(p=>faceRow(p.id,member(p),owner&&p.id?()=>resetRole(p):undefined))}</div>
   {owner&&t.wait.length>0&&<><h2>응답 대기</h2>{t.wait.map(p=><div className="j-card" key={p.id}>{faceRow(p.id,member(p)+' 권한')}
    <div className="j-grid"><Next muted go={()=>{save({wait:t.wait.filter(x=>x.id!==p.id)});notify('초대를 취소했어요.')}}>초대 취소</Next>
    <Next muted go={()=>{save({wait:t.wait.filter(x=>x!==p),people:[...t.people,p]});notify('가상 멤버가 참여했어요.')}}>수락해 보기</Next></div></div>)}</>}
   <div className="j-card">{owner&&<Line Icon={Crown} label="소유권 이전" go={()=>go('teamOwner')}/>}<Line Icon={LogOut} label="공유 공간 나가기" danger go={()=>go('teamLeave')}/></div>
   <div className="j-foot"><Next muted go={toSpace}>공유 공간으로</Next></div></>
 case 'teamOwner':
  if(!next)return <Done Icon={Users} title="다른 멤버가 필요해요" caption="멤버가 초대를 수락하면 소유권을 넘길 수 있어요."><Next go={()=>go('teamInvite')}>멤버 초대</Next><Next muted go={()=>go('teamList')}>멤버 보기</Next></Done>
  return <><Hero Icon={Crown} label="소유권 이전" caption="이전하면 나는 편집자로 남고, 멤버 관리 권한을 넘기게 돼요.">새 소유자를 고르세요</Hero>
   <div className="j-card">{candidates.map(p=>faceRow(p.id,member(p),()=>set({stmOwner:p.id,stmConsent:false}),next.id===p.id))}</div>
   <Line label="달라지는 권한을 확인했어요" selected={!!d.stmConsent} go={()=>set({stmConsent:!d.stmConsent})}/>
   <div className="j-foot"><Next disabled={!d.stmConsent} go={()=>{save({owner:next.id});set({stmConsent:false});toSpace();notify('소유권을 이전했어요.')}}>{aliases[next.id]}님에게 이전</Next><Next muted go={back}>이전하지 않기</Next></div></>
 case 'teamLeave':
  return owner?<><Hero Icon={Crown} caption="다른 멤버에게 소유권을 먼저 넘기면 나갈 수 있어요.">내가 소유자예요</Hero>
    {view}<div className="j-foot"><Next go={()=>go('teamOwner')}>소유권 이전</Next><Next muted go={toSpace}>계속 참여하기</Next></div></>:
   <><Hero Icon={LogOut} caption="나가면 이 공간의 멤버와 자료를 볼 수 없어요.">공유 공간을 나갈까요?</Hero>
   {view}<div className="j-foot"><Next warn go={()=>{save({people:t.people.filter(p=>p.id!==0)});toSpace()}}>나가기 확정</Next><Next muted go={toSpace}>계속 참여하기</Next></div></>
 default:return <Next go={back}>돌아가기</Next>
 }
}
