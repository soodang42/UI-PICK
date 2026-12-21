import {Hero,Line,Choices,Done,Next,type PageProps} from './Journeys'
import {ArrowDownUp,Ellipsis,Trash2,FolderInput,FolderPlus,Check,Grid2x2,CheckSquare,LayoutList,FolderOpen,Pencil,Undo2} from 'lucide-react'
import a from './assets/glass1.webp'
import b from './assets/green0.webp'
import c from './assets/scene0.webp'
import e from './assets/scene2.webp'
import f from './assets/glass2.webp'
import g from './assets/dog1.webp'
import './moments.css'
import {Cloth,pieces} from './apps/closet/fabric'
import {Swatch} from './apps/dye/art'
import {Sleeve} from './apps/audio/graphics'
import {Portrait} from './apps/lens/Art'
import {Motif} from './apps/stitch/Art'
import {Art as Pour} from './apps/pour/Art'
import {Art as Paper} from './apps/scanner/Art'
import {Postage} from './apps/post/art'
import {Disc3,Luggage,Orbit,Type} from 'lucide-react'
import t0 from './assets/glass0.webp'
import t3 from './assets/glass3.webp'
import t4 from './assets/glass4.webp'
import t5 from './assets/glass5.webp'
import c0 from './assets/clay0.webp'
import c1 from './assets/clay1.webp'
import c2 from './assets/clay2.webp'
import c3 from './assets/clay3.webp'
import s1 from './assets/scene1.webp'
import s3 from './assets/scene3.webp'
import crop from './assets/green3.webp'

const library:Record<string,[string,string,string]>={
 tide:['작품','수집 기록|파란 조각|빛의 창','해변에서|파도에 닳은 유리|새벽빛|모래 위|코발트 블루|노을 창'],
 clay:['시편','초벌 시편|투명유|산화 소성','우윳빛|물비늘|모래알|녹슨 밤|먹빛|백자'],
 audio:['녹음','숲과 물|도시의 소리|편집 후보','빗소리|시냇물|바람과 잎|파도|출근길|밤 산책'],
 dye:['견본','천연 염료|매염 비교|배합 후보','쪽빛|꼭두서니|치자|소목|오배자|홍화'],
 press:['인쇄물','포스터|버전 비교|인쇄 대기','봄의 식탁|재즈의 밤|크게 보라|식탁 교정본|재즈 2쇄|큰글자'],
 orbit:['관측 기록','행성|달의 위상|관측 후보','목성|토성|화성|금성|상현달|북극성'],
 closet:['옷','여름 상의|나들이|출근용',pieces.join('|')],
 post:['편지','나에게|친구에게|생일 편지','졸업하는 날|봄이 오면|다음 여행|열여덟의 나|여름 안부|생일 축하'],
 vinyl:['음반','첫 번째 트랙|느린 음악|오늘의 추천','풀사이드|미드나잇|정원|한여름|새벽 산책|온도'],
 cardcase:['준비물','기내 가방|위탁 수하물|여행 서류','충전기|이어폰|물티슈|보조 배터리|세면도구|여권'],
 lens:['관찰','오늘 본 새|솔숲|물가','노랑빛솔새|산호깃새|푸른꼬리새|참나무숲|솔숲 아침|개울가'],
 pour:['레시피','아침 추출|오후의 한 잔|다시 내릴 원두','첫 잔 15g|고소한 맛|산뜻한 향|얼음 커피|원두 18g|추출 3분'],
 scanner:['문서','전시 자료|비용 정산|보관용','4월의 전시|안내문|인쇄 교정본|안내 지도|인쇄 비용|참가 신청서'],
 sign:['사진','구도 연습|가운데 정렬|유도선','바다 수평선|기차|사막|집과 빛|그릇|온실'],
 stitch:['도안','진행 중|가방|모자','달리아 컵받침|초록 산책 가방|꿀빛 방울 모자|꽃무늬|손잡이|모자 챙']
}
function Sample({app,n,small}:{app:string,n:number,small?:boolean}){
 const i=n%3,colors=['#304683','#AE482E','#D9A73A','#77364D','#585445','#D07A83']
 const shape=app==='dye'?<Swatch hex={colors[n]}/>:app==='audio'?<Sleeve seed={n}/>:app==='lens'?<Portrait i={[0,1,2,1,0,2][n]}/>:app==='closet'?<Cloth n={n}/>:app==='post'?<Postage night={!!(n%2)}/>:app==='stitch'?<Motif v={[0,1,2,0,1,2][n]}/>:app==='pour'?<Pour v={i}/>:app==='scanner'?<Paper v={i}/>:null
 const Mark=app==='press'?Type:app==='cardcase'?Luggage:app==='vinyl'?Disc3:Orbit
 return <div aria-hidden style={{overflow:'hidden',display:'grid',placeItems:'center',height:small?'100%':undefined,borderRadius:small?0:'var(--j-r)',flex:1,minWidth:0,aspectRatio:small?undefined:'1.15',width:small?undefined:'100%',background:shape?'var(--j-soft)':colors[n],color:'#fff'}}>{shape||<Mark size={small?26:42} strokeWidth={1.5}/>}</div>
}
const baseAssets=[a,b,c,e,f,g],baseLabels=['유리 조각','초록빛','오후의 빛','노을','파란 유리','산책길'],basePresets=['나의 하루','다시 볼 사진','여행의 순간']
const initial=[[0,1,2,3],[4],[5]]
export function Moments({page,v,data:d,set,go,root,notify,back}:PageProps){
 const app=d.flowApp,meta=library[app]
 const kind=meta?.[0]||'사진',presets=meta?.[1].split('|')||basePresets,labels=meta?.[2].split('|')||baseLabels
 const assets=app==='tide'?[t0,a,t3,t4,f,t5]:app==='clay'?[c0,c1,c2,c3,c1,c2]:app==='sign'?[s3,s1,e,c,c1,crop]:meta?null:baseAssets
 const shot=(n:number,small=false)=>assets?<img key={n} src={assets[n]} alt=""/>:<Sample key={n} app={app} n={n} small={small}/>
 const names:string[]=d.folders||presets,idx=d.folder||0,title=names[idx],groups:number[][]=d.shelves||((page==="moved"||page==="undoRemove")?[[1,2,3],page==="moved"?[4,0]:[4],[5]]:initial),group=groups[idx]||[]
 const sort=d.sort||0,grid=d.asGrid??(v!==1),selection:number[]=d.chosen??(page==='selectMany'?[]:[0]),to=(k:string)=>()=>go(k)
 const source=[...group].sort((x,y)=>sort===0?x-y:sort===1?y-x:labels[x].localeCompare(labels[y],'ko'))
 const edit=page==='renameFolder'||(page==='sameTitle'&&d.renaming),draft=d.folderName??(page==='sameTitle'?names[1]:edit?title:'')
 const open=(n:number)=>{set({folder:n,chosen:[],folderName:null});root('collection')}
 const cards=<div className={'mo-folders mo-style'+v}>{names.map((x,i)=><button key={x} onClick={()=>open(i)}><div className="mo-cover">{groups[i].length?groups[i].slice(0,3).map(j=>shot(j,true)):<FolderOpen/>}</div><b>{x}</b><small>{groups[i].length}개</small></button>)}</div>
 const content=<div className={grid?'mo-grid':'mo-list'}>{source.map((n:number)=><button aria-label={labels[n]} aria-pressed={selection.includes(n)} key={n} onClick={()=>{if(page!=='selectMany'){set({chosen:[n]});go('selectMany')}else set({chosen:selection.includes(n)?selection.filter(i=>i!==n):[...selection,n]})}}>{shot(n)}<span>{labels[n]}</span>{page==='selectMany'&&<i>{selection.includes(n)&&<Check size={15}/>}</i>}</button>)}</div>
 const apply=(dest:number)=>{
 const next=groups.map((xs,i)=>i===idx?xs.filter(x=>!selection.includes(x)):i===dest?[...xs,...selection]:xs)
 set({undo:groups,shelves:next,amount:selection.length,destination:dest,chosen:[]})
 root(dest<0?'undoRemove':'moved')
 }
 const more=<div className="mo-bar"><h1>{title}</h1><button aria-label="정렬" onClick={to('folderOptions')}><ArrowDownUp size={19}/></button><button aria-label="더보기" onClick={to('quickMenu')}><Ellipsis size={19}/></button></div>
 switch(page){
 case 'collections':return <><Hero label={'저장한 '+kind+' '+groups.flat().length+'개'}>{meta?kind+' 폴더':'내 폴더'}</Hero>{cards}<div className="j-foot"><Next go={()=>{set({folderName:''});go('folderNew')}}>폴더 만들기</Next></div></>
 case 'collection':case 'selectMany':case 'moved':case 'undoRemove':return <>{more}
 {page==='selectMany'?<div className="j-row"><b>{selection.length}개 선택</b><button onClick={()=>set({chosen:selection.length===source.length?[]:source})}>{selection.length===source.length?'전체 해제':'전체 선택'}</button></div>:<div className="j-row"><button onClick={()=>root('collections')}>전체 폴더</button><button disabled={!source.length} onClick={()=>{set({chosen:[]});go('selectMany')}}>선택</button></div>}
 {source.length?content:<div className="j-note">폴더가 비었어요. 다른 폴더에서 항목을 옮겨 보세요.</div>}
 {page==='selectMany'&&<div className="j-foot"><Next go={to('moveTo')} disabled={!selection.length}>다른 폴더로 이동</Next><Next warn go={to('removeMany')} disabled={!selection.length}>선택 삭제</Next></div>}
 {(page==='moved'||page==='undoRemove')&&<div className="mo-toast" role="status"><span>{d.amount??1}개 {page==='moved'?'이동했어요':'삭제했어요'}</span><button onClick={()=>{set({shelves:d.undo||initial,undo:null,chosen:[]});root('collection');notify('이전 상태로 되돌렸어요')}}><Undo2 size={15}/> 되돌리기</button></div>}</>
 case 'quickMenu':case 'folderOptions':case 'viewFormat':{const menu=page==='quickMenu';return <><div inert className="mo-under">{more}{content}</div><div className="mo-overlay"><div role="dialog" aria-label={title+' 설정'} className="mo-sheet"><h2>{menu?title:page==='folderOptions'?'정렬 기준':'보기 방식'}</h2>{menu?<><Line label="이름 변경" Icon={Pencil} go={()=>{set({folderName:title});go('renameFolder')}}/><Line label="보기 방식" Icon={Grid2x2} go={to('viewFormat')}/><Line label="항목 선택" Icon={CheckSquare} go={()=>{set({chosen:[]});root('selectMany')}}/><Line label="전체 비우기" Icon={Trash2} danger go={to('clearFolder')}/></>:page==='folderOptions'?['최근 저장순','오래된 순','이름순'].map((x,i)=><Line label={x} selected={i===sort} key={i} go={()=>{set({sort:i});root('collection')}}/>):['격자','목록'].map((x,i)=><Line key={i} label={x} Icon={i?LayoutList:Grid2x2} selected={grid===(i===0)} go={()=>{set({asGrid:i===0});root('collection')}}/>)}<Next muted go={()=>root('collection')}>닫기</Next></div></div></>}
 case 'folderNew':case 'renameFolder':case 'sameTitle':return <><Hero Icon={FolderPlus}>{edit?'새 이름을 붙여주세요':'폴더 만들기'}</Hero><label className="j-field">폴더 이름<input maxLength={26} value={draft} onChange={e=>set({folderName:e.target.value})} placeholder="이름을 입력하세요"/></label>{page==='sameTitle'&&names.includes(draft.trim())&&<><small className="j-red">같은 이름의 폴더가 있어요.</small><Line label={'추천 · '+draft.trim()+' 2'} go={()=>set({folderName:draft.trim()+' 2'})}/></>}<div className="j-foot"><Next disabled={!draft.trim()} go={()=>{const x=draft.trim();if(names.some((s,i)=>x===s&&(!edit||i!==idx))){set({renaming:edit});go('sameTitle');return}const next=[...names];next[edit?idx:next.length]=x;set({folders:next,shelves:edit?groups:[...groups,[]],folderName:null,renaming:false});root('collections')}}>{edit?'이름 저장':'폴더 추가'}</Next></div></>
 case 'moveTo':return <><Hero Icon={FolderInput} label={selection.length+'개 선택'}>어디에 보관할까요?</Hero>{names.map((x,i)=>i===idx?null:<Line label={x} value={groups[i].length+'개'} key={i} go={()=>apply(i)}/>)}</>
 case 'clearFolder':case 'removeMany':{const all=page==='clearFolder';return <Done Icon={Trash2} title={all?'폴더를 비울까요?':selection.length+'개를 삭제할까요?'} caption="지금 보고 있는 폴더에서만 사라져요."><Next muted go={back}>취소</Next><Next warn go={()=>{if(!all)apply(-1);else{set({shelves:groups.map((x,i)=>i===idx?[]:x),undo:groups,amount:source.length,chosen:[]});root('undoRemove')}}}>삭제</Next></Done>}
 default:return <Done Icon={FolderOpen} title="이 폴더는 비어 있어요" caption="다른 폴더에서 항목을 선택해 옮길 수 있어요."><Next go={to('collections')}>폴더 둘러보기</Next></Done>
 }
}
