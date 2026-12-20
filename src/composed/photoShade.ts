import model from './photo-shade.json' with {type:'json'}
import ink from './ink-weight.json' with {type:'json'}

const enabled=model.version===1&&model.enabled&&model.weights.length===11&&model.weights.every(Number.isFinite)
const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
const encoded=(y:number)=>255*(y<=.0031308?12.92*y:1.055*y**(1/2.4)-.055)

// The browser gets only the resized pixels. Our small regression was fit
// against the opacity required on the originals, including small highlights
// lost to downsampling. It is not a score of the image or designer's work.
function tones(pixels:Uint8ClampedArray,l:number,t:number,r:number,b:number,trained:boolean){
 const values:number[]=[]
 for(let y=t;y<b;y++)for(let x=l;x<r;x++){
  const i=4*(100*y+x)
  const a=pixels[i],g=pixels[i+1],c=pixels[i+2]
  values.push(trained?encoded(.2126*linear[a]+.7152*linear[g]+.0722*linear[c]):.213*a+.715*g+.072*c)
 }
 values.sort((a,b)=>a-b)
 const q=(f:number)=>values[Math.min(values.length-1,Math.floor(f*values.length))]||0
 return [.5,.9,.96,.99,1].map(q)
}

function thresholds(p:number[],size:number,textLight:number){
 const limit=encoded((textLight+.05)/(size>=24?3:4.5)-.05)
 const floor=p.map(v=>Math.max(0,1-(limit-9)/Math.max(1,v-9)))
 return [1,...floor,(p[4]-p[1])/255,(p[2]-p[0])/255,p[4]/255,limit/255,Number(floor[4]===0)]
}

function prior(x:number[]){
 const value=x.reduce((total,v,i)=>total+v*model.weights[i],0)
 return Math.max(.015,Math.min(.8,Math.max(value,x[4])+.02*Math.min(1,x[4]*2)))
}

export function photoOpacity(pixels:Uint8ClampedArray,l:number,t:number,r:number,b:number,size:number,textLight:number){
 const trained=enabled&&Number.isFinite(textLight)&&textLight>=.84&&textLight<=1
 const p=tones(pixels,l,t,r,b,trained)
 return trained?prior(thresholds(p,size,textLight)):Math.max(.07,Math.min(.71,1-(size>=24?110:90)/Math.max(1,p[2])))
}

// A small three-seed quantile model learned from the actual ink of fitted
// captions. Only local preview summaries and dimensions reach the model.
function correction(x:number[],network:typeof ink.models[number]){
 let z=x.map((v,i)=>(v-network.center[i])/network.scale[i])
 for(const [j,layer] of network.layers.entries()){
  const weights=layer[0] as number[][],bias=layer[1] as number[]
  z=weights.map((row,i)=>{
   const value=row.reduce((sum,v,k)=>sum+v*z[k],bias[i])
   return j===network.layers.length-1?value:Math.max(0,value)
  })
 }
 return z
}

export function fitPhotoInk(pixels:Uint8ClampedArray,l:number,t:number,r:number,b:number,
 size:number,light:number,ratio?:number,spare?:number){
 const original=()=>({opacity:photoOpacity(pixels,l,t,r,b,size,light),radius:1})
 if(!enabled||ink.version!==1||ink.models.length!==3||!(light>=.84&&light<=1)||
    !(size>=13&&size<=38)||ratio===undefined||!(ratio>=.15&&ratio<=2.25)||
    spare===undefined||!Number.isInteger(spare)||spare<0||spare>20)return original()
 const p=tones(pixels,l,t,r,b,true)
 const base=thresholds(p,size,light)
 const old=prior(base)
 const sizeAtRisk=size>=24&&ratio>.97&&size<24*ratio*1.10?23:size
 const strict=thresholds(p,sizeAtRisk,light)
 const wide=spare?thresholds(tones(pixels,l,Math.max(0,t-spare),r,Math.min(100,b+spare),true),sizeAtRisk,light):strict
 const x=[...base.slice(1),(r-l)/100,(b-t)/30,light,size/40,ratio,spare/20,old,strict[4],strict[5],wide[4],wide[5]]
 const estimates=ink.models.map(net=>correction(x,net))
 const amounts=ink.radii.map((_,i)=>{
  const v=old+.05*estimates.reduce((sum,z)=>sum+z[i],0)/estimates.length
  return Math.max(4,Math.min(204,Math.ceil(255*(wide[5]<.08?Math.min(old+.04,v):v))))/255
 })
 if(!amounts.every(Number.isFinite))return original()
 for(let i=ink.radii.length-1;i>0;i--){
  if(amounts[i]<=ink.limit*ink.radii[i]&&amounts[i]<=amounts[0]+.018){
   return {opacity:amounts[i],radius:ink.radii[i]}
  }
 }
 return {opacity:amounts[0],radius:1}
}
