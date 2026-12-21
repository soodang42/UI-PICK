import {Hero,Line,Next,Choices,Done,type PageProps} from './Journeys'
import {Accessory} from './Accessory'
import {UserRound,ClipboardList,Clock3,Phone,Mail,ChevronDown,Headphones,Inbox,ShieldCheck,WifiOff,LoaderCircle,FileWarning,KeyRound,RefreshCw,MonitorCog,CopyCheck,TriangleAlert} from 'lucide-react'
import './access.css'
const topics=['계정','결제','이용 방법']
const faq=[
 ['로그인 방법을 잊었어요','가입한 휴대폰 번호로 인증하면 연결한 로그인 방법을 확인할 수 있어요.','계정 찾기','findAccount'],
 ['영수증은 어디서 확인하나요?','결제 내역을 열고 주문 번호를 선택하면 상세 영수증과 환불 메뉴가 보여요.','영수증 확인','receipt'],
 ['알림이 오지 않아요','앱에서 수신을 켜고 기기 권한과 방해 금지 시간을 확인해 주세요.','수신 설정','prefs'],
 ['친구가 보이지 않아요','나의 차단 목록에 있는 친구는 검색에 표시되지 않아요.','차단 목록 열기','blocked']
]
const terms=['서비스 이용약관','개인정보 수집과 이용','혜택 소식 수신']
const texts=[
 '이 체험 공간에서는 가상 계정으로 서비스의 기능을 이용할 수 있어요. 다른 사람의 계정을 사용하거나 이용을 방해하는 행동은 제한돼요.',
 '가입 과정을 보여주기 위해 가상 번호를 사용해요. 직접 저장한 프로필은 이 브라우저에만 보관해요. 실제 개인정보는 적지 마세요.',
 '새로운 소식과 할인 안내를 받을 수 있어요. 선택하지 않아도 가입할 수 있고 알림 설정에서 언제든 변경할 수 있어요.'
]
const states={
 loading:[LoaderCircle,'기록을 불러오고 있어요','저장한 순서대로 목록을 정리하고 있어요.','불러오기 완료 보기'],
 offline:[WifiOff,'연결이 끊겼어요','지금까지 작성한 내용은 남아 있어요. 다시 연결한 뒤 이어가세요.','연결 다시 확인'],
 timeout:[Clock3,'응답이 늦어지고 있어요','같은 요청을 두 번 보내지 않도록 먼저 처리 상태를 확인할게요.','처리 상태 확인'],
 maintenance:[MonitorCog,'잠시 쉬어 가요','오전 2시부터 3시까지 점검 중이에요. 저장된 기록은 유지돼요.','점검 종료 후 열기'],
 session:[KeyRound,'다시 로그인해 주세요','오래 사용하지 않아 연결을 종료했어요. 로그인하면 작성하던 화면으로 돌아갈 수 있어요.','체험 계정으로 계속'],
 update:[RefreshCw,'새 버전이 나왔어요','버전 2.4에서 검색 속도를 높이고, 알림을 잠시 끄는 기능을 추가했어요.','업데이트 체험']
} as const
export function AccountFlows({page,v,brand,Icon,data:d,set,go,back,root,close,notify}:PageProps){
 const to=(p:string)=>()=>go(p), opts:boolean[]=d.accept||[false,false,false], k=d.term??0,topic=d.topic||0
 const code=d.code||'',alias=String(d.username??d.alias??'').trim(), error=page==='wrongCode', expired=page==='expired'
 const verify=()=>{if(!expired&&code==='123456')root(d.find?'accountHelp':'userName');else{set({code:''});root('wrongCode');notify('인증번호가 일치하지 않아요')}}
 const msg=d.issue??'', state=states[page as keyof typeof states]
 const title=(s:string,n:number)=><><div className="ja-path"><span>{brand}</span><span>{n} / 4</span></div><div className="ja-steps">{[1,2,3,4].map(i=><i key={i} data-ok={n>=i}/>)}</div><Hero>{s}</Hero></>
 if(state){const [Mark,h,p,cta]=state;return <Done Icon={Mark} title={h} caption={p}>{page==='loading'&&<div className="ja-skeleton"><b/><b/><b/></div>}<Next go={()=>root('retryOK')}>{cta}</Next><Next muted go={back}>{page==='update'?'다음에 할게요':'돌아가기'}</Next></Done>}
 switch(page){
 case 'terms':return <>{title('가입 전에 확인해 주세요',1)}<div className="j-card"><Line label="전체 동의" id="all" selected={opts.every(Boolean)} go={()=>set({accept:opts.map(()=>!opts.every(Boolean))})}/></div><div className="j-card">{terms.map((s,i)=><div key={s} className="ja-term"><Line label={s} desc={i===2?'선택':'필수'} selected={opts[i]} go={()=>set({accept:opts.map((b,n)=>n===i?!b:b)})}/><button aria-label={s+' 자세히'} onClick={()=>{set({term:i});go('termsDetail')}}>보기</button></div>)}</div><div className="j-foot"><Next disabled={!opts[0]||!opts[1]} go={()=>{set({find:false});go('verifyPhone')}}>동의하고 계속</Next></div></>
 case 'termsDetail':return <><Hero Icon={ClipboardList} label={k===2?'선택':'필수'}>{terms[k]}</Hero><p>{texts[k]}</p><p className="j-note">체험 화면에 사용하는 예시 약관이에요.</p><div className="j-foot"><Next go={()=>{set({accept:opts.map((b,i)=>i===k||b)});back()}}>동의하기</Next></div></>
 case 'verifyPhone':case 'findAccount':return <>{page==='findAccount'?<Hero Icon={KeyRound} caption="가입할 때 사용한 번호로 로그인 방법을 확인할게요.">내 계정 찾기</Hero>:title('휴대폰을 확인할게요',2)}<label className="j-field">체험용 휴대폰 번호<select value={d.phone??0} onChange={e=>set({phone:+e.target.value})}><option value="0">010 ···· 0821</option><option value="1">010 ···· 4207</option></select></label><p className="j-note"><Phone size={15}/> 가상 번호로 진행해요. 실제 문자는 보내지 않아요.</p><div className="j-foot"><Next go={()=>{set({code:'',find:page==='findAccount'});go('verifyCode')}}>인증번호 받기</Next></div></>
 case 'verifyCode':case 'expired':case 'wrongCode':return <>{title(expired?'입력 시간이 지났어요':error?'번호가 맞지 않아요':'인증번호를 입력하세요',2)}<p>010 ···· {d.phone?'4207':'0821'}로 보낸 6자리 번호</p>
 <div className="ja-code"><input disabled={expired} aria-label="인증번호" placeholder="000000" value={code} maxLength={6} inputMode="numeric" onChange={e=>set({code:e.target.value.replace(/\D/g,'')})} onKeyDown={e=>{if(e.key==='Enter'&&code.length===6)verify()}}/></div>
 {!expired&&<><Line label="체험 번호 자동 입력" value="123456" Icon={CopyCheck} id="paste" go={()=>set({code:'123456'})}/><Line label="시간 만료 상황 보기" Icon={Clock3} go={to('expired')}/></>}<div className="j-foot">{!expired&&<Next disabled={code.length!==6} go={verify}>확인</Next>}<Next id="resend" muted={!expired} go={()=>{set({code:''});root('verifyCode');notify('새 체험 번호를 보냈어요')}}>번호 다시 받기</Next></div></>
 case 'userName':case 'nameTaken':return <>{title('어떻게 불러드릴까요?',3)}<label className="j-field">닉네임<input value={d.username??(page==='nameTaken'?'하늘':d.alias)} placeholder="닉네임" maxLength={16} onChange={e=>set({username:e.target.value})}/></label>{page==='nameTaken'&&(d.username==null||alias==='하늘')?<p className="j-red">이미 사용 중인 닉네임이에요.</p>:<small>최대 16자 · 언제든 바꿀 수 있어요.</small>}<div className="j-grid">{['푸른하늘','달빛산책'].map(x=><Next muted key={x} go={()=>set({username:x})}>{x}</Next>)}</div><div className="j-foot"><Next disabled={!alias} go={()=>{if(alias==='하늘'||(page==='nameTaken'&&d.username==null)){root('nameTaken');notify('다른 닉네임을 입력해 주세요')}else{set({profileSaved:true,alias,pic:d.pic});root('ready')}}}>프로필 저장</Next></div></>
 case 'ready':return <Done title={alias+'님, 반가워요'} caption={'이제 '+brand+'에서 나만의 기록을 시작해 보세요.'} Icon={Icon}><Next go={close}>시작하기</Next></Done>
 case 'accountHelp':return <><Hero Icon={ShieldCheck}>계정을 찾았어요</Hero><Line label="연결된 로그인" desc={'010 ···· '+(d.phone?'4207':'0821')} value={d.phone?'Google':'Apple'}/><div className="j-foot"><Next go={close}>체험 계정으로 계속</Next><Next muted go={to('support')}>내 계정이 아니에요</Next></div></>
 case 'deleteMe':return <><Hero Icon={TriangleAlert} caption="탈퇴하면 계정에 저장한 기록과 설정을 되돌릴 수 없어요.">정말 떠나시겠어요?</Hero><Line label="구독 상태 확인" go={to('member')}/><Line label="안내를 확인했어요" selected={!!d.erase} go={()=>set({erase:!d.erase})}/><small className="j-sub">탈퇴 과정 체험이며 저장된 시안과 프로필은 삭제되지 않아요.</small><div className="j-foot"><Next muted go={back}>돌아가기</Next><Next warn disabled={!d.erase} go={()=>{set({erased:true});root('retryOK')}}>탈퇴 체험</Next></div></>
 case 'help':{
  const items=faq.map(([label,,detail,id])=>({id,label,detail}))
  const openQuestion=(value:string)=>{
   const fq=items.findIndex(item=>item.id===value)
   if(fq<0)return
   set({fq})
   go('faq')
  }
  return <><Hero Icon={Headphones} label={brand}>어떤 도움이 필요하세요?</Hero><div className={v===1?'j-card':'j-grid'}><Line label="문의하기" Icon={Mail} go={to('support')}/><Line label="문의 내역" Icon={Inbox} go={to('tickets')}/></div><h2>자주 찾는 도움말</h2>
   <Accessory slot="list" label="자주 묻는 질문" items={items} value={items[d.fq]?.id??''} onSelect={openQuestion}>
    <div className="j-card">{items.map(({id,label})=><Line key={id} label={label} go={()=>openQuestion(id)}/>)}</div>
   </Accessory>
  </>
 }
 case 'faq':return <><Hero>자주 묻는 질문</Hero><div className="j-card">{faq.map(([x,y,z,p],i)=><div key={i}><Line label={x} Icon={ChevronDown} go={()=>set({fq:i===(d.fq??0)?-1:i})}/>{(d.fq??0)===i&&<div className="j-note">{y}<Line label={z} go={to(p)}/></div>}</div>)}</div><Next muted go={to('support')}>직접 문의할게요</Next></>
 case 'support':return <><Hero label={d.flowSubject||"1:1 문의"}>무엇이 불편했나요?</Hero><Choices items={topics} selected={topic} change={topic=>set({topic})}/><label className="j-field">문의 내용<textarea rows={6} value={msg} onChange={e=>set({issue:e.target.value})} placeholder="문제가 발생한 상황을 알려주세요."/></label><small>개인정보를 적지 마세요. 실제로 전송되지 않아요.</small><div className="j-foot"><Next disabled={!msg.trim()||msg.trim()==='['+d.flowSubject+']'} go={()=>{set({submitted:msg,issue:''});root('sent')}}>문의 접수</Next></div></>
 case 'sent':return <Done Icon={Mail} title="문의가 접수됐어요" caption="답변은 문의 내역에서 확인할 수 있어요."><Next go={()=>root('tickets')}>내 문의 보기</Next></Done>
 case 'tickets':return <><Hero Icon={Inbox}>나의 문의</Hero><div className="j-card"><Line label={d.submitted||'알림 수신이 안 돼요'} desc="오늘 · 접수 완료" go={()=>{set({pending:true});go('answer')}}/><Line label="다른 기기에서 사용하고 싶어요" desc="지난주 · 답변 완료" go={()=>{set({pending:false});go('answer')}}/></div></>
 case 'answer':return <><Hero Icon={UserRound} label={d.pending?'답변 대기 중':'답변 완료'}>{d.pending?(d.submitted||'알림 수신이 안 돼요'):'다른 기기에서 사용하고 싶어요'}</Hero><p className="j-note">{d.pending?'문의가 도착했어요. 답변을 준비하고 있어요.':'가입했던 로그인 방법을 새 기기에서도 선택해 주세요. 기억이 나지 않으면 계정 찾기를 이용해 주세요.'}</p><Next go={d.pending?back:to('findAccount')}>{d.pending?'목록으로':'계정 찾기'}</Next></>
 case 'conflict':return <><Hero Icon={FileWarning} caption="다른 기기에서도 수정했어요. 어떤 버전을 보관할까요?">저장한 내용이 달라요</Hero>{['이 기기 · 오후 3:40','다른 기기 · 오후 3:37','두 버전 모두 보관'].map((x,i)=><Line key={x} label={x} selected={(d.keep??2)===i} go={()=>set({keep:i})}/>)}<div className="j-foot"><Next go={()=>root('retryOK')}>선택한 버전 보관</Next></div></>
 default:return <Done title={d.erased?'탈퇴 체험을 마쳤어요':'준비가 끝났어요'} caption={d.erased?'체험 전의 기록은 그대로 남아 있어요.':'안전하게 이어서 사용할 수 있어요.'}><Next go={close}>확인</Next></Done>
 }
}
