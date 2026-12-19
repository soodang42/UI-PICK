import study from './pigment.json' with {type:'json'}

// Least-squares residual to a neutral shade, trained on opaque endpoint pairs.
// Do not introduce a hue in a greyscale illustration or overwrite authored fills.
const enabled=study.enabled && study.scale>0 && study.scale<1 && study.testIcons>=65 && study.rmse<.97*study.baseline && study.interval[0]>0 &&
 study.residual.length===10 && study.residual.every(row=>row.length===3&&row.every(x=>Number.isFinite(x)&&Math.abs(x)<1))
export function shadeColor(hex:string,amount:number){
 if(!/^#[0-9a-f]{6}$/i.test(hex)||!Number.isFinite(amount)||amount<=0)return hex
 const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
 const [r,g,b]=v, x=[1,r,g,b,r*g,r*b,g*b,r*r,g*g,b*b]
 const chroma=Math.min(1,(Math.max(...v)-Math.min(...v))*9)
 const ink=v.map((c,k)=>{
  const d=enabled?study.residual.reduce((t,row,i)=>t+row[k]*x[i],0)*chroma:0
  const shadow=enabled?Math.min(1,Math.max(0,study.scale*c+d)):c
  const next=c+Math.min(1,amount)*(shadow-c)
  return Math.round(255*next).toString(16).padStart(2,'0')
 })
 return '#'+ink.join('')
}
