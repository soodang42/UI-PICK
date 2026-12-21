export const paths=[
 {id:'east',title:'광장 지름길',lift:'A',rise:3,meters:430,minutes:8,closed:true,steps:['중앙 대합실에서 동쪽 출구로','A 엘리베이터 점검 중','광장길에서 직진']},
 {id:'north',title:'북문 우회로',lift:'B',rise:4,meters:610,minutes:11,closed:false,steps:['개찰구에서 북쪽 통로로','B 엘리베이터로 지상 이동','북문 횡단보도 건너기']},
 {id:'park',title:'공원 산책길',lift:'',rise:2,meters:840,minutes:15,closed:false,steps:['대합실에서 지하 연결로로','서쪽 경사로에서 지상 이동','공원 산책로 따라가기']},
]
export const stops=['해솔도서관','하늘 미술관','북쪽 광장']
export const facts=(i:number,stop:number)=>({...paths[i],minutes:paths[i].minutes+[0,2,4][stop],meters:paths[i].meters+[0,110,180][stop]})
export type Filter={limit:number;lift:'any'|'only'|'avoid';stop:number}
export const defaults:Filter={limit:4,lift:'any',stop:0}
export const reason=(i:number,f:Filter)=>{
 const b=paths[i]
 if(b.closed)return 'A 엘리베이터 점검 중'
 if(b.rise>f.limit)return '최대 경사 '+f.limit+'% 초과'
 if(f.lift==='only'&&!b.lift)return '엘리베이터 없음'
 if(f.lift==='avoid'&&b.lift)return '엘리베이터 이용 필요'
 return ''
}
export const filters=[{id:'any',label:'상관없음'},{id:'only',label:'꼭 이용'},{id:'avoid',label:'피하기'}]
export const usable=(f:Filter)=>paths.map((_,i)=>i).filter(i=>!reason(i,f))
const common={gap:'16px',font:'Pretendard, sans-serif',duration:'200ms'}
export const specs=[
 {id:'sj-route-01',title:'밤길 지도',action:'지도의 경로를 눌러 우회 길 찾기',layout:'길과 접근 시설을 겹쳐 보는 야간 지도',nav:'지도 위 경로 선택과 경로 서랍',
 theme:{...common,bg:'#112329',surface:'#1C353B',ink:'#FBFFFD',muted:'#B4C9CD',line:'#324E56',accent:'#CBF979',onAccent:'#192C13',radius:'17px'},
 steps:['경로 선택','이동 조건','우회로 비교','구간 확인','경로 저장']},
 {id:'sj-route-02',title:'기울기 수첩',action:'경사 그래프로 쉬운 경로 비교',layout:'최대 경사 수치와 고도 곡선',nav:'최대 경사 조절과 비교 목록',
 theme:{...common,bg:'#FCFCF9',surface:'#F1F1EC',ink:'#1C2324',muted:'#626761',line:'#E0E2D9',accent:'#2E50D9',onAccent:'#FFFFFF',radius:'13px'},
 steps:['경사 설정','경로 선택','승강기 조건','우회 경로 저장']},
 {id:'sj-route-03',title:'역 안내판',action:'운행하는 엘리베이터부터 선택',layout:'교통 표지와 승강장 단면도',nav:'시설 선택과 우회 길 안내',
 theme:{...common,bg:'#FFDB58',surface:'#FFF4C5',ink:'#182441',muted:'#554F34',line:'#CEAA44',accent:'#132142',onAccent:'#FFFFFF',radius:'10px'},
 steps:['엘리베이터 상태','정상 시설 선택','조건 조정','우회 경로 저장']},
]
