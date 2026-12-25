import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {Check,ChevronLeft,ChevronRight,CodeXml,Download,FileArchive,FileText,Figma,Globe2,Layers,LoaderCircle,Monitor,PanelsTopLeft,Smartphone,VectorSquare} from 'lucide-react'
import {safeName,saveFile,zip} from './archive'
import {DesignView,pagesOf,prepareView,type DesignPage} from './design'
import {readScene} from './scene'
import {figmaFiles} from './figmaPlugin'
import {toSVG} from './vector'
import {codeFile} from './source'
import {appBundle,appData} from './package'
import {zip as plainZip} from './zip'
import {androidFiles} from './android'
import type {Project} from '../types'
import './deliver.css'

const destinations=[
  {key:'code',icon:CodeXml,label:'코드'},
  {key:'figma',icon:Figma,label:'Figma'},
  {key:'android',icon:Smartphone,label:'Android'},
  {key:'brief',icon:FileText,label:'개발 지시서 · 백업'}
] as const
export type Destination=typeof destinations[number]['key']
export function ExportTabs({value,change}:{value:Destination;change:(v:Destination)=>void}){
  return <div className="deliver-tabs" role="group" aria-label="내보내기 종류">
    {destinations.map(d=><button key={d.key} aria-pressed={d.key===value} onClick={()=>change(d.key)}><d.icon size={17}/>{d.label}</button>)}
  </div>
}

const formats={
  html:{title:'바로 실행하는 HTML',detail:'앱처럼 버튼과 부품이 실제로 작동해요.',icon:Globe2},
  source:{title:'개발용 소스 ZIP',detail:'HTML, CSS, JavaScript와 이미지 파일을 나눠요.',icon:FileArchive},
  plugin:{title:'편집 가능한 레이어 ZIP',detail:'화면별 프레임 안에서 글자와 도형을 수정할 수 있어요.',icon:Layers},
  svg:{title:'화면별 SVG',detail:'플러그인 없이 디자인을 캔버스로 옮겨요.',icon:VectorSquare},
  android:{title:'Android 프로젝트',detail:'APK 빌드 도구와 앱 소스를 담아요.',icon:Smartphone}
}
type Format=keyof typeof formats

// Render from project data without mounting the editor, changing its active
// screen or cloning a scaled preview. Work only on disposable, inert copies.
async function makeFile(p:Project,items:DesignPage[],type:Format,name:string,signal:AbortSignal){
  // The runnable HTML is the same app runtime the Android project carries, so
  // switches, timers and other parts work; it always holds the whole app.
  if(type==='html')return new Blob([appBundle(appData(p)).html],{type:'text/html;charset=utf-8'})
  if(type==='android'){
    const data=appData(p)
    return plainZip(androidFiles(data.name,appBundle({...data,device:'Android'}).html))
  }
  const figma=type==='svg'||type==='plugin'
  const host=document.createElement('div'), mount=document.createElement('div'), views=document.createElement('div')
  host.className='deliver-offscreen'
  host.inert=true
  host.append(mount,views)
  document.body.appendChild(host)
  let error:unknown
  const render=createRoot(mount,{onUncaughtError:e=>{error=e}})
  let mounted=true
  try{
    flushSync(()=>render.render(<>{items.map(item=><DesignView key={item.id} item={item} p={p}/>)}</>))
    if(error||mount.childElementCount!==items.length)throw new Error('화면을 그리지 못했어요. 한 화면씩 저장해 보세요.')
    for(const el of Array.from(mount.children))views.append(el.cloneNode(true))
    render.unmount()
    mounted=false
    views.querySelectorAll('img').forEach(img=>img.loading='eager')
    void views.offsetWidth
    await Promise.all([document.fonts.ready,...Array.from(views.querySelectorAll('img'),img=>img.decode())])
    signal.throwIfAborted()
    const screens=Array.from(views.children) as HTMLElement[]
    screens.forEach((screen,i)=>prepareView(screen,p,items[i],items,figma))
    if(!figma)return codeFile(views,items,name,type==='source')
    const images=new Map<string,string>()
    const scenes=screens.map((screen,i)=>readScene(screen,items[i].title,images))
    if(type==='plugin')return zip(figmaFiles(scenes))
    if(scenes.length===1)return new Blob([toSVG(scenes[0])],{type:'image/svg+xml;charset=utf-8'})
    return zip(Object.fromEntries(scenes.map(s=>[safeName(s.name)+'.svg',toSVG(s)])))
  }finally{
    if(mounted)render.unmount()
    host.remove()
  }
}

function Preview({p,item}:{p:Project;item:DesignPage}){
  const viewport=useRef<HTMLDivElement>(null)
  const design=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const outer=viewport.current!,view=design.current!
    function fit(){
      const max=(outer.clientWidth-36)/(item.app?318:item.width)
      const scale=Math.max(.1,Math.min(1,max,item.app?(outer.clientHeight-36)/612:1))
      view.style.zoom=String(scale)
    }
    fit()
    const observer=new ResizeObserver(fit)
    observer.observe(outer)
    return ()=>observer.disconnect()
  },[item])
  return <div className={'deliver-stage'+(item.site?' deliver-web':'')} ref={viewport}>
    <div className="deliver-design" ref={design} inert><DesignView item={item} p={p}/></div>
  </div>
}

export function Deliver({p,mode}:{p:Project;mode:'code'|'figma'|'android'}){
  const android=mode==='android'
  const [web,setWeb]=useState(!android&&!!p.web&&(p.activeSurface==='web'||p.surface==='web'))
  const pages=useMemo(()=>pagesOf(p,web),[p,web])
  const [selected,setSelected]=useState<string>()
  const current=web?p.web?.selectedPage:p.selectedScreen
  const index=Math.max(0,pages.findIndex(x=>x.id===(selected||current)))
  const item=pages[index]
  const [single,setSingle]=useState(false)
  const [code,setCode]=useState<Format>('html')
  const [figma,setFigma]=useState<Format>('plugin')
  const type:Format=android?'android':mode==='figma'?figma:code
  const [status,setStatus]=useState<'busy'|'done'|'error'>()
  const [message,setMessage]=useState('')
  const busy=status==='busy'
  const controller=useRef<AbortController|undefined>(undefined)
  useLayoutEffect(()=>{setStatus(undefined);return ()=>controller.current?.abort()},[type,web,index,single,p])
  if(!item)return <p>저장할 화면을 먼저 만들어 주세요.</p>
  // A runnable app (HTML or Android) always carries the whole app.
  const whole=type==='android'||type==='html'
  const items=single&&!whole?[item]:pages
  const ext=type==='html'?'html':type==='svg'&&items.length===1?'svg':'zip'
  const name=safeName(p.name)+'-'+(web?'웹':'앱')+(single&&!whole?'-'+safeName(item.name):'')
  const filename=name+({html:'',source:'-소스',plugin:'-Figma',svg:'-SVG',android:'-Android'})[type]+'.'+ext
  const choices:Format[]=android?['android']:mode==='code'?['html','source']:['plugin','svg']
  async function save(){
    if(busy)return
    const abort=new AbortController()
    controller.current=abort
    setStatus('busy')
    try{
      await new Promise(resolve=>setTimeout(resolve,40))
      abort.signal.throwIfAborted()
      const file=await makeFile(p,items,type,name,abort.signal)
      abort.signal.throwIfAborted()
      saveFile(filename,file)
      setMessage(filename+' · '+(file.size>=1048576?(file.size/1048576).toFixed(1)+' MB':Math.ceil(file.size/1024)+' KB'))
      setStatus('done')
    }catch(e){
      if(abort.signal.aborted)return
      setStatus('error')
      setMessage(e instanceof Error && /[가-힣]/.test(e.message)?e.message:'파일을 만들지 못했어요. 화면을 다시 열고 한 개씩 저장해 주세요.')
      console.error(e)
    }
  }
  return <div className="deliver-grid">
    <aside className="deliver-options">
      <fieldset disabled={busy}>
        {!android&&p.surface==='both'&&p.web&&<div className="deliver-switch">
          <button aria-pressed={!web} onClick={()=>{setSelected(undefined);setWeb(false)}}><Smartphone size={15}/>앱</button>
          <button aria-pressed={web} onClick={()=>{setSelected(undefined);setWeb(true)}}><Monitor size={15}/>웹사이트</button>
        </div>}
        {!whole&&<><h2>저장 범위</h2>
        <div className="deliver-switch">
          <button aria-pressed={!single} onClick={()=>setSingle(false)}>전체 {pages.length}개</button>
          <button aria-pressed={single} onClick={()=>setSingle(true)}>현재 화면만</button>
        </div></>}
        <h2>파일 형식</h2>
        {choices.map(k=>{
          const option=formats[k]
          return <button key={k} className="deliver-choice" aria-pressed={type===k} onClick={()=>mode==='code'?setCode(k):mode==='figma'&&setFigma(k)}>
            <option.icon size={20}/><span><strong>{option.title}</strong><small>{option.detail}</small></span><i>{type===k&&<Check size={13} strokeWidth={3}/>}</i>
          </button>
        })}
        <div className="deliver-help">
          {type==='android'?<p>압축을 푼 뒤 Android Studio에서 프로젝트를 열거나, SDK와 JDK가 설치된 Windows에서 BUILD-APK.cmd를 실행하세요. 전체 {pages.length}개 화면이 들어가요.</p>:type==='plugin'?<>
            <strong>Figma에서 여는 방법</strong>
            <ol><li>ZIP을 풀고 Figma 데스크톱에서 디자인 파일을 열어요.</li>
              <li>Plugins → Development → Import plugin from manifest…에서 <b>manifest.json</b>을 선택해요.</li>
              <li>Development에서 <b>UI PICK Import</b>를 실행해요.</li></ol>
          </>:type==='svg'?<p>{items.length>1?'ZIP을 풀고 SVG 파일을':'SVG 파일을'} Figma 캔버스로 드래그하세요. 글자를 편집하려면 레이어 ZIP을 추천해요.</p>:
          type==='html'?<p>저장한 HTML을 Chrome에서 열면 앱을 바로 체험할 수 있어요. 버튼, 스위치, 타이머 같은 부품이 실제로 작동하고 화면 사이를 이동할 수 있어요. 편집기와 AI 연결은 포함되지 않아요.</p>:
          <p>{type==='source'?'ZIP을 풀고 index.html을 여세요.':'저장한 HTML을 브라우저에서 여세요.'} {items.length>1?'연결된 화면을 눌러 이동하거나 상단 목록에서 고를 수 있어요.':'이 화면의 디자인을 확인할 수 있어요.'}</p>}
          <p>{mode!=='figma'?'화면 시연용 코드예요. 실제 로그인, 결제, 서버 처리 등은 별도 개발이 필요해요.':'화면 디자인만 저장돼요. 글꼴, 그라데이션, 일부 효과는 다르게 보일 수 있어요.'}</p>
        </div>
      </fieldset>
      <div className="deliver-save">
        <button className="btn primary" disabled={busy} onClick={save}>
          {busy?<LoaderCircle className="deliver-spin" size={17}/>:status==='done'?<Check size={17}/>:<Download size={17}/>}
          {busy?'파일 만드는 중…':(mode==='figma'&&type==='plugin'?'Figma ':'')+ext.toUpperCase()+' 저장 · '+items.length+'개 화면'}
        </button>
        <p role="status" data-status={status}>{status==='done'||status==='error'?message:'화면에 표시된 문구와 이미지를 확인한 뒤 공유하세요.'}</p>
      </div>
    </aside>
    <section className="deliver-preview" aria-label="내보낼 화면 미리보기">
      <div className="deliver-toolbar">
        <strong><PanelsTopLeft size={17}/>미리보기</strong>
        <div>
          <button aria-label="이전 미리보기" disabled={busy||!index} onClick={()=>setSelected(pages[index-1].id)}><ChevronLeft size={16}/></button>
          <select aria-label="내보낼 화면" value={item.id} disabled={busy} onChange={e=>setSelected(e.target.value)}>
            {pages.map(option=><option key={option.id} value={option.id}>{option.title}</option>)}
          </select>
          <button aria-label="다음 미리보기" disabled={busy||index===pages.length-1} onClick={()=>setSelected(pages[index+1].id)}><ChevronRight size={16}/></button>
        </div>
        <small>{web?item.width+' px':p.device||'iOS'}</small>
      </div>
      <Preview key={item.id} item={item} p={p}/>
    </section>
  </div>
}
