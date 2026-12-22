import {useRef,useState} from 'react'
import {Download,ArrowDownToLine,Smartphone,CodeXml,Figma,FileCode2,LoaderCircle,Check} from 'lucide-react'
import {Phone} from '../Phone'
import {Dialog} from '../Home'
import type {Project} from '../types'
import {appBundle,appData} from './package'
import {zip} from './zip'
import {androidFiles} from './android'
import {figmaFiles,prepareFigmaImages} from './figma'
import './transfer.css'

const kinds=[
 {id:'figma',title:'Figma 레이어',detail:'화면별 SVG와 편집용 플러그인',Icon:Figma,help:'ZIP을 풀고 Figma 데스크톱에서 플러그인 개발 메뉴의 manifest.json 가져오기를 선택하세요. 플러그인을 실행하면 화면이 프레임과 레이어로 생성돼요. SVG만 끌어 넣어도 돼요.'},
 {id:'android',title:'Android 프로젝트',detail:'APK 빌드 도구와 앱 소스',Icon:Smartphone,help:'압축을 푼 뒤 Android Studio에서 프로젝트를 열거나 SDK와 JDK가 설치된 Windows에서 BUILD-APK.cmd를 실행하세요. 테스트용 APK를 만들 수 있어요.'},
 {id:'code',title:'앱 화면 코드',detail:'HTML · CSS · JavaScript',Icon:CodeXml,help:'압축을 풀고 index.html을 열면 동작을 확인할 수 있어요. screens.js에서 화면별 문구와 연결을 수정하고 app.css에서 스타일을 바꿔 보세요.'},
 {id:'preview',title:'실행 파일',detail:'브라우저에서 여는 단일 HTML',Icon:FileCode2,help:'다운로드한 HTML을 Chrome에서 열면 앱을 바로 체험할 수 있어요. 편집기와 AI 연결은 포함되지 않아요.'}
] as const
type Kind=typeof kinds[number]['id']

function save(name:string,blob:Blob){
 const url=URL.createObjectURL(blob),link=document.createElement('a')
 link.download=name;link.href=url;document.body.append(link);link.click();link.remove()
 window.setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function AppTransfer({project}:{project:Project}){
 const [open,setOpen]=useState(false)
 const [mode,setMode]=useState<Kind>('figma')
 const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('')
 const area=useRef<HTMLDivElement>(null)
 const kind=kinds.find(k=>k.id===mode)!
 function select(k:Kind){setMode(k);setDone(false);setError('')}
 async function generate(){
  if(busy)return
  setBusy(true);setError('');setDone(false)
  try{
   await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
   const data=appData(project)
   const name=(data.name.replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,56)||'UI-PICK')+'-'+mode
   if(mode==='figma'){
    if(!area.current)return
    await document.fonts.ready
    const nodes=Array.from(area.current.querySelectorAll<HTMLElement>(':scope > div > .ph-frame'))
    if(!nodes.length||nodes.length!==project.screens.length)throw Error('앱 화면을 읽을 수 없어요. 다시 시도해 주세요.')
    await prepareFigmaImages(nodes)
    const files=figmaFiles(data.name,nodes.map((node,i)=>({node,name:data.screens[i].name})))
    save(name+'.zip',zip(files))
   }else{
    const app=appBundle(mode==='android'?{...data,device:'Android'}:data)
    if(mode==='preview')save(name+'.html',new Blob([app.html],{type:'text/html;charset=utf-8'}))
    else save(name+'.zip',zip(mode==='android'?androidFiles(data.name,app.html):app.code))
   }
   setDone(true)
  }catch(err){
   console.error('내보내기 오류',err)
   setError('파일을 만들지 못했어요. 창을 다시 열어 시도해 주세요.')
  }finally{setBusy(false)}
 }
 return <>
  <button className="btn primary app-transfer" onClick={()=>{select('figma');setOpen(true)}}><Download size={16}/>Figma · 앱 코드</button>
  {open&&<Dialog title="앱 디자인 내보내기" width={565} close={()=>{if(!busy)setOpen(false)}}>
   <div className="transfer-pane">
    <header><b>{project.name}</b><span>앱 화면 {project.screens.length}개</span></header>
    <div className="transfer-modes">{kinds.map(({id,title,detail,Icon})=>
     <button disabled={busy} key={id} aria-pressed={mode===id} onClick={()=>select(id)}>
      <Icon size={20}/><strong>{title}</strong><small>{detail}</small>
     </button>)}</div>
    <p>{kind.help}</p>
    <small>{mode==='figma'?'글꼴과 효과는 Figma에서 조금 달라질 수 있어요.':'화면과 조작을 체험하는 시제품이에요. 로그인, 결제, 통화용 서버는 포함되지 않아요.'} 화면에 표시한 개인정보와 이미지는 공유 전에 확인하세요.</small>
    {error&&<p role="alert">{error}</p>}
    <button className="btn primary" disabled={busy} onClick={generate}>
     {busy?<LoaderCircle className="transfer-spin" size={17}/>:done?<Check size={17}/>:<ArrowDownToLine size={17}/>}
     {busy?'파일 준비 중':done?'다시 다운로드':kind.title+' 다운로드'}
    </button>
    {busy&&mode==='figma'&&<div aria-hidden inert className="transfer-render" ref={area}>{(()=>{
     const p=appData(project)
     return p.screens.map(s=><div key={s.id}><Phone p={p} screen={s}/></div>)
    })()}</div>}
   </div>
  </Dialog>}
 </>
}
