import {useEffect,useRef,useState} from 'react'
import {Dialog} from '../Home'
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
type Props={close:()=>void;search:(query:string,features?:ImageFeatures)=>void}
export function Screenshot({close,search}:Props){
 const [source,setSource]=useState<HTMLImageElement>(),[url,setUrl]=useState('')
 const [rect,setRect]=useState<Rect>({x:0,y:0,width:1,height:1}),[zoom,setZoom]=useState(1)
 const [preview,setPreview]=useState(''),[query,setQuery]=useState(''),[color,setColor]=useState(''),[density,setDensity]=useState(''),[radius,setRadius]=useState('확인 필요')
 const [message,setMessage]=useState(''),[analysis,setAnalysis]=useState<ReturnType<typeof pixels>>()
 const [elapsed,setElapsed]=useState(0)
 const drag=useRef<{x:number;y:number}|undefined>(undefined),canvas=useRef<HTMLCanvasElement>(null),generation=useRef(0)
 useEffect(()=>()=>{generation.current++},[])
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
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
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024){setMessage('12MB 이하 PNG·JPEG·WebP 이미지를 골라 주세요. 쉬운 말 검색도 사용할 수 있어요.');return}
  const next=URL.createObjectURL(file),img=new Image()
  img.src=next
  try{
   await img.decode()
   if(turn!==generation.current){URL.revokeObjectURL(next);return}
   if(img.naturalWidth*img.naturalHeight>24000000)throw Error()
   setSource(img);setUrl(next);setRect({x:0,y:0,width:img.naturalWidth,height:img.naturalHeight});setZoom(1)
  }catch{URL.revokeObjectURL(next);if(turn===generation.current)setMessage('이미지를 읽을 수 없어요. 찾는 UI를 쉬운 말로 적어 주세요.')}
 }
 function position(e:React.PointerEvent<HTMLCanvasElement>){
  const box=e.currentTarget.getBoundingClientRect()
  return {x:(e.clientX-box.left)/box.width*source!.naturalWidth,y:(e.clientY-box.top)/box.height*source!.naturalHeight}
 }
 function analyze(){
  if(!source)return
  const start=performance.now(),crop=cropImage(source,source.naturalWidth,source.naturalHeight,rect)
  const result=pixels(crop)
  setAnalysis(result);setColor(result.accent);setDensity(result.density);setQuery(result.ui);setRadius(result.corner);setPreview(crop.toDataURL('image/png'));setElapsed(Math.round(performance.now()-start))
  setMessage('선택한 픽셀만 기기에서 분석했어요. 색은 측정값이며 UI 이름·정보 밀도는 추정이에요. 동작과 모서리를 확인해 주세요.')
 }
 return <Dialog title="스크린샷으로 UI 찾기" close={close} width={820}>
  <div className="rc-image">
   <p>이미지는 이 기기에서만 처리해요. 연락처·상호를 제외해 범위를 고른 뒤 확인하세요. 원본·파일명·문자는 검색에 보내지 않아요.</p>
   <input type="file" aria-label="스크린샷 선택" accept="image/png,image/jpeg,image/webp" onChange={e=>{void load(e.target.files?.[0]);e.target.value=''}}/>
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
    <button className="btn" onClick={analyze}>선택 영역 분석·확인</button>
   </>}
   {preview&&<div className="rc-image-result"><img src={preview} alt="검색에 사용할 선택 영역"/><div><b>사용 범위 · {rect.x}, {rect.y} / {rect.width} × {rect.height}</b>
    <p>비배경 면적 {analysis?.occupied}% · 처리 {elapsed}ms · 원본은 창을 닫으면 폐기해요.</p>
    <label>UI 이름 <input aria-label="인식한 UI 이름" value={query} placeholder="예: 날짜 선택, 아래에서 올라오는 창" onChange={e=>setQuery(e.target.value)}/></label>
    <label>측정 색 <input aria-label="인식한 색" value={color} onChange={e=>setColor(e.target.value)}/></label>
    <label>간격·정보량 <select aria-label="인식한 간격" value={density} onChange={e=>setDensity(e.target.value)}><option>여백 넉넉하게</option><option>촘촘하게</option></select></label>
    <label>모서리 <select aria-label="인식한 모서리" value={radius} onChange={e=>setRadius(e.target.value)}><option>확인 필요</option><option>둥글게</option><option>각지게</option></select></label>
    <p>배치·모서리와 UI 이름은 직접 확인해 주세요. 눌렀을 때 동작은 무엇인가요?</p>
   </div></div>}
   {message&&<p role="status">{message}</p>}
   <label>쉬운 말로 검색 <input className="u-field" aria-label="이미지 UI 검색어" value={query} placeholder="예: 날짜를 고르는 달력" onChange={e=>setQuery(e.target.value)}/></label>
   <button className="btn primary" disabled={!query.trim()} onClick={()=>{search(query.trim(),analysis?{density:density==='촘촘하게'?'compact':'airy',radius:radius==='둥글게'?'round':radius==='각지게'?'square':'unknown'}:undefined);close()}}>이 특징으로 UI 검색</button>
   <small>후보를 적용해도 현재 프로젝트의 문구·브랜드 색·동작·제약을 사용해요. 이미지와 인식한 색을 그대로 복사하지 않아요.</small>
  </div>
 </Dialog>
}
