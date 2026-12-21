import {type CSSProperties,type ReactNode} from 'react'
import {AlarmClock,CheckCircle2,ChevronRight,Cloud,CloudCheck,Contrast,Download,Eye,Globe2,HardDrive,KeyRound,Laptop,Languages,LockKeyhole,LogOut,Monitor,MonitorSmartphone,Moon,Palette,RefreshCw,ShieldCheck,Smartphone,Sun,Tablet,Trash2,Type,Users,Wifi,Zap,type LucideIcon} from 'lucide-react'
import {Hero,Line,Next,Choices,Done,type PageProps} from './Journeys'
import './personal.css'

const devices=[
 {label:'내 스마트폰',system:'iOS · 앱',city:'서울',when:'지금 사용 중',Icon:Smartphone},
 {label:'작업실 노트북',system:'Chrome · 웹',city:'부산',when:'오늘 오후 1:04',Icon:Laptop},
 {label:'집 태블릿',system:'Android · 앱',city:'대전',when:'어제 오후 7:18',Icon:Tablet}
]
const codes=['2468','7315','9052']
const scopes=['나만 보기','친구만','모두에게']
const files=['내 프로필','활동 기록','설정 내역']
const options:Record<string,{name:string,Icon:LucideIcon,values:string[],initial:number,caption:string}>={
 themeMode:{name:'화면 테마',Icon:Palette,values:['밝게','어둡게','기기 설정'],initial:2,caption:'기기 설정은 브라우저의 밝기를 따라가요.'},
 textSize:{name:'글자 크기',Icon:Type,values:['작게','기본','크게','아주 크게'],initial:1,caption:'예문을 읽으며 편한 크기를 고르세요.'},
 contrast:{name:'색상 대비',Icon:Contrast,values:['기본','고대비'],initial:0,caption:'글자와 경계를 더 또렷하게 표시할 수 있어요.'},
 reduceMotion:{name:'화면 움직임',Icon:Zap,values:['기본','동작 줄이기'],initial:0,caption:'동작 줄이기를 켜면 미리보기의 이동 효과가 사라져요.'},
 lang:{name:'표시 언어',Icon:Languages,values:['한국어','English','日本語'],initial:0,caption:'선택한 언어로 미리보기 문구가 바뀌어요.'}
}
const examples=[['나의 하루','일정 3개','새로운 소식'],['My day','3 events','What’s new'],['私の一日','予定 3件','新着情報']]
const sampleBytes=[86,32,10],stores=['미리보기 이미지','임시 파일','검색 캐시']
function Lens({v,Icon,children,label}:{v:number,Icon:LucideIcon,children:ReactNode,label:string}){
 return <div className={'ps-lens ps-v'+v}>
   {v===1?<><span>{label}</span><strong>{children}</strong><Icon size={32}/></>:<>
   <div className="ps-visual"><i/><i/><Icon size={v===0?48:54} strokeWidth={1.5}/></div>
   <div><span>{label}</span><strong>{children}</strong></div></>}
 </div>
}
function Selector({v,items,selected,change,marks}:{v:number,items:string[],selected:number,change:(i:number)=>void,marks?:LucideIcon[]}){
 if(v===2)return <Choices items={items} selected={selected} change={change}/>
 if(v===1)return <div className="j-card">{items.map((s,i)=><Line key={s} label={s} Icon={marks?.[i]} selected={selected===i} go={()=>change(i)}/>)}</div>
 return <div className={'ps-choices'+(items.length===4?' ps-double':'')}>{items.map((s,i)=>{
   const Icon=marks?.[i]
   return <button key={s} type="button" aria-pressed={i===selected} onClick={()=>change(i)}>
     {Icon?<Icon size={21}/>:<span style={{fontSize:17+i*2}}>{i===selected?'✓':'○'}</span>}{s}
   </button>
 })}</div>
}
export function Personal({page,v,brand,Icon,go,root,back,data:d,set,notify,close}:PageProps){
 const to=(p:string)=>()=>go(p)
 const cancel=<Next muted id="cancel" go={back}>취소</Next>
 const deviceId:number=d.psDevice??1,device=devices[deviceId],signedOut:number[]=d.psOut??[]
 const available=devices.map((_,i)=>i).filter(i=>!signedOut.includes(i))
 const sample=<p className="j-note">가상 기기와 계정으로 진행해요. 실제 로그인 상태에는 영향이 없어요.</p>
 const code:number=d.psCode??0,failed:number=d.psMiss??(page==='pinBad'?1:0)
 const selectCode=(i:number)=>set({psAnswer:i})
 const session=(key:string,desc:string)=><div className="ps-row"><span>{key}</span><b>{desc}</b></div>
 const settings=options[page],prefs:Record<string,number>=d.psPrefs??{}
 const scope:number=d.psPrivacyDraft??d.psPrivacy??1
 const parts:number[]=d.psParts??[0,1,2]
 const cleared:number[]=d.psCleared??[],remaining=[0,1,2].filter(i=>!cleared.includes(i))
 const trim:number[]=(d.psTrim??remaining).filter((i:number)=>remaining.includes(i))
 const total=(arr:number[])=>arr.reduce((sum,n)=>sum+sampleBytes[n],0)
 const cache=total(remaining),size=60+cache
 const syncMode:number=d.psSyncMode??0
 function toggle(list:number[],item:number){return list.includes(item)?list.filter(n=>n!==item):[...list,item]}
 function check(){
   if(d.psFrozen||failed>=3){root('pinLocked');return}
   if(d.psAnswer===code){
     const on=!d.psDisable
     set({psOn:on,psAnswer:undefined,psDisable:false,psMiss:0,psFrozen:false})
     root('lockApp');notify(on?'가상 잠금을 설정했어요.':'가상 잠금을 껐어요.')
   }else{
     const n=failed+1
     set({psMiss:n,psAnswer:undefined,psFrozen:n>=3})
     root(n>=3?'pinLocked':'pinBad')
   }
 }
 function startCode(){set({psAnswer:undefined,psDisable:false});go(d.psFrozen?'pinLocked':'pinCreate')}
 if(settings){
   const saved=prefs[page]??settings.initial
   const value:number=d.psPreviewPage===page?d.psValue:saved
   const choose=(n:number)=>set({psPreviewPage:page,psValue:n})
   const get=(key:string)=>key===page?value:prefs[key]??options[key].initial
   const theme=get('themeMode'),dark=theme===1||theme===2&&window.matchMedia('(prefers-color-scheme:dark)').matches
   const lang=get('lang'),reduce=get('reduceMotion'),high=get('contrast')
   const style={'--ps-text':[14,16,19,22][get('textSize')]+'px'} as CSSProperties
   const preview=<div className={'ps-preview '+(dark?'ps-dark ':'')+(high?'ps-high ':'')+(reduce?'ps-still':'')} style={style} lang={['ko','en','ja'][lang]}>
    <div className="ps-top"><Icon size={19}/>{brand}<span>9:41</span></div>
    <div className="ps-tile"><b>{examples[lang][0]}</b><small>{examples[lang][1]}</small><div className="ps-meter"><i key={d.psMotion??0}/></div></div>
    <div className="ps-top"><AlarmClock size={17}/>{examples[lang][2]}<ChevronRight size={16}/></div>
   </div>
   const heading=<div className="ps-row"><h1>{settings.name}</h1><span className="ps-status">{settings.values[value]}</span></div>
   const control=page==='textSize'&&v!==0?<label className="ps-size"><span>가</span><input type="range" aria-label="글자 크기" min={0} max={3} value={value} onChange={e=>choose(+e.target.value)}/><span>가</span></label>:
    <Selector v={v} items={settings.values} selected={value} change={choose} marks={{themeMode:[Sun,Moon,Monitor],lang:[Languages,Globe2,Languages],contrast:[Sun,Contrast],reduceMotion:[Zap,Eye]}[page]}/>
   const showMotion=page==='reduceMotion'?<button className="ps-demo" onClick={()=>set({psMotion:(d.psMotion??0)+1})}><RefreshCw size={16}/>변화 다시 보기</button>:null
   return <>
    {v===2?<>{preview}{heading}{control}</>:v===1?<>{heading}{control}{preview}</>:<>{heading}{preview}{control}</>}
    {showMotion}
    <p className="j-sub">{settings.caption} {d.flowApp?'저장하면 이 시안의 마이페이지와 세부 기능에 반영돼요.':'변경 내용은 이 미리보기에만 적용돼요.'}</p>
    <div className="j-foot"><Next go={()=>{set({psPrefs:{...prefs,[page]:value},psPreviewPage:null});notify('화면 설정을 저장했어요.')}}>저장</Next>
     <Next id="reset" muted go={()=>{set({psPreviewPage:null});notify('저장한 설정으로 돌아왔어요.')}}>변경 취소</Next></div>
    <details className="ps-more"><summary>다른 화면 설정</summary>{Object.entries(options).filter(([key])=>key!==page).map(([key,opt])=>
      <Line key={key} label={opt.name} Icon={opt.Icon} value={opt.values[prefs[key]??opt.initial]} go={to(key)}/>)}</details>
   </>
 }
 switch(page){
 case 'devices':{
   const list=available.map(i=>{
     const t=devices[i]
     return <button key={i} className="ps-device" onClick={()=>{set({psDevice:i});go('deviceDetail')}}>
      <i className="j-icon"><t.Icon size={23}/></i><div><b>{t.label}</b><small>{t.city} · {t.when}</small></div><ChevronRight size={16}/>
     </button>
   })
   const count=<Lens Icon={MonitorSmartphone} label={brand} v={v}>로그인 기기 {available.length}대</Lens>
   return <>
    {v===2?<><div className="ps-devices">{list[0]}</div>{count}<div className="j-card">{list.slice(1)}</div></>:<>
     {count}<div className={v===0?'ps-devices':'j-card'}>{list}</div></>}
    {sample}
    <Line Icon={KeyRound} label="앱 잠금" value={d.psOn?'켜짐':'꺼짐'} go={to('lockApp')}/>
   </>
 }
 case 'deviceDetail':return <>
   <Lens Icon={device.Icon} v={v} label={device.system}>{device.label}</Lens>
   <section className="j-card ps-session">
    {session('접속 지역',device.city)}{session('마지막 접속',device.when)}
    {session('연결 상태',signedOut.includes(deviceId)?'로그아웃됨':'로그인 중')}
   </section>
   {sample}
   <div className="j-foot">{deviceId!==0&&!signedOut.includes(deviceId)&&<Next id="remote" go={to('signOutDevice')}>이 기기 로그아웃</Next>}
    <Next muted go={()=>root('devices')}>모든 기기 보기</Next></div>
 </>
 case 'signOutDevice':return <>
   <Hero Icon={LogOut} label={device.label} caption="다음에 이 가상 기기에서 접속할 때는 다시 로그인해야 해요.">연결을 끊을까요?</Hero>
   {sample}<div className="j-foot"><Next warn disabled={!deviceId||signedOut.includes(deviceId)} go={()=>{set({psOut:[...signedOut,deviceId]});root('devices');notify(device.label+' 연결을 끊었어요.')}}>로그아웃</Next>{cancel}</div>
 </>
 case 'lockApp':return <>
   <Lens v={v} Icon={LockKeyhole} label="가상 앱 잠금">{d.psFrozen?'잠시 잠겼어요':d.psOn?'잠금 켜짐':'잠금 꺼짐'}</Lens>
   <p className="j-sub">준비된 네 자리 번호로 잠금 과정을 확인해요. 실제 기기나 앱은 잠기지 않아요.</p>
   <div className="j-card"><Line label="로그인 기기" value={available.length+'대'} Icon={MonitorSmartphone} go={to('devices')}/>
    <Line label="공개 범위" value={scopes[d.psPrivacy??1]} Icon={Eye} go={to('privacyScope')}/></div>
   <div className="j-foot">
    {d.psFrozen?<Next go={to('pinLocked')}>잠금 상태 확인</Next>:d.psOn?<><Next go={()=>{set({psDisable:true,psAnswer:undefined});go('pinConfirm')}}>가상 잠금 끄기</Next>
    <Next muted go={to('pinReset')}>번호 바꾸기</Next></>:<Next go={startCode}>가상 PIN 설정</Next>}
   </div>
 </>
 case 'pinCreate':case 'pinConfirm':{
   const first=page==='pinCreate',value:number|undefined=d.psAnswer
   if(d.psFrozen)return <Done Icon={LockKeyhole} title="입력이 잠겼어요." caption="가상 번호를 다시 설정해 주세요."><Next go={to('pinReset')}>재설정</Next></Done>
   return <>
    <Hero label={first?'1 / 2':d.psDisable?'잠금 해제':'2 / 2'} Icon={KeyRound}>{first?'체험 번호를 골라요.':'선택한 번호를 확인해요.'}</Hero>
    <div aria-label="가상 PIN" className="ps-code">{[0,1,2,3].map(i=><b key={i}>{value==null?'–':'•'}</b>)}</div>
    <p className="j-sub">{first?'실제 비밀번호는 사용하지 않아요.':d.psDisable?'등록할 때 골랐던 번호를 선택하세요.':d.psCode===undefined?'기본 가상 번호는 2468이에요.':'앞에서 고른 번호를 한 번 더 선택해 주세요.'}</p>
    <Selector items={codes} selected={value??-1} change={selectCode} v={v}/>
    <div className="j-foot"><Next disabled={value==null} go={()=>{if(first){set({psCode:value,psAnswer:undefined,psMiss:0});go('pinConfirm')}else check()}}>{first?'다음':'확인'}</Next>
     {first?cancel:<Next muted go={to('pinReset')}>번호 재설정</Next>}</div>
   </>
 }
 case 'pinBad':return <>
  <Lens v={v} Icon={KeyRound} label="가상 PIN 불일치">{3-failed}번 더 시도할 수 있어요.</Lens>
  <p className="j-sub">세 번 틀리면 번호를 재설정해야 해요.</p>
  <div className="ps-attempts">{[1,2,3].map(i=><span key={i} data-failed={i<=failed}/>)}</div>
  <div className="j-foot"><Next go={()=>{set({psAnswer:undefined,psMiss:failed});go('pinConfirm')}}>다시 시도</Next><Next muted go={to('pinReset')}>체험 번호 재설정</Next></div>
 </>
 case 'pinLocked':return <Done Icon={LockKeyhole} title="입력 횟수를 넘겼어요." caption="가상 번호가 세 번 일치하지 않아 입력을 멈췄어요. 실제 계정은 잠기지 않아요.">
   <Next go={to('pinReset')}>번호 다시 설정하기</Next><Next muted go={close}>닫기</Next>
 </Done>
 case 'pinReset':return <>
   <Hero Icon={RefreshCw} label="가상 계정" caption="기존에 고른 체험 번호를 지우고 다시 선택해요.">번호를 바꿀까요?</Hero>
   <Line label="샘플 계정 확인" selected={!!d.psVerified} Icon={ShieldCheck} go={()=>set({psVerified:!d.psVerified})}/>
   <div className="j-foot"><Next disabled={!d.psVerified} go={()=>{set({psOn:false,psMiss:0,psFrozen:false,psCode:undefined,psAnswer:undefined,psDisable:false,psVerified:false});root('pinCreate')}}>새 번호 선택</Next>{cancel}</div>
 </>
 case 'privacyScope':return <>
   <Lens v={v} label="프로필 공개 범위" Icon={[LockKeyhole,Users,Globe2][scope]}>{scopes[scope]}</Lens>
   <Selector v={v} items={scopes} marks={[LockKeyhole,Users,Globe2]} selected={scope} change={i=>set({psPrivacyDraft:i})}/>
   <p className="j-note">{['나에게만 프로필이 보여요.','친구 목록에 있는 사람에게만 보여요.','누구나 내 이름과 아이콘을 볼 수 있어요.'][scope]} 실제 공개 범위는 바뀌지 않아요.</p>
   <Line Icon={Download} label="내 데이터 요청" go={to('exportInfo')}/>
   <div className="j-foot"><Next go={()=>{set({psPrivacy:scope,psPrivacyDraft:undefined});notify('공개 범위를 저장했어요.')}}>이 범위로 저장</Next>
    <Next muted go={()=>{set({psPrivacyDraft:undefined});back()}}>취소</Next></div>
 </>
 case 'exportInfo':return d.psRequested?<Done title="요청을 접수했어요." caption={parts.map(i=>files[i]).join(' · ')+' 항목을 선택했어요. 실제 파일은 생성되지 않아요.'} Icon={CheckCircle2}>
   <Next go={()=>root('privacyScope')}>공개 범위 보기</Next>
   <Next muted go={()=>{set({psRequested:false});notify('요청을 취소했어요.')}}>요청 취소</Next>
 </Done>:<>
   <Hero Icon={Download} caption="확인할 항목을 선택해요. 실제 데이터는 모으거나 전송하지 않아요.">어떤 자료가 필요한가요?</Hero>
   <div className="j-card">{files.map((s,i)=><Line key={s} label={s} selected={parts.includes(i)} go={()=>set({psParts:toggle(parts,i)})}/>)}</div>
   <div className="j-foot"><Next disabled={!parts.length} go={()=>set({psRequested:true})}>{parts.length}개 항목 요청</Next>{cancel}</div>
 </>
 case 'sync':return <>
   <Lens v={v} Icon={d.psSynced?CloudCheck:Cloud} label="가상 기기 간 동기화">{d.psSynced?'최신 상태예요.':'변경 사항 3개'}</Lens>
   <Selector v={v} items={['Wi-Fi','모든 연결','수동']} selected={syncMode} change={i=>set({psSyncMode:i})} marks={[Wifi,Globe2,RefreshCw]}/>
   <div className="j-card">{['활동 기록','보관 목록','화면 설정'].map(s=><Line key={s} label={s} value={d.psSynced?'동기화 완료':'대기 중'}/>)}</div>
   <p className="j-sub">기기 간 전송은 시뮬레이션이에요. 외부에 자료를 보내지 않아요.</p>
   <div className="j-foot"><Next go={()=>{set({psSynced:true});notify('가상 동기화를 마쳤어요.')}}>지금 동기화</Next><Next muted go={to('cache')}>저장 공간 관리</Next></div>
 </>
 case 'cache':return <>
   <Lens Icon={HardDrive} label="가상 저장 공간" v={v}>{size} MB 사용 중</Lens>
   <div className="ps-capacity"><span style={{width:100*60/188+'%'}}/>{remaining.map(i=><span key={i} style={{width:100*sampleBytes[i]/188+'%'}}/>)}</div>
   <div className="j-card"><Line label="내 기록" desc="정리 대상에서 제외" value="60 MB"/>
    {stores.map((s,i)=><Line key={s} label={s} value={(cleared.includes(i)?0:sampleBytes[i])+' MB'}/>)}</div>
   <div className="j-foot"><Next disabled={!cache} go={()=>{set({psTrim:remaining});go('clearCache')}}>{cache?cache+' MB 정리하기':'모두 정리했어요.'}</Next>
    <Next muted go={to('sync')}>동기화 설정</Next></div>
 </>
 case 'clearCache':return <>
   <Hero Icon={Trash2} caption="정리할 항목을 골라요. 실제 파일이나 앱의 기록은 삭제되지 않아요.">{total(trim)} MB를 비울까요?</Hero>
   <div className="j-card">{remaining.map(i=><Line key={i} label={stores[i]} value={sampleBytes[i]+' MB'} selected={trim.includes(i)} go={()=>set({psTrim:toggle(trim,i)})}/>)}</div>
   <div className="j-foot"><Next disabled={!trim.length} go={()=>{set({psCleared:[...cleared,...trim],psTrim:undefined,psFreed:total(trim)});root('clearDone')}}>선택한 캐시 정리</Next>{cancel}</div>
 </>
 case 'clearDone':return <Done title={(d.psFreed??128)+' MB 정리 완료'} caption="가상 저장 공간을 비웠어요. 내 기록과 프로필은 그대로예요." Icon={CheckCircle2}>
   <Next go={()=>{if(!d.psFreed)set({psCleared:[0,1,2]});root('cache')}}>남은 공간 보기</Next><Next muted go={close}>닫기</Next>
 </Done>
 }
}
