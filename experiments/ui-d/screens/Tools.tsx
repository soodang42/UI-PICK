import {Hero,Line,Next,Done,Choices,type PageProps} from './Journeys'
import {Accessory} from './Accessory'
import {Image,Camera,Trash2,RotateCw,Sun,CloudOff,FileWarning,Folder,AlarmClock,Bell,MapPin,Shield,LockKeyhole,Check,Square,Grid2x2} from 'lucide-react'
import g0 from './assets/glass0.webp'
import g1 from './assets/glass1.webp'
import g2 from './assets/glass2.webp'
import g3 from './assets/glass3.webp'
import s0 from './assets/scene0.webp'
import s1 from './assets/scene1.webp'
import d0 from './assets/dog0.webp'
import d1 from './assets/dog1.webp'
import b0 from './assets/book0.webp'
import b1 from './assets/book1.webp'
import f0 from './assets/green0.webp'
import f1 from './assets/green1.webp'
import {identity} from './identity'
import {extra} from 'studio:registry'
import {Mic} from 'lucide-react'
import {Cloth} from './apps/closet/fabric'
import {Swatch} from './apps/dye/art'
import {prints,Poster} from './apps/press/press'
import clay0 from './assets/clay0.webp'
import clay1 from './assets/clay1.webp'
import clay2 from './assets/clay2.webp'
import clay3 from './assets/clay3.webp'
import f2 from './assets/green2.webp'
import f3 from './assets/green3.webp'
import d2 from './assets/dog2.webp'
import d3 from './assets/dog3.webp'
import sky0 from './apps/night/art0.webp'
import sky1 from './apps/night/art1.webp'
import sky2 from './apps/night/art2.webp'
import sky3 from './apps/night/art3.webp'
import b2 from './assets/book2.webp'
import b3 from './assets/book3.webp'
import study0 from './assets/cam0.webp'
import study1 from './assets/cam1.webp'
import study2 from './assets/cam2.webp'
import camera0 from './assets/product0.webp'
import camera1 from './assets/product1.webp'
import camera2 from './assets/product2.webp'
import {sample,money} from './apps/split/math'
import {rooms} from './apps/stage/fixtures'
import './tools.css'
import './plus-help.css'

// The primary reminder and product name come from the selected variant.
const topics:Record<string,[string,string]>={
 film:['대여 승인과 반납','기종 재입고'],stage:['신청 승인과 반려','공연팀 대화'],
 walk:['가족 인계 메모','산책 목표 달성'],clay:['소성 일정 변경','새 시편 공유'],
 campus:['공부방 메시지','집중 시간 종료'],audio:['공동 편집 요청','녹음 파일 공유'],
 book:['교환 제안과 답변','관심 도서 등록'],garden:['돌봄 인계 요청','관리 일정'],
 route:['승강기 운행 변경','내 제보 처리'],dye:['염색 일정','배합 기록 공유'],
 press:['공동 편집 요청','작품 댓글'],orbit:['저장한 천체 소식','관측 일정 변경'],
 basket:['내게 맡긴 품목','예산 초과'],sail:['승선 일정 변경','출항 전 점검'],
 tide:['수집 일정','내 작품 댓글'],night:['취침 타이머 종료','새로운 소리'],
 closet:['룩북 일정 변경','공유한 코디 반응'],boulder:['훈련 일정','모임 초대'],
 rail:['승차권 변경과 취소','빈자리 소식'],split:['송금 완료','새 지출 등록'],
 post:['봉인일 변경','새 편지 쓰는 날'],ramen:['대기표 발급과 취소','매장 운영 변경'],
 vinyl:['관심 아티스트 소식','이용권 갱신'],mission:['반복 미션','주간 목표 달성'],
 bouquet:['배송 변경과 취소','정기 결제'],car:['다음 정비 일정','정비소 문의 답변'],
 cardcase:['출발 전 짐 점검','동행자 초대'],choir:['연습 투표','합창단 대화'],
 cinema:['예매 확인과 취소','새 상영작'],circle:['음성 및 영상 통화','그룹 대화 초대'],
 court:['코트 운영 변경','경기 대화'],crew:['승인과 반려','근무팀 메시지'],
 ferry:['이용 요금','반납소 소식'],garage:['시간 초과','출차 정산'],
 kiosk:['주문 취소','스탬프와 선물'],laundry:['수거 일정 변경','세탁 진행 상황'],
 lens:['탐조 일정','도감 소식'],locker:['수령 기한','반품 수거'],
 loop:['반복 연습 일정','주간 목표 달성'],lost:['보관소 답변','습득 신고 처리'],
 paddle:['예약 변경과 취소','동행자 초대'],perks:['식권 만료','오늘의 메뉴'],
 petcam:['가족 접근 요청','카메라 연결 상태'],podcast:['저장 완료','구독 소식'],
 pour:['레시피 공유','내 글 댓글'],rally:['러닝 모임 초대','멤버 메시지'],
 resale:['관심 경매 마감','낙찰과 결제'],scanner:['공유 권한 요청','문서 정리 완료'],
 shelf:['나눔 요청','거래 메시지'],shelter:['이용 종료 임박','대기 좌석 배정'],
 sign:['촬영 과제','이번 주 학습 기록'],sky:['날씨 변화','빨래 걷는 시간'],
 sortit:['수거 일정 변경','정보 수정 결과'],stadium:['관람 일정','응원방 메시지'],
 stay:['숙박 일정 변경','숙소 문의 답변'],stitch:['작업 일정','내 작품 댓글'],
 studio:['수강 일정 변경','구독 갱신'],tailor:['수선 진행 소식','수선실 메시지'],
 volunteer:['참여 신청 결과','모임 메시지'],ward:['가족 인계 요청','건강 기록 변경']
}
const near=new Set('film walk audio book route orbit sail tide boulder rail ramen car cinema court ferry garage kiosk lens locker lost paddle rally shelf sky sortit stadium stay volunteer'.split(' '))
const recording=new Set('audio campus circle choir loop petcam ward'.split(' '))
const albums=new Set('stage walk clay book garden dye press orbit sail tide closet split post car cardcase circle laundry lens lost petcam pour resale scanner shelf sign sortit stadium stitch studio tailor ward'.split(' '))
const lens=new Set('campus circle petcam ward'.split(' '))
const photoSets:Record<string,string[]>={
 walk:[d0,d1,d2,d3],petcam:[d1,d3,d0,d2],ward:[d3,d2,d1,d0],
 clay:[clay0,clay1,clay2,clay3],studio:[clay1,clay2,clay0,clay3],
 garden:[f0,f1,f2,f3],book:[b0,b1,b2,b3],campus:[study0,study1,study2],
 orbit:[sky0,sky3,sky1,sky2],sail:[s0,sky1,s1],tide:[g0,g1,g2,g3],
 resale:[camera0,camera1,camera2],post:[sky1,f0,sky3,d0,g0,s0],
 circle:[d1,sky1,f0],sign:[f0,s1,sky3,d1,g1,sky1]
}
function appAlbum(app:string){
 if(app==='split')return sample.map(b=><span className="jt-proof" key={b.id}><small>영수증　0{b.id}</small>{b.name}<strong>{money(b.value)}</strong></span>)
 if(app==='stage')return rooms.map((r,i)=><span className="jt-proof" key={r}><small>REHEARSAL</small>{r}<strong>{['무대 동선','음향 점검','장비 목록'][i]}</strong></span>)
 if(photoSets[app])return photoSets[app]
 if(app==='closet')return [0,1,2,3,4,5].map(n=><Cloth key={n} n={n}/>)
 if(app==='dye')return ['#BC4423','#3B4768','#B88E49','#478486','#87648D','#46424C'].map(hex=><Swatch key={hex} hex={hex}/>)
 if(app==='press')return prints.map((value,i)=><Poster key={i} value={value}/>)
 const Art=extra[app]?.Art
 return Art?[0,1,2].map(v=><Art key={v} v={v}/>):null
}

const all=[g0,g1,g2,g3,s0,s1,d0,d1,b0,b1,f0,f1], basic=['카메라','사진 보관함','위치','알림'],marks=[Camera,Image,MapPin,Bell,Mic]
const defaults=[['새 기기에서 로그인했어요','방금','내가 로그인한 것이 맞는지 계정 정보를 확인해 주세요.','findAccount'],['이번 주 소식이 도착했어요','1시간 전','저장한 관심사와 연결된 새 글이 올라왔어요.','feed'],['알림을 조용히 받고 싶다면','어제','방해 금지 시간을 정해서 원하는 시간에만 알림을 받아보세요.','quiet']]
export function Tools({page,v,brand,app,Icon,data:d,set,go,back,root,close,notify}:PageProps){
 const live=!!d.flowApp
 const item=identity(app,v)
 const categories=live?[...(topics[app]||['이용 기록','일정 변경']),'새 기능 안내']:['친구와 대화','활동과 댓글','추천 콘텐츠','혜택 소식']
 const alerts=live?[defaults[0],[item.alert,'1시간 전',item.guide,'prefs'],defaults[2]]:defaults
 const perms=live?[...basic,'마이크']:basic
 const indices=live?[3,...(near.has(app)?[2]:[]),...(albums.has(app)||lens.has(app)?[0]:[]),...(albums.has(app)?[1]:[]),...(recording.has(app)?[4]:[])]:[0,1,2,3]
 const media=[...all],offset=({tide:0,walk:6,book:8,green:10,bouquet:10,campus:8} as Record<string,number>)[app]??4
 media.unshift(...media.splice(offset));const photos=(live&&appAlbum(app))||media.slice(0,v===1?8:9),i=(d.photo||0)%photos.length,zoom=d.zoom||1,light=d.light??100,turn=d.turn||0
 const to=(k:string)=>()=>go(k),choose=(photo:number)=>set({photo,zoom:1,light:100,turn:0}), fileName='IMG_'+(2841+i)+'.jpg'
 const photoAt=(j:number,editing=false)=>{
  const art=photos[j],style=editing?{transform:'scale('+zoom+') rotate('+turn+'deg)',filter:'brightness('+light+'%)'}:undefined
  return typeof art==='string'?<img alt={editing?'선택한 사진':''} src={art} style={style}/>:<span aria-hidden="true" className="jt-art" style={style}>{art}</span>
 }
 const preview=photoAt(i,true)
 const tray=<div className="jt-gallery">{photos.map((_,j)=><button key={j} onClick={()=>choose(j)} aria-label={'사진 '+(j+1)} aria-pressed={i===j}>{photoAt(j)}{i===j&&<i><Check size={16}/></i>}</button>)}</div>
 const a=d.alert||0,m=indices.includes(d.perm)?d.perm:indices[0],Mark=marks[m],enabled=(k:string)=>!!d[k],quiet=d.from||'22:00',end=d.until||'08:00'
 const action=(n:number)=>{if(live){root('permissions');notify(perms[n]+' 접근을 허용했어요');return}if(n===0)go('camera');else if(n===1)go('gallery');else if(n===3)go('prefs');else root('permissions')}
 const changePerm=(n:number)=>{set({perm:n});if(enabled('perm'+n)){set({['perm'+n]:false});notify('접근을 해제했어요')}else go('permission')}
 switch(page){
 case 'camera':return <><div className="jt-viewfinder">{preview}<div><span>촬영 예시</span><button aria-label="격자 전환" onClick={()=>set({grid:!d.grid})}><Grid2x2 size={21}/></button></div>{d.grid&&<b/>}<Square strokeWidth={1} size={74}/><footer>{[1,1.5,2].map(n=><button key={n} aria-pressed={zoom===n} onClick={()=>set({zoom:n})}>{n}×</button>)}</footer></div><div className="jt-shutter"><button aria-label="사진함 열기" onClick={to('gallery')}>{photoAt(0)}</button><button data-do="snap" aria-label="사진 촬영" onClick={to('crop')}/><button aria-label="다음 촬영 장면" onClick={()=>choose((i+1)%photos.length)}><RotateCw/></button></div></>
 case 'gallery':return <><Hero label="최근 항목">사진을 선택하세요</Hero>{tray}<div className="j-foot"><Next go={to('crop')}>사진 1장 편집</Next><Next muted go={to('camera')}>직접 촬영하기</Next></div></>
 case 'crop':return <><div className="jt-edit">{preview}<b/></div><div className="j-row"><button onClick={()=>set({turn:(turn+90)%360})}><RotateCw size={16}/> 회전</button><button onClick={()=>choose(i)}>원본으로</button></div>{[['확대',zoom,1,3,.05,'zoom'],['밝기',light,50,150,1,'light']].map(([x,n,min,max,step,key])=><label key={x} className="jt-slider">{x}<input type="range" min={min} max={max} step={step} value={n} onChange={e=>set({[key]:+e.target.value})}/>{key==='zoom'?n+'×':n+'%'}</label>)}<div className="j-foot"><Next go={to('upload')}>편집 완료</Next></div></>
 case 'upload':return <><Hero Icon={Image}>이대로 저장할까요?</Hero><div className="jt-edit jt-small">{preview}</div><Line label={fileName} value={d.reduced?'1.1 MB':'3.7 MB'}/><Line label="나만 보기" selected={!d.open} go={()=>set({open:!d.open})}/><div className="j-foot"><Next go={()=>{set({fileSaved:true,removed:false});root('files')}}>내 파일에 저장</Next><Next go={to('crop')} muted>다시 편집</Next></div></>
 case 'uploadFail':case 'tooLarge':return <Done Icon={page==='tooLarge'?FileWarning:CloudOff} title={page==='tooLarge'?'파일이 너무 커요':'사진 전송이 멈췄어요'} caption={page==='tooLarge'?'이 파일은 12 MB예요. 10 MB까지 올릴 수 있어요.':'연결을 확인하고 이어서 올려주세요. 편집한 사진은 그대로예요.'}><div className="jt-mini">{preview}</div><Next go={()=>{set({reduced:page==='tooLarge'});root('upload')}}>{page==='tooLarge'?'용량을 줄여서 계속':'다시 시도'}</Next><Next muted go={to('gallery')}>다른 사진 선택</Next></Done>
 case 'files':return <><Hero Icon={Folder} label={brand}>내 파일</Hero>{!d.removed?<><div className="jt-edit jt-small">{preview}</div><Line label={fileName} desc={d.open?'공개':'나만 보기'} Icon={Image} go={to('crop')}/><Line label="휴지통으로 이동" danger go={to('trash')} Icon={Trash2}/></>:<p className="j-note">이 폴더가 비었어요.</p>}<Line label="휴지통" value={d.removed?'1개':'비어 있음'} go={d.removed?to('recover'):undefined}/><div className="j-foot"><Next go={to('gallery')}>사진 추가</Next></div></>
 case 'trash':return <Done Icon={Trash2} title="휴지통으로 보낼까요?" caption="삭제한 사진은 30일 안에 복구할 수 있어요."><div className="jt-mini">{preview}</div><Next warn go={()=>{set({removed:true});root('recover')}}>휴지통으로 이동</Next><Next muted go={back}>취소</Next></Done>
 case 'recover':return <><Hero Icon={Trash2}>휴지통</Hero><div className="jt-edit jt-small">{preview}</div><Line label={fileName} value="30일 남음"/><div className="j-foot"><Next go={()=>{set({removed:false});root('files')}}>사진 복원</Next></div></>
 case 'inbox':return <><Hero Icon={Bell}>알림 {alerts.filter((_,j)=>!d['seen'+j]).length}개</Hero><div className="j-row"><button onClick={to('prefs')}>알림 설정</button><button onClick={()=>{set({seen0:true,seen1:true,seen2:true});root('noAlert')}}>모두 읽음</button></div><div className={v===0?'':'j-card'}>{alerts.map(([x,t],j)=><Line key={x} Icon={[Shield,Icon,AlarmClock][j]} label={x} value={d['seen'+j]?'읽음':'새 알림'} desc={t} go={()=>{set({alert:j,['seen'+j]:true});go('noticeDetail')}}/>)}</div></>
 case 'noAlert':return <Done Icon={Bell} title="새 알림이 없어요" caption="도착한 소식을 모두 확인했어요."><Next go={to('prefs')}>알림 설정</Next><Next muted go={()=>{set({seen0:true,seen1:true,seen2:true});root('inbox')}}>지난 알림 보기</Next></Done>
 case 'noticeDetail':return <><Hero Icon={Icon} label={brand+' · '+alerts[a][1]}>{alerts[a][0]}</Hero><p>{alerts[a][2]}</p><div className="j-foot"><Next go={to(alerts[a][3])}>{['계정 확인',live?'알림 종류 설정':'소식 보기','시간 설정'][a]}</Next></div></>
 case 'prefs':{
  const items=categories.map((label,j)=>({id:'alert'+j,label}))
  const selected=items.filter(({id},j)=>d[id]??(j<2)).map(({id})=>id)
  const changeTopics=(value:string)=>{
   let ids:unknown
   try{ids=JSON.parse(value)}catch{return}
   if(!Array.isArray(ids)||!ids.every(id=>items.some(item=>item.id===id)))return
   // 해제한 항목에도 false를 저장해야 다음 진입 때 기본값으로 돌아가지 않는다.
   const chosen=new Set(ids)
   set(Object.fromEntries(items.map(({id})=>[id,chosen.has(id)])))
  }
  return <><Hero Icon={Bell} caption={live?brand+'에서 받을 소식을 골라보세요.':'받고 싶은 소식만 골라보세요.'}>알림 설정</Hero>
   <Accessory slot="multi" label="받을 소식" items={items} value={JSON.stringify(selected)} onSelect={changeTopics}>
    <div className="j-card">{items.map(({id,label})=><Line key={id} label={label} selected={selected.includes(id)} go={()=>set({[id]:!selected.includes(id)})}/>)}</div>
   </Accessory>
   <Line label="방해 금지" Icon={AlarmClock} desc={d.silent?quiet+' – '+end:'사용 안 함'} go={to('quiet')}/><Line label="기기 권한" go={to('permissions')}/></>
 }
 case 'quiet':return <><Hero Icon={AlarmClock} caption="설정한 시간에는 알림을 조용히 보관할게요.">방해 금지 시간</Hero><Line label="매일 반복" selected={d.silent!==false} go={()=>set({silent:d.silent===false})}/><div className="j-grid"><label className="j-field">시작<input type="time" value={quiet} onChange={e=>set({from:e.target.value})}/></label><label className="j-field">종료<input type="time" value={end} onChange={e=>set({until:e.target.value})}/></label></div><div className="j-foot">{end===quiet&&<p>시작과 종료 시간을 다르게 골라주세요.</p>}<Next disabled={end===quiet} go={()=>{set({silent:d.silent!==false});root('prefs')}}>저장하기</Next></div></>
 case 'permissions':return <><Hero Icon={Shield} caption="기능에 필요한 접근만 선택하세요. 기기의 실제 권한은 바뀌지 않아요.">접근 권한</Hero><div className="j-card">{indices.map(n=>{const x=perms[n],M=marks[n];return <Line key={x} Icon={M} label={x} selected={enabled('perm'+n)} go={()=>changePerm(n)}/>})}</div><Next muted go={close}>완료</Next></>
 case 'denied':return <Done Icon={LockKeyhole} title={perms[m]+' 접근이 꺼져 있어요'} caption="권한 관리에서 다시 허용할 수 있어요."><Next go={to('permissions')}>권한 관리</Next><Next muted go={close}>나중에</Next></Done>
 default:return <Done Icon={Mark} title={perms[m]+' 접근을 허용할까요?'} caption={['새로운 장면을 직접 기록할 때 필요해요.','선택한 사진만 불러올게요.','근처 장소를 찾을 때 사용해요.','새 소식이 도착하면 알려드릴게요.','음성을 사용할 때 필요해요.'][m]+' 실제 기기 권한은 변경하지 않아요.'}><Next go={()=>{set({['perm'+m]:true});action(m)}}>허용하기</Next><Next muted go={to('denied')}>허용하지 않음</Next></Done>
 }
}
