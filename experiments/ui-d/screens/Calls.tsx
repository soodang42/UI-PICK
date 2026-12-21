import {Video,VideoOff,Mic,MicOff,Phone,PhoneOff,Volume2,Headphones,PhoneMissed,UserPlus,UsersRound,WifiOff,ChevronRight,FlipHorizontal,LayoutGrid,Check} from 'lucide-react'
import {Hero,Line,Done,Next,type PageProps} from './Journeys'
import {Face} from './apps/circle/Face'
import cam0 from './assets/cam0.webp'
import cam1 from './assets/cam1.webp'
import cam2 from './assets/cam2.webp'
import cam3 from './assets/cam3.webp'
import cam4 from './assets/cam4.webp'
import cam5 from './assets/cam5.webp'
import './calls.css'
const pictures=[cam0,cam1,cam2,cam3,cam4,cam5],outputs=['기기 스피커','이어폰','수화기']
export function Calls({page,v,data:d,set,go,root,back,close,notify}:PageProps){
 const peer=d.caller||d.flowSubject||'민지',names=['나',peer,'우진','소이','강현','유나'],people:number[]=[0,1,...(d.caller?[]:[2]),...(d.joined||[])],lead=d.lead??(v===0?1:v===1?0:-1),voice=page==='voice'
 const picked:number[]=d.picked||[],to=(key:string)=>()=>go(key)
 const sound=<button aria-label={d.mute?'마이크 켜기':'마이크 끄기'} aria-pressed={!!d.mute} onClick={()=>set({mute:!d.mute})}>{d.mute?<MicOff/>:<Mic/>}</button>
 const camera=<button aria-label={d.hidden?'화면 켜기':'화면 끄기'} aria-pressed={!!d.hidden} onClick={()=>set({hidden:!d.hidden})}>{d.hidden?<VideoOff/>:<Video/>}</button>
 const leave=<button className="tc-end" aria-label="통화 종료" onClick={()=>{set({voice});go('callLeave')}}><PhoneOff/></button>
 const tile=(n:number)=><button className="tc-tile" aria-label={names[n]+' 화면 '+(lead===n?'축소':'확대')} key={n} onClick={()=>set({lead:lead===n?-1:n})}>{!n&&d.hidden?<Face n={4}/>:<img alt="" style={{transform:!n&&d.mirror?'scaleX(-1)':'none'}} src={pictures[n]}/>}<span>{names[n]} {n!==0||d.mute?<MicOff size={13}/>:<Mic size={13}/>}</span></button>
 const add=(n:number)=>set({picked:picked.includes(n)?picked.filter(i=>i!==n):[...picked,n]})
 const speaker=<button aria-label="소리 출력" onClick={to('audioRoute')}>{d.output===1?<Headphones/>:<Volume2/>}</button>
 switch(page){
 case 'callLobby':return <><div className="tc-preview">{tile(0)}<button aria-label="좌우 반전" onClick={()=>set({mirror:!d.mirror})}><FlipHorizontal size={18}/></button><div className="tc-controls">{sound}{camera}</div></div><h1>{d.caller||d.flowSubject?peer+' · 영상 통화':d.flowApp?'함께 통화하기':'우리들의 집중 시간'}</h1><p className="j-sub">저장된 샘플 화면이에요. 실제 카메라나 마이크는 켜지지 않아요.</p><div className="j-foot"><Next go={to('videoMeet')}>{d.hidden?'카메라 끄고 참여':'영상으로 참여'}</Next><Next muted go={to('voice')}>음성만으로 참여</Next></div></>
 case 'ring':case 'voice':return <div className="tc-voice"><span>{voice?'통화 중 · 04:38':'전화가 왔어요'}</span><div className="tc-pulse"><Face n={1}/></div><h1>{peer}</h1><small>실제 연결되지 않는 통화 체험</small><div className="tc-controls">{voice?<>{sound}{speaker}<button aria-label="영상으로 변경" onClick={to('videoMeet')}><Video/></button>{leave}</>:<><button className="tc-end" aria-label="거절" onClick={()=>root('declined')}><PhoneOff/></button><button className="tc-accept" aria-label="받기" onClick={()=>root('voice')}><Phone/></button></>}</div></div>
 case 'declined':return <Done Icon={PhoneMissed} title={peer+' 님의 부재중 전화'} caption="조금 전 · 음성 통화"><Next go={to('voice')}>다시 걸기</Next><Next muted go={to('talk')}>메시지 남기기</Next></Done>
 case 'videoMeet':return <><div className="j-row"><button className="tc-party" onClick={to('callPeople')}><UsersRound size={17}/> {people.length}명 <ChevronRight size={15}/></button><small>통화 예시 · 04:38</small><button className="j-icon" aria-label="배치 바꾸기" onClick={()=>set({lead:lead<0?1:-1})}><LayoutGrid size={18}/></button></div>
 <div className={'tc-video '+(lead<0?'tc-all':'tc-focus')}>{lead>=0&&tile(lead)}<div>{people.filter(x=>x!==lead).map(tile)}{lead<0&&people.length%2===1&&<button className="tc-add" onClick={to('callInvite')}><UserPlus/>초대하기</button>}</div></div><div className="tc-controls">{sound}{camera}{speaker}{leave}</div></>
 case 'callPeople':return <><Hero Icon={UsersRound}>{people.length}명 참여 중</Hero><div className="j-card">{people.map(n=><Line key={n} label={names[n]} value={n||d.mute?'음소거':'마이크 켜짐'} Icon={n||d.mute?MicOff:Mic} go={()=>{set({lead:n});root('videoMeet')}}/>)}</div><Next go={to('callInvite')}>친구 더 부르기</Next><Next muted go={to('signal')}>통신 문제 해결</Next></>
 case 'callInvite':return <><Hero label="가상 초대">함께할 친구 선택</Hero>{names.map((x,i)=>people.includes(i)?null:<Line key={i} label={x} Icon={UserPlus} selected={picked.includes(i)} go={()=>add(i)}/>)}{people.length===names.length?<Next go={()=>root('videoMeet')}>모두 참여 중 · 돌아가기</Next>:<Next disabled={!picked.length} go={()=>{set({joined:[...(d.joined||[]),...picked],picked:[]});root('videoMeet')}}>{picked.length}명 초대하기</Next>}</>
 case 'audioRoute':return <><Hero Icon={Volume2}>소리를 어디서 들을까요?</Hero><div className="j-card">{outputs.map((x,i)=><Line label={x} key={i} Icon={[Volume2,Headphones,Phone][i]} selected={(d.output||0)===i} go={()=>set({output:i})}/>)}</div><p className="j-note">실제 기기의 소리 설정은 바뀌지 않아요.</p><div className="j-foot"><Next go={back}>선택 완료</Next></div></>
 case 'signal':return <Done Icon={WifiOff} title="신호가 약해요" caption="영상 없이 목소리만 듣거나 연결을 다시 시도할 수 있어요."><Next go={()=>root('voice')}>음성만으로 계속</Next><Next muted go={to('rejoin')}>다시 연결</Next></Done>
 case 'rejoin':return <Done Icon={Video} title="다시 연결할 수 있어요" caption="잠시 자리를 비우는 동안에도 모임은 이어졌어요."><Next go={()=>root('videoMeet')}>다시 참여하기</Next><Next muted go={()=>root('callDone')}>통화 마치기</Next></Done>
 case 'callLeave':return <Done Icon={PhoneOff} title="통화를 마칠까요?" caption="나가도 다른 참여자는 계속 이야기할 수 있어요."><Next warn go={()=>root('callDone')}>나가기</Next><Next muted go={back}>통화 계속하기</Next></Done>
 default:return <><Hero Icon={Phone} label={d.voice?'음성 통화':'영상 통화'}>함께한 4분 38초</Hero><div className="tc-endrow">{people.slice(0,d.voice?2:6).map(n=><Face key={n} n={n+1}/>)}</div><Line label="대화방 열기" go={to('talk')}/><Line label="다시 통화하기" go={to('callLobby')}/><div className="j-foot"><Next go={close}>마치기</Next></div></>
 }
}
