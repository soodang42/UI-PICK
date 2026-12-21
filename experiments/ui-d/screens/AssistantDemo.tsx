import {Bot,ChevronRight,History,Paperclip,FileText,FileCheck2,ArrowUp,PenLine,CalendarCheck2,Clock3,Square,CornerDownLeft,X,RotateCw,ThumbsUp,ThumbsDown,CircleAlert,Trash2,AlignLeft,Hash,NotebookPen,Check,Plus} from 'lucide-react'
import {Hero,Line,Done,Next,type PageProps} from './Journeys'
import './assistant-demo.css'
const examples=['오늘 할 일만 뽑아 줘','중요한 내용 세 줄로 정리해 줘','팀원에게 보낼 문장으로 바꿔 줘']
const files=['금요일 모임 준비','독서 모임 공지','공동 작업 일정']
const content=[
 ['모임은 금요일 오후 4시예요.','서연은 오늘까지 작업실을 예약해요.','준호는 목요일까지 재료를 준비해요.'],
 ['우리가 고른 책은 바닷가의 하루예요.','인상 깊은 문장을 오늘 한 줄 적어요.','토요일 오후 2시에 도서관 앞에서 만나요.'],
 ['수요일 오전에 첫 화면을 검토해요.','오늘은 시안 3개를 공유해요.','수정 의견은 목요일까지 받아요.']
]
const styles=['체크리스트','세 줄 요약','짧은 메시지']
export function AssistantDemo({brand,Icon,v,page,data:d,set,go,root,close,back,notify}:PageProps){
 const cursor=d.doc??0,doc=files[cursor],prompt=d.prompt??(page==='promptText'?'':examples[0]),type=d.format||0,notes=content[cursor],flags=d.checked||[],to=(k:string)=>()=>go(k)
 const answer=type===0&&d.today!==false?[notes[1]]:notes
 const text=type===2?'다들 확인 부탁해요! '+notes.join(' '):answer.join('\n')
 const ask=(n:number)=>{set({prompt:examples[n],format:n,checked:[]});go('promptText')}
 const sample=<small className="as-sample">시연용 대화 · 외부로 전송되지 않아요</small>
 const result=<div className="as-result"><b><Bot size={20}/>{styles[type]}</b>
 {type===2?<p>{text}</p>:answer.map((x,i)=>type===0?<button aria-pressed={flags.includes(i)} key={i} onClick={()=>set({checked:flags.includes(i)?flags.filter((n:number)=>i!==n):[...flags,i]})}><i>{flags.includes(i)&&<Check size={13}/>}</i>{x}</button>:<div className="as-line" key={i}><small>0{i+1}</small>{x}</div>)}
 {d.saved&&<small><FileCheck2 size={15}/> 지난 대화에 저장했어요</small>}</div>
 const submitted=<div className="as-ask"><small><Paperclip size={13}/> {doc}</small><p>{prompt||examples[0]}</p></div>
 const docs=<Line Icon={FileText} label={doc} desc="첨부한 문서 · 예시" go={to('includeFile')}/>
 const submit=()=>{const idx=/팀원|메시지|문자/.test(prompt)?2:/요약|줄|정리/.test(prompt)?1:0;set({format:idx,today:true,checked:[],saved:false});go('clarify')}
 const list=<div className="as-list">{examples.map((x,n)=>{const M=[CalendarCheck2,AlignLeft,PenLine][n];return <button key={x} onClick={()=>ask(n)}><M size={20}/><span>{x}</span><ChevronRight size={18}/></button>})}</div>
 switch(page){
 case 'assist':return <><div className="j-row"><b>{brand} 도우미</b><button onClick={to('historyList')} aria-label="지난 대화"><History size={20}/></button></div><div className="as-top"><div className="as-mark"><i/><i/><i/><Icon size={32}/></div><h1>{v===1?'기록을 정리하는\n가장 쉬운 방법':'문서에서 무엇을\n찾아볼까요?'}</h1></div>
 {v===2&&docs}{list}<div className="j-foot"><Next go={to('promptText')}>직접 질문하기</Next>{sample}</div></>
 case 'promptText':return <><Hero label="문서 도우미">어떻게 정리할까요?</Hero>{docs}
 <label className="j-field">요청 내용<textarea rows={4} placeholder="할 일, 요약, 공유 문장 중 요청해 보세요." value={prompt} onChange={e=>set({prompt:e.target.value})}/></label>
 {list}<div className="j-foot">{sample}<Next disabled={!prompt.trim()} go={submit}>요청 확인</Next></div></>
 case 'includeFile':return <><Hero Icon={Paperclip}>참고할 문서</Hero><div className="j-card">{files.map((x,n)=><Line key={n} Icon={FileText} label={x} selected={cursor===n} go={()=>set({doc:n})}/>)}</div><div className="as-result">{notes.map(x=><p key={x}>{x}</p>)}</div><Next go={back}>이 문서로 선택</Next></>
 case 'clarify':return <>{submitted}<Hero Icon={Bot} caption="원하는 형태를 고르거나 그대로 요청해 주세요.">답변을 어떻게 보여드릴까요?</Hero><Line label={styles[type]} Icon={NotebookPen} go={to('replyStyle')}/>{type===0&&<Line label="오늘 할 일만 보기" selected={d.today!==false} go={()=>set({today:d.today===false})}/>}<div className="j-foot">{sample}<Next go={to('thinking')}>정리 시작</Next></div></>
 case 'thinking':return <>{submitted}<div className="as-result"><b><Bot size={20}/> 답변 준비 중</b><div className="as-loading"><i/><i/><i/></div><small>예시 문서를 확인하고 있어요</small></div><div className="j-foot"><Next go={to('suggestion')}>완성된 응답 보기</Next><Next muted go={to('stopReply')}><Square size={14}/> 응답 중단</Next></div></>
 case 'stopReply':return <Done Icon={Square} title="응답을 멈췄어요" caption="작성한 질문과 첨부 문서는 그대로 남아 있어요."><Next go={()=>root('thinking')}>다시 시작</Next><Next muted go={to('revision')}>질문 고치기</Next></Done>
 case 'suggestion':return <>{submitted}{result}<div className="as-actions"><button aria-label="도움이 됐어요" aria-pressed={d.vote===1} onClick={()=>set({vote:d.vote===1?0:1})}><ThumbsUp size={16}/></button><button aria-label="아쉬워요" aria-pressed={d.vote===2} onClick={()=>set({vote:d.vote===2?0:2})}><ThumbsDown size={16}/></button><button onClick={to('revision')}><RotateCw size={16}/> 다시 작성</button></div><div className="j-foot">{sample}<Next go={()=>{set({saved:true,lastQ:{prompt,cursor,type,today:d.today}});root('historyList')}}>대화에 저장</Next><Next muted go={to('replyStyle')}>답변 형식 바꾸기</Next></div></>
 case 'revision':return <><Hero Icon={PenLine}>무엇을 바꿀까요?</Hero><label className="j-field">처음 요청<textarea rows={4} value={prompt} onChange={e=>set({prompt:e.target.value})}/></label><Line label={styles[type]} go={to('replyStyle')}/><div className="j-foot"><Next go={submit} disabled={!prompt.trim()}>다시 요청</Next><Next muted go={to('assistantError')}>응답 실패 체험</Next></div></>
 case 'replyStyle':return <><Hero>보기 좋은 형태를 골라주세요</Hero><div className="as-formats">{styles.map((x,i)=><button key={x} aria-pressed={i===type} onClick={()=>set({format:i,checked:[]})}><b>{x}</b><span>{[i===0?'☐  '+notes[1]:i===1?'01   '+notes[0]:'확인 부탁해요! '+notes[0]]}</span></button>)}</div><div className="j-foot"><Next go={back}>형식 적용</Next></div></>
 case 'assistantError':return <Done Icon={CircleAlert} title="끝까지 받지 못했어요" caption="첨부한 문서는 다시 고르지 않아도 돼요."><Next go={()=>root('thinking')}>같은 요청 다시 보내기</Next><Next muted go={to('revision')}>질문 수정</Next></Done>
 case 'historyList':return <><Hero Icon={History}>지난 대화</Hero>{d.lastQ!==null?<><Line label={d.lastQ?.prompt||examples[0]} desc={files[d.lastQ?.cursor||0]} Icon={FileText} go={()=>{set({prompt:d.lastQ?.prompt||examples[0],doc:d.lastQ?.cursor||0,format:d.lastQ?.type||0,today:d.lastQ?.today});go('suggestion')}}/><Line danger Icon={Trash2} label="대화 삭제" go={to('discardChat')}/></>:<p className="j-note">아직 저장한 대화가 없어요.</p>}<Next go={()=>{set({prompt:'',saved:false,checked:[],vote:0});root('assist')}}>새 대화</Next></>
 default:return <Done Icon={Trash2} title="대화를 지울까요?" caption="연결된 원본 문서는 그대로 남아요."><Next warn go={()=>{set({lastQ:null,saved:false});root('historyList')}}>대화 삭제</Next><Next muted go={back}>돌아가기</Next></Done>
 }
}
