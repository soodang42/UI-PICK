import {useEffect,useRef,useState} from 'react'
import {Dialog} from '../Home'
import {Image as PhotoIcon,Search,Scan,ShieldCheck,ArrowRight} from 'lucide-react'
import type {Rect} from './model'
import './recommendation.css'

export function bounded(rect:Rect,width:number,height:number):Rect{
 const x=Math.max(0,Math.min(width-1,Math.round(rect.x))),y=Math.max(0,Math.min(height-1,Math.round(rect.y)))
 return {x,y,width:Math.max(1,Math.min(width-x,Math.round(rect.width))),height:Math.max(1,Math.min(height-y,Math.round(rect.height)))}
}
export function cropImage(source:CanvasImageSource,width:number,height:number,rect:Rect){
 const r=bounded(rect,width,height),canvas=document.createElement('canvas')
 canvas.width=r.width;canvas.height=r.height
 canvas.getContext('2d')!.drawImage(source,r.x,r.y,r.width,r.height,0,0,r.width,r.height)
 return canvas
}
export function pixels(canvas:HTMLCanvasElement){
 const sample=document.createElement('canvas')
 sample.width=Math.min(128,canvas.width);sample.height=Math.min(128,canvas.height)
 const ctx=sample.getContext('2d',{willReadFrequently:true})!
 ctx.drawImage(canvas,0,0,sample.width,sample.height)
 const data=ctx.getImageData(0,0,sample.width,sample.height).data
 const histogram=new Map<string,number>()
 for(let i=0;i<data.length;i+=4){
  if(data[i+3]<128)continue
  const key=[0,1,2].map(c=>Math.min(255,Math.round(data[i+c]/17)*17).toString(16).padStart(2,'0')).join('')
  histogram.set(key,(histogram.get(key)??0)+1)
 }
 const colors=[...histogram].sort((a,b)=>b[1]-a[1]),background=colors[0]?.[0]??'ffffff'
 const occupied=1-(colors[0]?.[1]??0)/(data.length/4)
 const rgb=[0,2,4].map(i=>parseInt(background.slice(i,i+2),16))
 const mask=new Uint8Array(sample.width*sample.height)
 for(let i=0;i<mask.length;i++)if(data[i*4+3]>128&&[0,1,2].some(c=>Math.abs(data[i*4+c]-rgb[c])>35))mask[i]=1
 const visited=new Uint8Array(mask.length),components:{x:number;y:number;width:number;height:number;area:number}[]=[]
 for(let i=0;i<mask.length;i++){
  if(!mask[i]||visited[i])continue
  const queue=[i];visited[i]=1
  let x=sample.width,y=sample.height,right=0,bottom=0
  for(let at=0;at<queue.length;at++){
   const current=queue[at],cx=current%sample.width,cy=Math.floor(current/sample.width)
   x=Math.min(x,cx);y=Math.min(y,cy);right=Math.max(right,cx);bottom=Math.max(bottom,cy)
   for(const next of [cx?current-1:-1,cx+1<sample.width?current+1:-1,current-sample.width,current+sample.width]){
    if(next>=0&&next<mask.length&&mask[next]&&!visited[next]){visited[next]=1;queue.push(next)}
   }
  }
  if(queue.length>=6)components.push({x,y,width:right-x+1,height:bottom-y+1,area:queue.length})
 }
 const largest=components.sort((a,b)=>b.area-a.area)[0]
 let inferred='카드',corner='확인 필요'
 if(largest){
  const w=largest.width/sample.width,h=largest.height/sample.height,fill=largest.area/(largest.width*largest.height)
  const nearBottom=(largest.y+largest.height)/sample.height>.95
  const nearMiddle=(largest.y+largest.height/2)/sample.height>.2&&(largest.y+largest.height/2)/sample.height<.8
  if(w>.7&&h>.2&&h<.75&&fill>.6)inferred=nearBottom?'아래에서 올라오는 창':nearMiddle?'가운데 뜨는 창':'카드'
  else if(w>.4&&h>.05&&h<.24&&largest.width/largest.height>2)inferred=fill>.55?'주요 버튼':'입력'
  const small=components.filter(c=>c.width/sample.width>.025&&c.width/sample.width<.16&&c.height/sample.height<.15)
  if(small.length>=21&&largest.area<mask.length*.25)inferred='날짜 선택'
  if(w>.3&&h>.04&&fill>.45){
   const inset=Math.max(1,Math.floor(Math.min(largest.width,largest.height)*.035))
   const inside=(x:number,y:number)=>mask[y*sample.width+x]===1
   const x=largest.x,y=largest.y,r=x+largest.width-1,b=y+largest.height-1
   const corners=[inside(x+inset,y+inset),inside(r-inset,y+inset),inside(x+inset,b-inset),inside(r-inset,b-inset)]
   corner=corners.filter(Boolean).length<3?'둥글게':'각지게'
  }
 }
 let bands=0,inside=false
 for(let y=0;y<sample.height;y++){
  let filled=0
  for(let x=0;x<sample.width;x++){
   const i=(y*sample.width+x)*4
   if(data[i+3]>128&&[0,1,2].some(c=>Math.abs(data[i+c]-rgb[c])>35))filled++
  }
  const active=filled>sample.width*.1
  if(active&&!inside)bands++
  inside=active
 }
 return {background:'#'+background,accent:'#'+(colors.find(([c])=>c!==background&&Math.max(...[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)))-Math.min(...[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)))>60)?.[0]??background),
  density:occupied>.4?'촘촘하게':'여백 넉넉하게',occupied:Math.round(occupied*100),ui:inferred==='카드'&&bands>=3?'목록':inferred,corner}
}
export type ImageFeatures={density:'airy'|'compact';radius:'round'|'square'|'unknown'}
export type ImageSelection={query:string;features:ImageFeatures;color:string;thumbnail:string}
type Props={close:()=>void}&(
 | {search:(query:string,features?:ImageFeatures)=>void;file?:never;attach?:never}
 | {file:File;attach:(selection:ImageSelection)=>void;search?:never}
)
const imageSearchName='이미지로 디자인 요소 찾기'
export function ImageSearchTrigger({open}:{open:()=>void}){
 return <button type="button" className="dr-photo-search" aria-haspopup="dialog"
  aria-label={imageSearchName} title={imageSearchName} onClick={open}>
  <PhotoIcon size={17} aria-hidden="true"/><span>이미지 검색</span>
 </button>
}

export function Screenshot({close,search,file,attach}:Props){
 const [dragging,setDragging]=useState(false)
 const resultRef=useRef<HTMLDivElement>(null)
 const [source,setSource]=useState<HTMLImageElement>(),[url,setUrl]=useState('')
 const [rect,setRect]=useState<Rect>({x:0,y:0,width:1,height:1}),[zoom,setZoom]=useState(1)
 const [preview,setPreview]=useState(''),[query,setQuery]=useState(''),[color,setColor]=useState(''),[density,setDensity]=useState(''),[radius,setRadius]=useState('확인 필요')
 const [message,setMessage]=useState(''),[analysis,setAnalysis]=useState<ReturnType<typeof pixels>>()
 const [elapsed,setElapsed]=useState(0)
 const drag=useRef<{x:number;y:number}|undefined>(undefined),canvas=useRef<HTMLCanvasElement>(null),generation=useRef(0)
 useEffect(()=>()=>{generation.current++},[])
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 useEffect(()=>{if(file)void load(file)},[file])
 useEffect(()=>{
  if(!source||!canvas.current)return
  const c=canvas.current;c.width=source.naturalWidth;c.height=source.naturalHeight
  const ctx=c.getContext('2d')!;ctx.drawImage(source,0,0)
  ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(0,0,c.width,c.height)
  ctx.drawImage(source,rect.x,rect.y,rect.width,rect.height,rect.x,rect.y,rect.width,rect.height)
  ctx.strokeStyle='#ff3159';ctx.lineWidth=Math.max(2,c.width/250);ctx.strokeRect(rect.x,rect.y,rect.width,rect.height)
 },[source,rect])
 function clearResult(){setPreview('');setAnalysis(undefined);setQuery('');setColor('');setDensity('');setRadius('확인 필요');setMessage('')}
 async function load(file?:File){
  const turn=++generation.current
  clearResult();setSource(undefined);setUrl('');setMessage('')
  if(!file)return
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024){setMessage('12MB 이하 PNG·JPEG·WebP 이미지를 골라 주세요.');return}
  const next=URL.createObjectURL(file),img=new Image()
  img.src=next
  try{
   await img.decode()
   if(turn!==generation.current){URL.revokeObjectURL(next);return}
   if(img.naturalWidth*img.naturalHeight>24000000)throw Error()
   setSource(img);setUrl(next);setRect({x:0,y:0,width:img.naturalWidth,height:img.naturalHeight});setZoom(1)
  }catch{URL.revokeObjectURL(next);if(turn===generation.current)setMessage('이미지를 읽을 수 없어요. 다른 이미지로 시도해 주세요.')}
 }
 function position(e:React.PointerEvent<HTMLCanvasElement>){
  const box=e.currentTarget.getBoundingClientRect()
  return {x:(e.clientX-box.left)/box.width*source!.naturalWidth,y:(e.clientY-box.top)/box.height*source!.naturalHeight}
 }
 function analyze(){
  if(!source)return
  const start=performance.now(),crop=cropImage(source,source.naturalWidth,source.naturalHeight,rect)
  const result=pixels(crop)
  // Keep a small crop for the unsent message, never the full screenshot.
  let display=crop
  if(attach&&Math.max(crop.width,crop.height)>540){
   const ratio=540/Math.max(crop.width,crop.height)
   display=document.createElement('canvas')
   display.width=Math.max(1,Math.round(crop.width*ratio))
   display.height=Math.max(1,Math.round(crop.height*ratio))
   display.getContext('2d')!.drawImage(crop,0,0,display.width,display.height)
  }
  setAnalysis(result);setColor(result.accent);setDensity(result.density);setQuery(result.ui);setRadius(result.corner);setPreview(display.toDataURL('image/png'));setElapsed(Math.round(performance.now()-start))
  requestAnimationFrame(()=>resultRef.current?.scrollIntoView({block:'start'}))
  setMessage('이름과 간격을 참고해 비슷한 요소를 찾아요. 추가할 때는 현재 프로젝트의 색상과 문구를 사용해요.')
 }
 const runSearch=()=>{
  if(!query.trim())return
  const features:ImageFeatures={density:density==='촘촘하게'?'compact':'airy',radius:radius==='둥글게'?'round':radius==='각지게'?'square':'unknown'}
  if(attach){
   if(!analysis||!preview)return
   attach({query:query.trim(),features,color:color.trim(),thumbnail:preview})
  }else search(query.trim(),analysis?features:undefined)
  close()
 }
 return <Dialog title={attach?'이미지에서 요소 선택':imageSearchName} close={close} width={source?820:552}>
  <div className="rc-image dr-image" data-ready={!!source}>
   <div className="dr-image-intro">
    <p>{source?'찾고 싶은 부분을 드래그하세요. 연락처나 상호는 선택 범위에서 빼 주세요.':attach?'첨부할 이미지를 골라 주세요.':'스크린샷에서 버튼이나 달력 같은 부분을 고르면 디자인 모음에서 비슷한 요소를 찾아드려요.'}</p>
    <label className="dr-file-area" data-dragging={dragging}
     onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';setDragging(true)}}
     onDragLeave={()=>setDragging(false)}
     onDrop={e=>{e.preventDefault();e.stopPropagation();setDragging(false);void load(e.dataTransfer.files[0])}}>
     <input type="file" aria-label="스크린샷 선택" accept="image/png,image/jpeg,image/webp" onChange={e=>{void load(e.target.files?.[0]);e.target.value=''}}/>
     {source?<><PhotoIcon size={16}/>이미지 바꾸기</>:<>
      <span className="dr-picture" aria-hidden="true"><PhotoIcon size={32} strokeWidth={1.7}/><Search size={25} strokeWidth={2.3}/></span>
      <strong>{dragging?'여기에 놓아 주세요':<>이미지를 끌어 놓거나 <span>파일 선택</span></>}</strong>
      <small>PNG, JPG, WebP · 최대 12MB</small>
     </>}
    </label>
   </div>
   {source&&<>
    <div className="rc-image-tools"><button className="btn small" onClick={()=>{setRect({x:0,y:0,width:source.naturalWidth,height:source.naturalHeight});clearResult()}}>전체 선택</button>
     <label>확대 <input type="range" aria-label="이미지 확대" min={1} max={3} step={.25} value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
     {(['x','y','width','height'] as const).map((k,i)=><label key={k}>{['왼쪽','위쪽','너비','높이'][i]}<input type="number" aria-label={'선택 영역 '+k} value={rect[k]} min={k==='x'||k==='y'?0:1} max={k==='x'||k==='width'?source.naturalWidth:source.naturalHeight} onChange={e=>{setRect(bounded({...rect,[k]:+e.target.value},source.naturalWidth,source.naturalHeight));clearResult()}}/></label>)}
    </div>
    <div className="rc-image-scroll"><canvas ref={canvas} style={{width:zoom*100+'%'}} aria-label="드래그해서 검색 영역 선택" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current=position(e);clearResult()}} onPointerMove={e=>{
     if(!drag.current)return
     const a=drag.current,b=position(e)
     setRect(bounded({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)},source.naturalWidth,source.naturalHeight))
    }} onPointerUp={()=>{drag.current=undefined}} onPointerCancel={()=>{drag.current=undefined}}/></div>
    <button className="btn dr-detect" onClick={analyze}><Scan size={16}/>선택 영역 분석·확인</button>
   </>}
   {preview&&<div className="rc-image-result" ref={resultRef}><img src={preview} alt="검색에 사용할 선택 영역"/><div><b>사용 범위 · {rect.x}, {rect.y} / {rect.width} × {rect.height}</b>
    <p>비배경 면적 {analysis?.occupied}% · 처리 {elapsed}ms · 원본은 창을 닫으면 폐기해요.</p>
    <label>요소 이름 <input aria-label="인식한 UI 이름" value={query} placeholder="예: 날짜 선택, 아래에서 올라오는 창" onChange={e=>setQuery(e.target.value)}/></label>
    <label>측정 색 <input aria-label="인식한 색" value={color} onChange={e=>setColor(e.target.value)}/></label>
    <label>간격·정보량 <select aria-label="인식한 간격" value={density} onChange={e=>setDensity(e.target.value)}><option>여백 넉넉하게</option><option>촘촘하게</option></select></label>
    <label>모서리 <select aria-label="인식한 모서리" value={radius} onChange={e=>setRadius(e.target.value)}><option>확인 필요</option><option>둥글게</option><option>각지게</option></select></label>
    <p>추정한 요소 이름이 다르면 직접 고쳐 검색할 수 있어요.</p>
   </div></div>}
   {message&&<p role="status">{message}</p>}
   {attach?preview&&<button type="button" className="btn primary dr-attach-crop" disabled={!query.trim()} onClick={runSearch}>대화에 첨부<ArrowRight size={16}/></button>:<>
   {!preview&&<div className="dr-divider">또는</div>}
   <form className="dr-find" onSubmit={e=>{e.preventDefault();runSearch()}}>
    <label><Search size={17}/><input aria-label="이미지 UI 검색어" value={query} placeholder="찾을 요소를 직접 입력해도 돼요" onChange={e=>setQuery(e.target.value)}/></label>
    <button type="submit" disabled={!query.trim()} aria-label="이 특징으로 디자인 요소 검색">검색<ArrowRight size={15}/></button>
   </form></>}
   <small className="dr-privacy"><ShieldCheck size={15}/>이미지는 이 기기에서만 분석하며 따로 저장하지 않아요.</small>
  </div>
 </Dialog>
}
