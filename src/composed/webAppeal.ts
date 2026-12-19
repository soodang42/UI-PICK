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

/** 107 extra features measured only on canonical 160 × 100 web previews.
 * Leave visualFeatures() unchanged so existing mobile and taste profiles match.
 */
export function webDetails(img: ImageData): number[] {
  const {data,width:w,height:h}=img, n=w*h
  if(w!==160 || h!==100 || data.length!==4*n)return []
  const l=new Int32Array(n), c=new Int32Array(n), edge=new Int32Array(n)
  const dx=new Int32Array(n), dy=new Int32Array(n), flip=new Int32Array(n)
  let total=0
  for(let i=0;i<n;i++){
    const a=data[4*i+3]
    const r=255-Math.round((255-data[4*i])*a/255)
    const g=255-Math.round((255-data[4*i+1])*a/255)
    const b=255-Math.round((255-data[4*i+2])*a/255)
    l[i]=3*r+6*g+b
    c[i]=Math.max(r,g,b)-Math.min(r,g,b)
    dx[i]=i%w ? l[i]-l[i-1] : 0
    dy[i]=i>=w ? l[i]-l[i-w] : 0
    edge[i]=Math.max(Math.abs(dx[i]), Math.abs(dy[i]))
    flip[i]=Math.max(-dx[i]*(dx[i-1]||0), -dy[i]*(dy[i-w]||0))
    total+=Math.abs(dx[i])+Math.abs(dy[i])
  }

  const features:number[]=[]
  for(const threshold of [30,100,225]){
    let joint=0, clean=0, reversals=0
    for(let i=0;i<n;i++){
      const minor=Math.min(Math.abs(dx[i]),Math.abs(dy[i]))
      if(minor>threshold)joint++
      if(edge[i]>threshold && minor<=8)clean++
      if(flip[i]>threshold**2)reversals++
    }
    features.push(joint/n,clean/n,reversals/n)
  }
  for(const size of [2,4,10]){
    const rows=h/size, cols=w/size, blocks=new Float64Array(cols*rows)
    for(let i=0;i<n;i++)blocks[Math.floor(i/(size*w))*cols+Math.floor(i%w/size)]+=l[i]
    let hor=0,ver=0
    for(let i=0;i<blocks.length;i++){
      blocks[i]/=size*size
      if(i%cols)hor+=Math.abs(blocks[i]-blocks[i-1])
      if(i>=cols)ver+=Math.abs(blocks[i]-blocks[i-cols])
    }
    hor/=rows*(cols-1)
    ver/=cols*(rows-1)
    features.push(hor/2550,ver/2550,profile(blocks).std/2550,(hor+ver)/(1+total/n))
  }

  // Compare the inner and outer columns, and the top, middle and lower bands.
  const spread:number[]=[]
  for(let plane=0;plane<5;plane++){
    const blocks=new Float64Array(160), sq=new Float64Array(160)
    const rows=new Float64Array(10), cols=new Float64Array(16)
    const local=new Float64Array(160),rowStd=new Float64Array(10),colStd=new Float64Array(16)
    for(let i=0;i<n;i++){
      const k=Math.floor(i/(10*w))*16+Math.floor(i%w/10)
      const v=plane===0?l[i]/2550:plane===1?c[i]/255:plane===2?edge[i]/2550:
        plane===3?Number(edge[i]>=20&&edge[i]<140):Number(flip[i]>10000)
      blocks[k]+=v
      sq[k]+=v*v
    }
    let mid=0, margins=0, top=0, body=0, bottom=0, localSum=0, flat=0
    for(let i=0;i<blocks.length;i++){
      const x=i%16,y=Math.floor(i/16)
      const estimate=deviation(blocks[i],sq[i],100)
      const d=estimate<1e-7?0:estimate
      const v=blocks[i]/100
      local[i]=d;localSum+=d
      if(d<.01-1e-10)flat++
      rowStd[y]+=d/16;colStd[x]+=d/10
      blocks[i]=v;rows[y]+=v/16;cols[x]+=v/10
      if(x>=3&&x<13)mid+=v
      if(x<2||x>=14)margins+=v
      if(y<2)top+=v
      else if(y<6)body+=v
      else bottom+=v
    }
    const stats=profile(blocks)
    features.push(stats.std,stats.max,profile(rows).std,profile(cols).std,
      mid/100-margins/40,top/32,body/64,bottom/64)
    if(plane<3){
      const widths=profile(local)
      spread.push(localSum/160,widths.std,widths.max,flat/160,profile(colStd).std,profile(rowStd).std)
    }
  }
  // Vertical and horizontal repetition vs uninterrupted contours.
  for(const vertical of [true,false]){
    const height=vertical?h:w,width=vertical?w:h
    const at=(y:number,x:number)=>l[vertical?y*w+x:x*w+y]
    let sum=0, continuous=0, quiet=0
    for(let x=0;x<width;x++){
      let strong=0
      for(let y=1;y<height;y++){
        const d=Math.abs(at(y,x)-at(y-1,x))
        sum+=d
        if(d>160)strong++
        if(y%5===0){
          if(strong===5)continuous++
          if(strong===0)quiet++
          strong=0
        }
      }
    }
    for(const k of [2,4,8]){
      let dist=0, sharp=0, still=0
      for(let y=k;y<height;y++)for(let x=0;x<width;x++){
        const d=Math.abs(at(y,x)-at(y-k,x))
        dist+=d
        if(d>180)sharp++
        if(d<8)still++
      }
      const count=(height-k)*width
      features.push(dist/count/(1+sum/((height-1)*width)),sharp/count,still/count)
    }
    const lines=Math.floor((height-1)/5)*width
    features.push(continuous/lines,quiet/lines)
  }
  features.push(...spread)
  for(const threshold of [5,20,100]){
    let colored=0, vivid=0
    for(let i=0;i<n;i++)if(edge[i]<threshold){
      if(c[i]>20)colored++
      if(c[i]>100)vivid++
    }
    features.push(colored/n,vivid/n)
  }
  return features
}

/** Use 160×100 web thumbnails. Result is in standard deviations of the training scores. */
export function webAppeal(img: ImageData): number|null {
  if (!model.accepted || !model.scale) return null
  const x=visualFeatures(img)
  if (!x.length || x[1]<1e-6) return null
  if (model.schema==='web-appeal-v2') x.push(...webDetails(img))
  if (x.length!==model.weights.length) return null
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
