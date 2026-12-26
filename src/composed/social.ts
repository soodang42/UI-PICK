import {useSyncExternalStore} from 'react'
import type {Kind} from './schema'
import type {Log} from './logs'
import type {Rows} from './records'
// Talking to people: messengers, photo feeds, boards and local groups. They
// open on what others said, not on a form for one's own notes.
export const socialModes=['talk','feed','board','meet'] as const
export type SocialMode=typeof socialModes[number]
export const isSocial=(mode?:string):mode is SocialMode=>socialModes.includes(mode as SocialMode)
type Three=[string,string,string]
const make=(mode:SocialMode,noun:string,kinds:Kind[],examples:Three,columns:[string,Three][],more:Pick<Log,'topics'|'lines'|'friends'>):Log=>({mode,noun,types:[32,30],scene:'desk',kinds,examples:[...examples],...more,
 measured:{label:'이번 주 새 글',items:['월|4개','화|7개','수|5개','목|9개','금|6개','토|8개'],summary:['오늘|8개','이번 주|39개','함께하는 사람|24명']},
 rows:{exact:true,columns:columns.map(([name,values])=>({name,values,badge:false})),details:[0,1,2].map(i=>columns.map(([,v])=>v[i]).join(' · ')),states:[]} as Rows})
const friends=['민지|접속 중','지우|접속 중','도윤|10분 전','서아|어제']
// The app itself has to be one of these; a planner that also has a chat is not.
export const about=(cue:string,text:string)=>new RegExp(`(?:${cue})[가-힣]{0,2}(?:\\s*(?:하는|할\\s*수\\s*있는|만드는|찾는|찾기|올리는))?\\s*(?:앱|어플|서비스|플랫폼)`,'i').test(text)||new RegExp(`(?:${cue})(?:[^.]{0,16}(?:앱|어플))?\\s*$`,'i').test(text)||text.replace(/\s*(?:앱|어플).*$/,'').length<14&&new RegExp(cue,'i').test(text)
const other=/예약|예매|쇼핑|중고|거래|판매|상담|고객|챗봇|\bAI\b|인공지능|투표|설문|통계|그래프|가계부|정산|회비|출석|명단|캠|화상|영상|타이머|기록|일지|일정|달력|지도|퀴즈|게임|주식|뉴스|관리/i
export function socialFor(text:string):Log|undefined{
 if(other.test(text))return
 if(about('채팅|메신저|단톡방?|대화방',text))return make('talk','대화',['list','chat','people','search'],['디자인 팀','주말 산책 모임','지우'],
  [['마지막 말',['회의 자료 올려 뒀어요','토요일 10시에 만나요!','사진 잘 받았어']],['시간',['오전 9:41','어제','월요일']],['새 글',['안 읽음 3','안 읽음 1','모두 읽음']]],{lines:['민지|오늘 시간 괜찮아요?','나|네, 괜찮아요!'],friends})
 if(about('커뮤니티|에브리타임|게시판|자유\\s*게시|포럼',text))return make('board','글',['list','choice','chat','field','search'],['자취방 곰팡이, 이렇게 없앴어요','퇴근하고 할 만한 취미 있을까요?','우리 동네 붕어빵 지도'],
  [['주제',['생활','질문','동네']],['좋아요',['좋아요 128','좋아요 86','좋아요 64']],['댓글',['댓글 32','댓글 45','댓글 18']]],{topics:['전체','생활','질문','동네'],lines:['도윤|좋은 글 고마워요!','서아|저도 궁금했어요.']})
 if(about('SNS|소셜(?:\\s*미디어)?|인스타그램?|사진\\s*공유|일상\\s*공유|피드',text))return make('feed','게시물',['cards','people','chat','field','search'],['바다 앞에서 보낸 주말','오늘 구운 소금빵','한옥에서 맞은 아침'],
  [['올린 사람',['지우','도윤','서아']],['좋아요',['좋아요 128','좋아요 86','좋아요 204']],['댓글',['댓글 12','댓글 9','댓글 31']]],{lines:['민지|분위기 정말 좋다!','하린|나도 가 보고 싶어.'],friends})
 if(about('동네\\s*모임|소모임|동호회|취미\\s*모임|번개\\s*모임|모임',text)&&!/통장/.test(text))return make('meet','모임',['list','choice','chat','field','search'],['한강 저녁 달리기','주말 보드게임','같이 읽는 소설'],
  [['종류',['운동','취미','독서']],['때',['토요일 오후 7:00','일요일 오후 2:00','수요일 오후 8:00']],['인원',['6/8명','4/6명','5/10명']]],{topics:['전체','운동','취미','독서'],lines:['민지|처음 오시는 분도 편하게 오세요!','도윤|저는 10분 먼저 가 있을게요.']})
}
// What was said while trying a draft. Gone after a reload, like all entries.
export type Said={who:string;text:string}
const said=new Map<string,Said[]>(),listeners=new Set<()=>void>(),none:Said[]=[]
export const say=(session:string,key:number,line:Said)=>{const k=session+'/'+key;said.set(k,[...(said.get(k)||none),line].slice(-40));listeners.forEach(f=>f())}
export const saidIn=(session:string,key:number)=>said.get(session+'/'+key)||none
const listen=(f:()=>void)=>{listeners.add(f);return ()=>{listeners.delete(f)}}
export const useSaid=(session:string,key:number)=>useSyncExternalStore(listen,()=>saidIn(session,key),()=>none)
// Changes whenever anything is said, for lists that show the last line.
export const useAnySaid=(session:string)=>useSyncExternalStore(listen,()=>[...said].filter(([k])=>k.startsWith(session+'/')).reduce((n,[,l])=>n+l.length,0),()=>0)
