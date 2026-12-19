import model from './web-appeal.json' with {type: 'json'}

function deviation(sum:number, squares:number, n:number) {
  return Math.sqrt(Math.max(0, squares/n - (sum/n)**2))
}

function profile(values: Float64Array) {
  let sum=0, squares=0, max=0
  for (const v of values) {
    sum+=v
    squares+=v*v
    max=Math.max(v,max)
  }
  return {std:deviation(sum,squares,values.length),max}
}

/** Same thresholds, bins, white alpha background and ordering as training/web_appeal.py. */
export function visualFeatures(img: ImageData): number[] {
  const {data,width:w,height:h}=img
  const n=w*h
  if (w<3 || h<3 || data.length!==n*4) return []
  const light=new Int32Array(n), hues=new Float64Array(7), colors=new Float64Array(64)
  const luminance=new Float64Array(5), cellCount=new Float64Array(9), cells=new Float64Array(27)
  const rows=new Float64Array(h), cols=new Float64Array(w)
  let l=0, ll=0, c=0, cc=0, rg=0, rrgg=0, by=0, bbyy=0
  let black=0, white=0, strong=0, dx=0, dy=0, edge=0, ee=0
  let e0=0, e1=0, e2=0, e3=0, wx=0, wy=0, wxx=0, wyy=0
  for (let j=0; j<h; j++) {
    const y=(j+.5)/h
    for (let i=0; i<w; i++) {
      const x=(i+.5)/w, k=j*w+i, a=data[k*4+3]
      const r=255-Math.round((255-data[4*k])*a/255)
      const g=255-Math.round((255-data[4*k+1])*a/255)
      const b=255-Math.round((255-data[4*k+2])*a/255)
      const lum=3*r+6*g+b, hi=Math.max(r,g,b), chroma=hi-Math.min(r,g,b)
      light[k]=lum
      l+=lum
      ll+=lum*lum
      c+=chroma
      cc+=chroma*chroma
      rg+=r-g
      rrgg+=(r-g)**2
      by+=r+g-2*b
      bbyy+=(r+g-2*b)**2
      if (lum<180) black++
      if (lum>2390) white++
      if (chroma>110) strong++
      colors[(r>>6)*16+(g>>6)*4+(b>>6)]++
      luminance[Math.min(4,Math.floor(lum/510))]++
      const hue=chroma<22 ? 6 : r===hi ? (g>=b ? 0 : 5) : g===hi ? (r>=b ? 1 : 2) : (g>=r ? 3 : 4)
      hues[hue]++
      const dX=i ? Math.abs(lum-light[k-1]) : 0
      const dY=j ? Math.abs(lum-light[k-w]) : 0
      const d=Math.max(dX,dY)
      dx+=dX
      dy+=dY
      edge+=d
      ee+=d*d
      if (d<10) e0++
      if (d>=70) e1++
      if (d>=200) e2++
      if (d>=480) e3++
      wx+=d*x
      wy+=d*y
      wxx+=d*x*x
      wyy+=d*y*y
      rows[j]+=d
      cols[i]+=d
      const cell=Math.floor(j*3/h)*3+Math.floor(i*3/w)
      cellCount[cell]++
      cells[cell]+=lum
      cells[cell+9]+=d
      cells[cell+18]+=chroma
    }
  }
  let vertical=0, horizontal=0, entropy=0
  for (let j=0; j<h; j++) for (let i=0; i<w; i++) {
    vertical+=Math.abs(light[j*w+i]-light[(h-j-1)*w+i])
    horizontal+=Math.abs(light[j*w+i]-light[j*w+w-i-1])
  }
  for (const count of colors) if (count) entropy-=(count/n)*Math.log2(count/n)
  const cx=edge ? wx/edge : .5, cy=edge ? wy/edge : .5
  const col=profile(cols), row=profile(rows)
  return [
    l/n/2550,deviation(l,ll,n)/2550,c/n/255,deviation(c,cc,n)/255,
    deviation(rg,rrgg,n)/255,deviation(by,bbyy,n)/510,
    black/n,white/n,strong/n,Math.max(...colors)/n,entropy/6,
    ...luminance.map(v=>v/n), ...hues.map(v=>v/n),
    dx/n/2550,dy/n/2550,edge/n/2550,deviation(edge,ee,n)/2550,
    e0/n,e1/n,e2/n,e3/n,vertical/n/2550,horizontal/n/2550,
    cx,cy,edge ? wxx/edge-cx*cx : 0,edge ? wyy/edge-cy*cy : 0,
    col.std/h/2550,row.std/w/2550,col.max/h/2550,row.max/w/2550,
    ...cells.map((v,k)=>v/cellCount[k%9]/(k<18 ? 2550 : 255))
  ]
}

/** Use 160×100 web thumbnails. Result is in standard deviations of the training scores. */
export function webAppeal(img: ImageData): number|null {
  if (!model.accepted || !model.scale) return null
  const x=visualFeatures(img)
  if (x.length!==model.weights.length || x[1]<1e-6) return null
  let score=model.bias
  for (let i=0; i<x.length; i++) score+=model.weights[i]*x[i]
  for (const tree of model.trees) {
    let node=tree[0]
    // scikit-learn traverses its regression trees using float32 inputs.
    while (node[0]>=0) node=tree[Math.fround(x[node[0]])<=node[1] ? node[2] : node[3]]
    score+=node[1]
  }
  return Number.isFinite(score) ? (score-model.center)/model.scale : null
}
