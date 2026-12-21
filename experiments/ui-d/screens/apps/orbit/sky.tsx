import {useLayoutEffect,useRef} from 'react'

export const bodies=[
  {ko:'토성',en:'SATURN',kind:'행성',guide:'고리 안쪽의 가느다란 그림자를 찾아보세요.'},
  {ko:'목성',en:'JUPITER',kind:'행성',guide:'밝은 띠 사이에 자리한 소용돌이를 찾아보세요.'},
  {ko:'화성',en:'MARS',kind:'행성',guide:'붉은 표면과 밝은 극지방이 맞닿는 곳을 따라가 보세요.'},
  {ko:'달',en:'MOON',kind:'위성',guide:'밝은 부분과 그림자의 경계에서 작은 구덩이를 찾아보세요.'},
  {ko:'시리우스',en:'SIRIUS',kind:'별',guide:'푸른 빛줄기와 이웃한 별의 색을 비교해 보세요.'},
  {ko:'베가',en:'VEGA',kind:'별',guide:'주변의 작은 별과 밝기를 비교해 보세요.'}
]
const TAU=Math.PI*2
function rng(seed:number){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const prng=rng(400678)
const noiseTable=Float32Array.from({length:65536},()=>prng()*2-1)
const n=(x:number,y:number)=>noiseTable[((y&255)<<8)|(x&255)]
const sat=(x:number)=>Math.min(1,Math.max(0,x))
const smooth=(x:number)=>x*x*(3-2*x)
const mix=(a:number,b:number,f:number)=>a+(b-a)*f
function noise(x:number,y:number){
  const u=Math.floor(x),v=Math.floor(y),fx=smooth(x-u),fy=smooth(y-v)
  return mix(mix(n(u,v),n(u+1,v),fx),mix(n(u,v+1),n(u+1,v+1),fx),fy)
}
function cloud(x:number,y:number){
  return noise(x,y)+.47*noise(x*2.23,y*2.14)+.23*noise(x*4.53,y*4.7)+.09*noise(x*9.23,y*9.7)
}
// Cylindrical bands follow the tilt of each body's rotation axis.
function relief(x:number,y:number){
  const ix=Math.floor(x),iy=Math.floor(y)
  const dx=x-ix-.5-n(ix,iy)*.23,dy=y-iy-.5-n(iy,ix)*.23
  const radius=.08+.17*Math.abs(n(ix*3,iy+19))
  const d2=dx*dx+dy*dy
  if(d2>radius*radius*1.4)return 0
  const d=Math.sqrt(d2)/radius
  return (.86-Math.abs(d-.87)*2.2)*(-dx*.6+dy*.8)/radius-.23*sat((1-d)*2)
}
const cache=new Map<string,HTMLCanvasElement>()
function surface(w:number,h=w){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
function ray(g:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,rot:number){
  g.save();g.translate(x,y);g.rotate(rot)
  const glow=g.createRadialGradient(0,0,0,0,0,r)
  glow.addColorStop(0,'#ffffff');glow.addColorStop(.055,'#f9feff')
  glow.addColorStop(.15,color+'bc');glow.addColorStop(.33,color+'42');glow.addColorStop(1,color+'00')
  g.fillStyle=glow;g.fillRect(-r,-r,2*r,2*r)
  g.fillStyle='#f7fbffee'
  for(let i=0;i<4;i++){
    g.beginPath();g.moveTo(-.045*r,0);g.lineTo(0,-r*(i%2?.45:.78));g.lineTo(.045*r,0);g.closePath();g.fill();g.rotate(Math.PI/2)
  }
  g.restore()
}
function planet(index:number,large:boolean){
  const key=index+'-'+large
  const old=cache.get(key)
  if(old)return old
  const size=large?620:152
  const c=surface(size),ctx=c.getContext('2d')!
  cache.set(key,c)
  if(index>=4){
    const color=index===4?'#75bdff':'#dcd4ff'
    ctx.globalCompositeOperation='lighter'
    ray(ctx,size*.5,size*.5,size*.48,color,index===4?.13:-.28)
    ray(ctx,size*.5,size*.5,size*.32,color,index===4?.89:.48)
    return c
  }
  const data=ctx.createImageData(size,size),pix=data.data
  const radius=size/(index===0?4.78:2.08),tilt=[-.32,.13,-.17,.18][index],cs=Math.cos(tilt),sn=Math.sin(tilt)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const cx=(i+.5-size*.5)/radius,cy=(j+.5-size*.5)/radius
    const x=cx*cs+cy*sn,y=cy*cs-cx*sn
    const d2=x*x+y*y,pos=(j*size+i)*4
    let r=0,g=0,b=0,a=0
    if(d2<1){
      const z=Math.sqrt(1-d2)
      const lat=y*.962-z*.274
      const lon=Math.atan2(x,z)
      const light=-.75*x-.51*y+(index===3?.19:.56)*z
      const flicker=noise(i*1.9,j*2.04)
      const shade=.068+.98*Math.pow(sat(light),.62)
      if(index===0){
        const t=lat+.003*noise(5*x,30*y)
        const broad=noise(23*t,1)+.26*noise(t*96,4)+.21*noise(t*162,8)+.15*noise(t*197,13)
        const ochre=38*broad+7*noise(225*t,7)+2*flicker
        const warm=26*noise(t*7,8)+11*Math.sin(t*23)
        const shadow=1-.19*sat((lat+.125)*52)*sat((-.054-lat)*61)
        r=(228+ochre+warm*.5)*shadow;g=(194+ochre+warm*.25)*shadow;b=(150+ochre-warm*.5)*shadow
      }else if(index===1){
        const sx=(x-.32)*3.5,sy=(lat-.22)*8
        const storm=sx*sx+sy*sy
        const t=lat+.046*cloud(lon*2+3,lat*12)+.12*Math.exp(-storm*.68)
        const belt=22*noise(t*27,5)+18*noise(t*74,19)+10*cloud(19*x,43*y)
        const cream=80-74*sat(Math.sin(t*21+1)+.43)+belt
        r=170+cream*.7;g=110+cream*1.2;b=88+cream*1.13
        if(storm<.69){r=179+28*storm+flicker*7;g=63+52*storm;b=38+47*storm}
      }else{
        const u=lon+34,v=lat+21
        const sea=cloud(3*u,4*v)+.4*noise(19*u,v*24)+.19*noise(49*u,52*v)
        const pits=.38*relief(7*u,7*v)+.41*relief(17*u,14*v)+.28*relief(39*u,40*v)+.15*relief(88*u,80*v)
        const rock=sea*.52+flicker*.1+.31*cloud(38*u,34*v)+pits
        if(index===3){
          const floor=sea*.044+Math.sin(x*40+y*26)*.014
          const maria=sat(5*(.84+floor-((x+.42)**2*12+(y+.32)**2*15)))+
            sat(4*(.85+floor-((x+.05)**2*27+(y+.11)**2*19)))+
            sat(4*(.81+floor-((x+.61)**2*17+(y+.04)**2*8)))+
            sat(4*(.97+floor-((x-.29)**2*15+(y+.33)**2*33)))
          const basin=Math.hypot(x+.18,y-.49)
          const rays=18*sat(1-basin*2.4)*(1+.86*noise(Math.atan2(x+.18,y-.49)*25,basin*3))
          const base=159+rock*39+91*pits-58*sat(maria*.7+sea*.46)+rays+30*sat(1-Math.abs(basin-.055)*120)
          r=base*1.055;g=base*1.01;b=base*.93
        }else{
          const white=126*sat((Math.abs(lat+.08*sea)-.85)*10)
          r=200+72*rock+white;g=98+49*rock+white;b=51+29*rock+white
        }
      }
      const rim=19*(1-z)**4
      r=r*shade+rim;g=g*shade+rim;b=b*shade+rim*1.2;a=1
    }
    if(index===0&&(d2>1||y>0)){
      const rad=Math.sqrt(x*x+y*y/.078)
      if(rad>1.13&&rad<2.32){
        const shadow=1-.82*sat((x-.47)*7)*sat((-y+.12)*14)*sat((.9-Math.abs(x+y*5.3))*6)
        const grain=noise(rad*74,2)*.095+noise(rad*261,3)*.065+noise(rad*19,9)*.11
        let band=rad<1.45?.29:rad<1.89?.96:rad<1.965?.08:rad<2.22?.68:.46
        if(Math.abs(rad-2.204)<.013||Math.abs(rad-1.54)<.009)band-=.22
        const alpha=sat(band+grain)*sat((2.32-rad)*30)
        const L=shadow*(1+grain*.6)*(.95-.075*x)
        r=mix(r,241*L,alpha);g=mix(g,220*L,alpha);b=mix(b,193*L,alpha)
        a=Math.max(a,sat(alpha*2.8))
      }
    }
    pix[pos]=r;pix[pos+1]=g;pix[pos+2]=b;pix[pos+3]=255*a
  }
  ctx.putImageData(data,0,0)
  return c
}
function field(rich:boolean){
  const key='stars'+rich
  if(cache.has(key))return cache.get(key)!
  const rand=rng(rich?2026:77),w=540,h=1050
  const c=surface(w,h),g=c.getContext('2d')!
  cache.set(key,c)
  const dust=surface(270,525),d=dust.getContext('2d')!,image=d.createImageData(270,525)
  for(let y=0;y<525;y++)for(let x=0;x<270;x++){
    const t=y/525,drift=(x-240+t*275+.04*y+22*noise(x*.012,y*.008))/78
    const v=cloud(x*.025,y*.019)+.39*cloud(x*.131,y*.135)
    const mist=Math.exp(-1.72*drift**2)*sat(.44+v*.315)
    const level=rich?mist*45:mist*9,k=(y*270+x)*4
    const low=rich?Math.pow(t,2.4):0
    image.data[k]=(rich?5:8)+level+101*low
    image.data[k+1]=(rich?16:10)+level*1.25+87*low
    image.data[k+2]=(rich?39:16)+level*1.52+109*low
    image.data[k+3]=255
  }
  d.putImageData(image,0,0);g.drawImage(dust,0,0,w,h)
  g.globalCompositeOperation='lighter'
  for(let i=0;i<(rich?8400:2250);i++){
    const x=rand()*w,y=rand()*h
    if(i>3800&&Math.abs(x-w*.9+y*.5)>rand()*180)continue
    const r=.14+rand()**6*(rich?1.25:.97)
    g.fillStyle=['#c0d5ff','#ebe4d9','#b8c5e1','#e2b38d'][i%4]
    g.globalAlpha=.12+rand()*.56
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
  }
  if(rich)for(let i=0;i<27;i++)ray(g,rand()*w,rand()*h,4+rand()*12,'#aeceff',rand()*1.5)
  return c
}
export function Art({id,large=false,rich=false}:{id?:number,large?:boolean,rich?:boolean}){
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const el=ref.current
    if(!el)return
    const img=id==null?field(rich):planet(id,large)
    el.width=img.width;el.height=img.height
    el.getContext('2d')!.drawImage(img,0,0)
  },[id,large,rich])
  return <canvas className={id==null?'orb-field':'orb-world orb-world'+id} ref={ref} aria-hidden/>
}
