import {FlowLink} from '../../account'
import {useAppNav} from '../../AppNav'
import {useLayoutEffect,useState,useRef,type CSSProperties} from 'react'
import {ArrowLeft,ChevronRight,Recycle,ScanLine,CalendarDays,Bell,Bookmark,MapPin,Check,ArrowUpRight,Pencil} from 'lucide-react'
import {MyEntry} from '../../account'
import {Art} from './Art'
import './sortit.css'
import {Sample} from './Art'
export {Art} from './Art'
const steps=["제품 선택","재질 확인","후보 수정","지역별 일정","알림","보관함"]
export const specs=[
 {"id":"sj-sortit-01","title":"초록 렌즈","action":"가상 제품 인식 시작","layout":"병을 감싼 인식 프레임","nav":"인식과 최근 정보","theme":{"bg":"#fafbf0","surface":"#fffffd","ink":"#103e31","muted":"#557068","accent":"#0d6247","onAccent":"#ffffff","line":"#d9e6d9","font":"Pretendard, sans-serif","radius":"22px","gap":"14px","duration":"210ms"},steps},
 {"id":"sj-sortit-02","title":"재료 견본장","action":"제품 견본 직접 고르기","layout":"재질별 색상 카드 도감","nav":"재질 카드와 저장 항목","theme":{"bg":"#fff9f0","surface":"#ffffff","ink":"#302c29","muted":"#755e53","accent":"#9f3c19","onAccent":"#ffffff","line":"#eadfce","font":"Pretendard, sans-serif","radius":"13px","gap":"14px","duration":"210ms"},steps},
 {"id":"sj-sortit-03","title":"수거 달력","action":"다음 배출 일정에서 찾기","layout":"수거차와 일주일 시간표","nav":"일정·알림·재질 인식","theme":{"bg":"#f2f7ff","surface":"#ffffff","ink":"#163572","muted":"#50688c","accent":"#2151b0","onAccent":"#ffffff","line":"#d8e4f5","font":"Pretendard, sans-serif","radius":"18px","gap":"14px","duration":"210ms"},steps}
]
const brands=["초록눈","분리 수첩","우리동네 수거일"]
const titles={"home":"","pick":"제품 선택","result":"재질 인식 결과","change":"재질 수정","place":"지역 선택","guide":"배출 일정","alarm":"알림 설정","saved":"보관함","done":"저장 완료"}
type Page=keyof typeof titles

const products=['생수병','음료 캔','우유 팩','주스병']
const kinds=['페트','금속','종이 팩','유리']
const towns=['초록동','별빛동','온유동']
const days=['월','화','수','목','금','토','일']
const cycle=[[1,2,4,5],[2,5,0,3],[4,0,5,1]]
type Entry={item:number,kind:number,area:number,time:string}
export default function Sortit({variant:v}:{variant:number,os:'ios'|'android',slot:any}){
 const style=Object.fromEntries(Object.entries(specs[v].theme).map(([k,x])=>['--srt-'+k,x])) as CSSProperties
 const [trail,path]=useState<Page[]>(['home']),pg=trail.at(-1)!,ref=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{ref.current?.scrollTo(0,0)},[pg])
 const home=()=>path(['home']),back=()=>path(t=>t.slice(0,-1)),go=(page:Page)=>path(t=>[...t,page]),replace=(page:Page)=>path(['home',page])
 const finish=<button className="srt-alt" onClick={home}>홈으로</button>
 const cancel=<button className="srt-alt" onClick={back}>취소</button>
 const [item,pick]=useState(0),[kind,change]=useState(0),[temp,edit]=useState(0),[area,town]=useState(0)
 const [time,clock]=useState(''),[draft,adjust]=useState('19:00'),[saved,save]=useState<Entry[]>([{item:2,kind:2,area:0,time:'18:30'}])
 const sorted=[0,1,2,3].sort((a,b)=>cycle[area][a]-cycle[area][b])
 const day=(i:number,n:number)=>days[cycle[n][i]]+'요일'
 const zone=<button className="srt-link" onClick={()=>{edit(area);go('place')}}><MapPin size={16}/>{towns[area]}<ChevronRight size={14}/></button>
 useAppNav({visible:pg==='home'||pg==='saved',home:['배출','분리수첩','수거일'][v],onHome:home,
  tabs:[{label:'제품 선택',icon:'scan',go:()=>begin(item)},{label:'보관함',icon:'bookmark',active:pg==='saved',go:()=>replace('saved')}],
  search:{hint:'물건 이름, 재질',items:products.map((p,i)=>({preview:()=><Sample n={i}/>,title:p,detail:kinds[i]+' · '+towns[area]+' '+day(i,area),keywords:['플라스틱 물병 페트병','알루미늄 깡통','우유팩 종이팩','유리병'][i],go:()=>begin(i)}))}})
 const records=<button data-my-record="" onClick={()=>go('saved')} aria-label="보관함"><Bookmark size={21}/></button>
 const header=<header><strong><Recycle/>{brands[v]}</strong>{records}<MyEntry/></header>
 const info=<p className="srt-note">가상 제품·동네·일정이에요. 실제 배출 기준은 관할 기관에 확인하세요.</p>
 const artwork=(i:number)=><span className="srt-sample"><Sample n={i}/></span>
 function begin(i=0){pick(i);change(i);clock('');go('pick')}
 function restore(r:Entry){pick(r.item);change(r.kind);town(r.area);clock(r.time);go('guide')}
 function store(){save([{item,kind,area,time},...saved.filter(r=>r.item!==item||r.area!==area)]);replace('done')}
 const alarm=<button className="srt-line" onClick={()=>{adjust(time||'19:00');go('alarm')}}><Bell size={19}/><span>배출일 알림<small>{time?day(kind,area)+' '+time:'꺼짐'}</small></span><ChevronRight size={16}/></button>
 const summary=<section className="srt-card"><div className="srt-row">{artwork(item)}<span><small>{products[item]} · {kinds[kind]}</small><h2>{towns[area]} · {day(kind,area)}</h2></span></div><small>모의 일정 · {time?time+' 알림':'알림 없음'}</small></section>
 return <div className={'srt-root srt-v'+v} style={style}>
 {pg!=='home'&&<header><button aria-label="뒤로" data-qa="back" onClick={back}><ArrowLeft size={22}/></button><b>{titles[pg]}</b></header>}
 <div ref={ref} className={'srt-page srt-'+pg}>
 {pg==='home'&&<>{header}
 {v===0?<><div className="srt-head"><h1>어디에 버릴까요?</h1>{zone}</div>
 <button className="srt-lens" data-qa="start" onClick={()=>begin()}><Art v={0}/><b><ScanLine size={21}/>재질 인식해 보기</b></button>
 <div className="srt-head"><h2>다른 제품 보기</h2><small>가상 견본</small></div>
 <div className="srt-shelf">{[1,2,3].map(i=><button key={i} onClick={()=>begin(i)}>{artwork(i)}{products[i]}</button>)}</div></>:v===1?
 <><div className="srt-head"><h1>제품으로 찾기</h1>{zone}</div><div className="srt-grid">{products.map((p,i)=><button key={p} data-qa={i===0?'start':undefined} onClick={()=>begin(i)}><b>{p}<ArrowUpRight size={18}/></b>{artwork(i)}<small>{kinds[i]} · {day(i,area)}</small></button>)}</div>
 <button className="srt-alt" onClick={()=>go('saved')}><Bookmark size={18}/>저장한 제품 {saved.length}개</button></>:
 <><section className="srt-truck">{zone}<small>이번 주 첫 수거일</small><h1>{day(sorted[0],area)}</h1><b>{kinds[sorted[0]]} 배출</b><Art v={2}/></section>
 <button className="srt-main" data-qa="start" onClick={()=>begin()}><ScanLine size={19}/>제품 재질 확인하기</button>
 <div className="srt-head"><h2>주간 수거 달력</h2><CalendarDays size={19}/></div>
 <div className="srt-group">{sorted.map(i=><button className="srt-line" key={i} onClick={()=>begin(i)}><em>{days[cycle[area][i]]}</em><span>{kinds[i]}</span><small>{products[i]}</small><ChevronRight size={16}/></button>)}</div></>}
 {info}</>}
 {pg==='pick'&&<><h1>살펴볼 제품을 골라요.</h1><div className="srt-front"><ScanLine size={25}/>{artwork(item)}<b>{products[item]}</b></div>
 <div className="srt-opts">{products.map((p,i)=><button key={p} aria-pressed={item===i} onClick={()=>{pick(i);change(i)}}>{p}</button>)}</div>
 <p className="srt-note">카메라를 켜지 않고 미리 정해진 결과를 보여줘요.</p><button className="srt-main" onClick={()=>go('result')}>가상 인식 시작</button>{cancel}</>}
 {pg==='result'&&<><div className="srt-front">{artwork(item)}<small>{products[item]} · 가상 인식</small><h1>{kinds[kind]}</h1></div>
 <p>표시된 재질이 다르면 다른 후보를 선택하세요.</p><button className="srt-alt" onClick={()=>{edit(kind);go('change')}}><Pencil size={16}/>재질 수정</button>
 <button className="srt-main" onClick={()=>go('guide')}>배출 일정 확인</button>{info}</>}
 {(pg==='change'||pg==='place')&&<><h1>{pg==='change'?'재질을 선택하세요.':'지역을 선택하세요.'}</h1><div className="srt-group">{(pg==='place'?towns:kinds).map((k,i)=><button key={k} className="srt-line" aria-pressed={temp===i} onClick={()=>edit(i)}><span>{k}</span>{temp===i&&<Check size={18}/>}</button>)}</div>
 {info}<button className="srt-main" onClick={()=>{if(pg==='place')town(temp);else change(temp);back()}}>선택 적용</button>{cancel}</>}
 {pg==='guide'&&<><h1>배출 일정</h1>{summary}
 <div className="srt-group"><button className="srt-line" onClick={()=>{edit(area);go('place')}}><MapPin size={18}/><span>지역 변경</span>{towns[area]}<ChevronRight size={16}/></button>{alarm}</div>
 <FlowLink to="routeType" label="수거함 가는 길" subject={towns[area]+' '+kinds[kind]+' 수거함'}/>
 {info}<button className="srt-main" onClick={store}>보관함에 저장</button>{finish}</>}
 {pg==='alarm'&&<><h1>몇 시에 알려 드릴까요?</h1><label className="srt-card">매주 {day(kind,area)} <input aria-label="알림 시각" type="time" value={draft} onChange={e=>adjust(e.target.value)}/></label>
 <p>실제 기기 알림은 울리지 않아요. 보관함에 저장하면 이 화면에서 설정을 다시 볼 수 있어요.</p>
 <FlowLink to="permissions" label="알림 권한 확인"/>
 <button className="srt-main" disabled={!draft} onClick={()=>{clock(draft);back()}}>시각 적용</button><button className="srt-alt" onClick={()=>{clock('');back()}}>알림 끄기</button>{cancel}</>}
 {pg==='done'&&<><Check size={42}/><h1>보관함에 저장했어요.</h1>{summary}{finish}</>}
 {pg==='saved'&&<><h1>저장한 제품 {saved.length}개</h1>
 {saved.map((r,i)=><div key={i} className="srt-group"><button className="srt-line" onClick={()=>restore(r)}>{artwork(r.item)}<span>{products[r.item]} · {kinds[r.kind]}<small>{towns[r.area]} · {day(r.kind,r.area)} {r.time}</small></span><ChevronRight size={16}/></button>
 <button className="srt-line" onClick={()=>save(saved.filter((_,index)=>index!==i))}>보관함에서 삭제</button></div>)}
 {!saved.length&&<button className="srt-main" onClick={()=>begin()}>새 제품 확인</button>}{info}{finish}</>}
 </div></div>
}
