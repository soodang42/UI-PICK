import {useId, useMemo, type CSSProperties} from 'react'
import {clearOutline,hiddenFacets} from './paintOrder'
import {glassLight} from './glassLight'
import {shadeColor} from './pigment'
import {lighting} from './vectorLighting'
import {editionFor,IllustrationStyles} from './IllustrationStyles'

type Material='clear'|'satin'|'metal'|'flat'
export function materialFor(request:string,subject:string):Material{
 const copy=request+' '+subject
 if(/플랫(?!폼)|평면(?!도)|단색|선화|라인\s*아트|그라데이션.{0,5}(없이|제외|말고|싫)|무광|\bflat\b|monochrome|line art|no gradients?/i.test(copy))return 'flat'
 // Let an explicitly described subject take precedence over the project theme.
 const local=/동물|고양이|강아지|인물|얼굴|마스코트|캐릭터|지형|지도|차트|달력|음식|종이|나무|천 소재|\bmap\b|calendar|portrait|character|pet\b|paper|wood/i.test(subject)?subject:copy
 if(/유리(?!한|하|해|할|컵에 담긴|가 좋아)|글라스|크리스탈|보석|물방울|수정구|비눗방울|젤리|\b(glass|crystal|gemstone|prism|bubble|jelly)\b/i.test(local)
    &&!/유리.{0,6}(효과|없이|버튼|카드|아니|안 쓰)|글[래라]스\s*모피즘|glassmorphism|no glass/i.test(copy))return 'clear'
 if(/은빛|스테인리스|금속|메탈|크롬(?! 브라우저)|은반지|\b(metallic|chrome|steel)\b/i.test(local))return 'metal'
 return 'satin'
}
function layer(line:string){
 const [fill,stroke,width,d]=line.split('|')
 const points=(d?.match(/-?[\d.]+/g)||[]).map(Number)
 const [x,y,right,top,end,bottom,start,last,...rest]=points
 const rect=d?.replace(/[-\d.,\s]/g,'')==='MLLLZ'&&!rest.length&&x===start&&y===top&&right===end&&bottom===last
  &&right>x&&bottom>y&&x>=0&&y>=0&&right<=200&&bottom<=140&&fill!=='none'
 const xs=points.filter((_,i)=>i%2===0),ys=points.filter((_,i)=>i%2===1)
 return {fill,stroke,width,d,points,w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),
         box:rect?{x,y,width:right-x,height:bottom-y}:null}
}

// A glass drawing sometimes repeats a coloured silhouette as an outline
// but gives the duplicate path an opaque paper fill. Restrict this correction
// to pale, explicitly stroked contours with a matching earlier path.
function tracedOutline(layers:ReturnType<typeof layer>[],index:number){
 const {d,stroke,width,fill,w,h}=layers[index]
 if(index<3||w<20||stroke==='none'||+width<=0||fill==='none'||stroke===fill||
    ![1,3,5].every(i=>parseInt(fill.slice(i,i+2),16)>=232))return false
 const path=d.replace(/[\s,]+/g,' ').trim()
 return layers.slice(0,index-1).some(other=>{
  if(other.fill==='none'||other.fill===fill)return false
  const prior=other.d.replace(/[\s,]+/g,' ').trim()
  if(path.endsWith('Z'))return h>=16&&prior===path
  return path.length>24&&prior.startsWith(path+' ')
 })
}

// Preserve all Bézier control points, including a modest overshoot of the artboard.
function fittedView(layers:ReturnType<typeof layer>[],fit:boolean,light:boolean){
 const points=layers.flatMap(l=>l.points)
 if(!points.length||points.length%2||!points.every(Number.isFinite))return
 const xs=points.filter((_,i)=>i%2===0),ys=points.filter((_,i)=>i%2===1)
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
 if(w<16||h<16||x< -60||y< -60||x+w>260||y+h>210)return
 const outside=x<0||y<0||x+w>200||y+h>140
 if(!outside&&(!fit||w>=178&&h>=120))return
 const pad=light?10:6
 const W=fit?w+2*pad:Math.max(w+2*pad,h*1.25,200)
 const H=fit?h+2*pad:Math.max(h+2*pad,W*.7)
 return {view:[x+(w-W)/2,y+(h-H)/2,W,H].join(' '),portrait:fit&&h>w*1.08}
}

export function prepareArt(art:string[],material:Material,fit=false,moving=false,edition?:number){
 const layers=art.map(layer)
 const hidden=moving||material==='flat'?new Set<number>():hiddenFacets(art)
 const clear=material==='clear'
 const border=clear&&!moving?clearOutline(art):-1
 const first=layers[0]?.box
 const mat=!moving&&material!=='flat'&&first?.width===200&&first.height===140&&layers.length>1
 const flat=!moving&&material!=='flat'&&layers.filter(l=>l.box).length>=Math.max(3,layers.length*.5)
 const bounds=moving?undefined:fittedView(layers,fit,clear)
 const view=bounds?.view||'0 0 200 140'
 const painted=layers.map((l,i)=>{
  if(i===border)return {...l,fill:'none',stroke:l.fill,width:String(Math.min(2,Number(l.width)||1.2)),
                          mat:false,hidden:true,prob:0}
  if(clear&&!moving&&tracedOutline(layers,i))return {...l,fill:'none',mat:false,hidden:true,prob:0}
  const prob=material==='flat'||!l.d?.includes('Z')||l.fill==='none'?0:
   lighting({width:Math.min(1,l.w/200),height:Math.min(1,l.h/140),order:i/Math.max(1,layers.length-1)})
  return {...l,mat:!!mat&&i===0,hidden:hidden.has(i),prob}
 })
 const finish=editionFor(edition,material,moving,painted)
 const optical=clear&&!moving&&!finish?glassLight(painted,view):''
 return {layers:painted,mat,flat,view,portrait:bounds?.portrait,material,optical,edition:finish}
}

export function useArt(art:string[],material:Material,fit=false,moving=false,edition?:number){
 // Editors can replace a string in a reused array. Its value is the stable key.
 const fingerprint=art.join('\n')
 return useMemo(()=>prepareArt(art,material,fit,moving,edition),[fingerprint,material,fit,moving,edition])
}

function tint(hex:string,to:number,amount:number){
 const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
 return 'rgb('+channels.map(c=>Math.round(c+(to-c)*amount)).join(',')+')'
}

export function PaintedPaths({model,animation}:{model:ReturnType<typeof prepareArt>;animation?:CSSProperties}){
 const id='upArt'+useId().replace(/[^a-z0-9_-]/gi,'')
 const {layers,flat,material,optical,view}=model
 if(model.edition)return <IllustrationStyles layers={layers} edition={model.edition} id={id} clear={material==='clear'}/>
 const [x,y,w,h]=view.split(' ').map(Number)
 return <>
  {layers.map(({box,fill,stroke,width,d,hidden,mat,prob,w:lw,h:lh},i)=>{
   const style=i===layers.length-1?animation:undefined
   if(mat&&!style&&!optical)return <rect key={i} width="200" height="140" rx="19" fill={fill} stroke={stroke} strokeWidth={width}/>
   if(mat&&optical)return <g key={i}>
    <defs><radialGradient id={id+'depth'} cx=".35" cy=".25" r=".95">
     <stop stopColor={tint(fill,255,.18)}/>
     <stop offset=".55" stopColor={fill}/>
     <stop offset="1" stopColor={shadeColor(fill,.9)}/>
    </radialGradient></defs>
    <rect width="200" height="140" rx="19" fill={'url(#'+id+'depth)'} stroke={stroke} strokeWidth={width}/>
   </g>
   if(optical)return null
   if(hidden)return <path key={i} data-glaze="" d={d} fill={fill} fillOpacity=".085" stroke={stroke} strokeWidth={width} style={style}/>
   if(!style&&flat&&box&&material!=='flat'){
    const edge=Math.min(box.width,box.height),rx=Math.min(12,edge*.22)
    const raised=edge>25&&(box.width<170||box.height<108)
    return <g key={i}>
     {raised&&<rect {...box} y={box.y+4} rx={rx} fill="#0A1625" fillOpacity=".13"/>}
     <rect {...box} rx={rx} fill={fill} stroke={stroke} strokeWidth={width}/>
     {raised&&<path d={'M'+(box.x+rx)+' '+(box.y+2)+'h'+(box.width-rx*2)} stroke="#fff" strokeOpacity=".5" strokeWidth="2"/>}
    </g>
   }
   // Only shade broad coloured faces. Very small marks, outline glyphs and
   // nearly white highlights or dark eye/ink details should remain crisp.
   const key=id+'-'+i
   const chromatic=/^#[\da-f]{6}$/i.test(fill)&&
      [1,3,5].some(k=>{const c=parseInt(fill.slice(k,k+2),16);return c>42&&c<233})
   if(prob<=.46||!chromatic||lw<9||lh<9||layers.length<3)
    return <path key={i} fill={fill} stroke={stroke} strokeWidth={width} d={d} style={style}/>
   const metal=material==='metal',weight=(metal ? .45 : .29)*prob
   return <g key={i}>
     <defs><linearGradient id={key} x1=".28" y1="0" x2=".65" y2="1">
      <stop stopColor={tint(fill,255,weight)}/>
      <stop offset=".47" stopColor={fill}/>
      {metal&&<><stop offset=".53" stopColor={tint(fill,0,weight)}/><stop offset=".71" stopColor={tint(fill,255,weight*1.3)}/></>}
      <stop offset="1" stopColor={shadeColor(fill,prob*.82)}/>
     </linearGradient></defs>
     <path d={d} style={style} stroke={stroke} strokeWidth={width} fill={'url(#'+key+')'}/>
    </g>
  })}
  {optical&&<image href={optical} x={x} y={y} width={w} height={h} preserveAspectRatio="none"/>}
 </>
}
