import {blend,contrast as toneOn,compositionCard} from './composed/colors'
import type { Project, Kind } from './types'
import pet from './assets/pet.webp'
import study from './assets/study.webp'
import book from './assets/book.webp'
import cursor from './assets/cursor.webp'
export const art=(k:Kind)=>({pet,study,book,cafe:cursor,other:cursor})[k]
type Theme={name:string;ko:string;desc:string;color:string;base:string;radius:number;ink?:string;card?:string;soft?:string;dark?:boolean;lightAccent?:string}
export const styles:Theme[]=[
 {name:'Minimal',color:'#315eff',base:'#ffffff',radius:13,ko:'미니멀',desc:'여백과 선으로 정돈한 화면'},
 {name:'Modern Dark',color:'#7662ff',base:'#14151e',radius:17,ko:'모던 다크',desc:'깊은 배경과 선명한 포인트',dark:true},
 {name:'Glassmorphism',color:'#356be3',base:'#dfeeff',radius:21,ko:'글래스모피즘',desc:'맑은 유리처럼 겹친 레이어'},
 {name:'Neumorphism',color:'#38727f',base:'#e7edf2',radius:24,ko:'뉴모피즘',desc:'폭신하게 눌리는 입체감'},
 {name:'Bento Grid',color:'#151d2e',base:'#f2f3f5',radius:18,ko:'벤토 그리드',desc:'블록으로 나눈 정보와 행동'},
 {name:'Pastel',color:'#be4a64',base:'#fff6ef',radius:26,ko:'파스텔',desc:'포근한 색과 둥근 모서리'},
 {name:'Retro Pixel',color:'#2140a3',base:'#fff4cb',radius:1,ko:'레트로 픽셀',desc:'선명한 윤곽과 픽셀 그림자'},
 {name:'Illustration',color:'#146950',base:'#f5f9eb',radius:12,ko:'일러스트',desc:'그림이 중심이 되는 구성'},
 {name:'Editorial',color:'#9d392d',base:'#fffdf8',radius:3,ko:'에디토리얼',desc:'사진과 제목이 돋보이는 잡지형 구성'},
 {name:'Neo Brutalism',color:'#f46431',base:'#fff9ef',radius:8,ko:'뉴브루탈리즘',desc:'명확한 윤곽과 큼직한 버튼'},
 {name:'Monochrome',color:'#212121',base:'#fff',radius:6,ko:'모노크롬',desc:'흑백과 명도 차이로 구분하는 정보'},
 {name:'Natural',color:'#516d3f',base:'#f7f6ef',radius:22,ko:'내추럴',desc:'차분한 자연색과 부드러운 형태'},
 {name:'Luxury',ko:'럭셔리',desc:'금박 아치와 클래식한 명조체',color:'#e3c388',base:'#161b2a',ink:'#fcf2db',card:'#222a3c',soft:'#30384d',radius:3,dark:true,lightAccent:'#89642b'},
 {name:'Sport',ko:'스포츠',desc:'비스듬히 뻗은 라인과 라임 컬러',color:'#c4fc3e',base:'#151719',ink:'#fafbf8',card:'#272a2e',soft:'#32373a',radius:5,dark:true,lightAccent:'#487502'},
 {name:'Diary',ko:'다이어리',desc:'줄 노트에 붙인 즉석 사진 한 장',color:'#365eaa',base:'#fffdf5',ink:'#263b64',card:'#ffffff',soft:'#ecf0fb',radius:8},
 {name:'City Pop',ko:'시티팝',desc:'석양과 네온이 물든 밤하늘',color:'#ff92cb',base:'#20194b',ink:'#fff4ff',card:'#36265e',soft:'#553780',radius:17,dark:true,lightAccent:'#ab287c'},
 {name:'Boarding Pass',ko:'보딩패스',desc:'점선과 바코드가 있는 항공권',color:'#0065d6',base:'#dceffa',ink:'#0a294e',card:'#ffffff',soft:'#bee9fe',radius:13},
 {name:'Blueprint',ko:'블루프린트',desc:'설계도 위의 얇은 선과 정밀한 눈금',color:'#93f8ff',base:'#123da4',ink:'#f0faff',card:'#194cb9',soft:'#1d57b8',radius:3,dark:true,lightAccent:'#1554b8'},
 {name:'Diner',ko:'레트로 다이너',desc:'체커보드와 체리색 간판',color:'#be2136',base:'#fff4d3',ink:'#631d27',card:'#fffcef',soft:'#bde6df',radius:22},
 {name:'Newsprint',ko:'뉴스페이퍼',desc:'활판 인쇄처럼 선명한 신문 지면',color:'#2c2a27',base:'#f2eee4',ink:'#191816',card:'#fffdf9',soft:'#ded9c9',radius:0},
 {name:'Jelly',ko:'젤리',desc:'입체적인 버블과 투명한 광택',color:'#8733d7',base:'#fff2ff',ink:'#462070',card:'#ffffff',soft:'#efd8ff',radius:29},
 {name:'Botanical',ko:'보태니컬',desc:'온실을 닮은 잎사귀와 깊은 녹색',color:'#bce0a0',base:'#0e372d',ink:'#fffae9',card:'#174637',soft:'#21533e',radius:20,dark:true,lightAccent:'#17604c'},
 {name:'Terminal',ko:'터미널',desc:'검은 콘솔과 초록색 명령 프롬프트',color:'#5ff3a6',base:'#0c1411',ink:'#bcffdc',card:'#11241c',soft:'#143426',radius:1,dark:true,lightAccent:'#04733d'},
 {name:'High Contrast',ko:'고대비',desc:'노랑과 검정으로 강조한 큰 글씨',color:'#ffdf00',base:'#030303',ink:'#ffffff',card:'#111111',soft:'#282828',radius:10,dark:true,lightAccent:'#242424'}
]
export function setLook(p:Project,name:string,shape=name):Project{
 const s=styles.find(x=>x.name===name) || styles[0]
 return {...p,design:{palette:s.name,shape,accent:s.color,dark:!!s.dark}}
}
export function palette(p:Project){
 const v=basePalette(p)
 const bg=p.design.canvas
 if(!bg||!/^#[0-9a-f]{6}$/i.test(bg))return v
 const home=p.composed?.design.variants[p.composed.index]
 if(!home||!/^#[0-9a-f]{6}$/i.test(v.accent))return {...v,bg}
 const tones=bg===home.bg&&v.accent===home.accent?home.tones:undefined
 return {...v,bg,ink:toneOn(bg,home.ink),card:compositionCard(bg,tones?.surface),soft:blend(bg,v.accent,.115)}
}
function basePalette(p:Project){
 const {shape,palette,accent,dark}=p.design
 const scheme=styles.find(x=>x.name===palette) || styles[0]
 const radius=p.design.radius ?? styles.find(x=>x.name===shape)?.radius ?? 13
 if(scheme.ink&&scheme.card&&scheme.soft){
  if(!!scheme.dark===dark)return {bg:scheme.base,ink:scheme.ink,card:scheme.card,soft:scheme.soft,accent,radius}
  return {bg:dark?'#161823':'#f5f7fc',ink:dark?'#fcfcff':'#161c2e',card:dark?'#252837':'#fff',soft:dark?'#343a52':'#e4ecf4',accent,radius}
 }
 const soft=dark?'#30334c':({Minimal:'#eaf1ff','Modern Dark':'#eae7ff',Glassmorphism:'#ffffff85',Neumorphism:'#e7edf2','Bento Grid':'#deeb9c',Pastel:'#ffe2de','Retro Pixel':'#fdd05f',Illustration:'#d6edbc',Editorial:'#f9e8dc','Neo Brutalism':'#f2e345',Monochrome:'#e5e5e5',Natural:'#e0e9d1'}[scheme.name]||'#e9efff')
 return {bg:dark?'#161823':palette==='Modern Dark'?'#f6f6ff':scheme.base,ink:dark?'#fcfcff':'#202538',card:dark?'#252837':palette==='Neumorphism'?scheme.base:'#fff',accent,soft,radius}
}
export const uxName={modal:'중앙 모달',sheet:'바텀시트',toast:'실행 취소 토스트',page:'확인 화면'}

function luminance(input:string){
 const hex=input.length===4?input.replace(/[^#]/g,v=>v+v):input
 const c=hex.match(/[a-f\d]{2}/gi)?.map(s=>parseInt(s,16)/255).map(v=>v<.04?v/12.92:Math.pow((v+.055)/1.055,2.4))
 return c?.length===3?c[0]*.2126+c[1]*.7152+c[2]*.0722:0
}
export function ratio(a:string,b:string){
 const x=luminance(a),y=luminance(b)
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
export function contrast(bg:string){
 return ratio('#ffffff',bg)>=4.5?'#ffffff':ratio('#111827',bg)>=4.5?'#111827':'#000000'
}

