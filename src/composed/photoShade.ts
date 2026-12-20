import model from './photo-shade.json' with {type:'json'}

const enabled=model.version===1&&model.enabled&&model.weights.length===11&&model.weights.every(Number.isFinite)
const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
const encoded=(y:number)=>255*(y<=.0031308?12.92*y:1.055*y**(1/2.4)-.055)

// The browser gets only the resized pixels. Our small regression was fit
// against the opacity required on the originals, including small highlights
// lost to downsampling. It is not a score of the image or designer's work.
export function photoOpacity(pixels:Uint8ClampedArray,l:number,t:number,r:number,b:number,size:number,textLight:number){
 const trained=enabled&&Number.isFinite(textLight)&&textLight>=.84&&textLight<=1
 const values:number[]=[]
 for(let y=t;y<b;y++)for(let x=l;x<r;x++){
  const i=4*(100*y+x)
  const a=pixels[i],g=pixels[i+1],c=pixels[i+2]
  values.push(trained?encoded(.2126*linear[a]+.7152*linear[g]+.0722*linear[c]):.213*a+.715*g+.072*c)
 }
 values.sort((a,b)=>a-b)
 const q=(f:number)=>values[Math.min(values.length-1,Math.floor(f*values.length))]||0
 if(!trained)return Math.max(.07,Math.min(.71,1-(size>=24?110:90)/Math.max(1,q(.96))))
 const limit=encoded((textLight+.05)/(size>=24?3:4.5)-.05)
 const p=[.5,.9,.96,.99,1].map(q)
 const floor=p.map(v=>Math.max(0,1-(limit-9)/Math.max(1,v-9)))
 const x=[1,...floor,(p[4]-p[1])/255,(p[2]-p[0])/255,p[4]/255,limit/255,Number(floor[4]===0)]
 const value=x.reduce((total,v,i)=>total+v*model.weights[i],0)
 return Math.max(.015,Math.min(.8,Math.max(value,floor[3])+.02*Math.min(1,floor[3]*2)))
}
