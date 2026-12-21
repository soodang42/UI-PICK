import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
let seed=78
const rnd=()=>((seed=Math.imul(seed,16807)>>>0)%100000)/1e5
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const grad=(id,s,dir='x2="0" y2="1"')=>'<linearGradient id="'+id+'" '+dir+'>'+s.split(' ').map((v,i,a)=>'<stop offset="'+i/(a.length-1)+'" stop-color="#'+v+'"/>').join('')+'</linearGradient>'
for(const [k,p] of [
['101632 25377b 37869c 86dfcf 9bb6d4','819db9 1d5181 102146','5278a3 2f5182 1b3463 11254c 0a183a'],
['4a5e90 8d96bb f6b79c fcd59b ffe9d3','f7d3ad ea926d 7e4d80','df8f77 b96664 914459 46294f 33224a'],
['082422 14554e 97aaa2 ebd6a3 e5e7c7','bec5ad 618486 234d53','759595 466967 335353 193e3c 102e2b'],
['160d31 3e2459 96547a ef9c9a efa99b','dd729d 66266b 361646','a85c89 884279 542356 311340 20132c']
].entries()){
 const sea=k===1,w=720,H=1024,h=620,mx=[451,333,252,465][k],my=[376,480,340,337][k],r=[56,82,50,43][k]
 const stars=repeat(sea?20:210,()=>`<circle cx="${rnd()*w}" cy="${rnd()*450}" r="${.4+rnd()*1.35}" opacity="${rnd()}" fill="white"/>`)
 const ridges=p[2].split(' ').map((c,j)=>{
  const data=Array.from({length:w+1},(_,i)=>Math.round(h-120+42*j+60*Math.sin(i/200+j*.6)-32*Math.cos(i/66-j*1.3)-16*Math.sin(i/101+j*2)-4*Math.sin(i/7+j)+rnd()*4))
  if(sea)return j<2?`<path fill="#${c}" d="M0 620L0 ${537+j*40}L164 ${580+j*26}L265 620M451 620l180 ${-51+j*31}h100v60z"/>`:''
  if(k===3)return `<g fill="#${c}">${repeat(25,i=>{const y=data[i*29]-rnd()*100;return `<rect x="${i*29}" y="${y}" width="33" height="330"/>${repeat(22,b=>rnd()<.24?`<rect x="${5+i*29+b%3*8}" y="${y+7+Math.floor(b/3)*10}" width="3" height="5" fill="#ffe5a5" opacity="${.3+.66*rnd()}"/>`:'')}`})}</g>`
  return `<path d="M0 1024L${data.map((v,i)=>i+','+v).join(' ')}V1024Z" fill="#${c}"/>`+repeat(255,i=>{
   const x=Math.floor(rnd()*w),y=data[x],t=2+rnd()*j*j*2
   return `<path fill="#${c}" d="M${x} ${y+12}l${t*-.27} 0l${t*.27} ${-14-t}l${t*.27} ${14+t}Z"/>`
  })
 }).join('')
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1024"><defs>${grad('sky',p[0])}${grad('lake',p[1])}<filter id="blur"><feGaussianBlur stdDeviation="19"/></filter></defs>
 <rect width="720" height="670" fill="url(#sky)"/>${stars}
 ${k===0?'<g filter="url(#blur)" opacity=".63"><path fill="none" stroke="#96ffce" stroke-width="34" d="M-35 233Q235 415 461 200T810 50"/><path fill="none" stroke="#65e3ff" stroke-width="16" d="M-10 27Q110 291 415 170T810 21"/></g>':''}
 <circle cx="${mx}" cy="${my}" r="${r+12}" filter="url(#blur)" fill="#fffbd4" opacity=".54"/><circle cx="${mx}" cy="${my}" r="${r}" fill="#fff8dc"/>
 ${ridges}<rect y="${h}" width="720" height="430" fill="url(#lake)"/>
 ${repeat(1120,()=>{const dy=rnd()*400, x=rnd()*900-90, lit=Math.abs(mx-x)<rnd()*(dy*.25+40);return `<path stroke="${lit?'#fff7c1':rnd()>.6?'#080626':'#fff'}" stroke-width="${dy*rnd()/100+1}" opacity="${rnd()*(lit?.87:.25)}" d="M${x} ${h+dy}h${5+rnd()*(lit?25:145)}"/>`})}
 ${k!==1?`<path fill="#${p[2].slice(-6)}" d="M0 670Q130 712 315 726L74 767L0 780ZM720 688Q573 741 461 756L654 765L720 800Z"/>`:''}
 ${k===1||k===0?`<path fill="#232749" d="M302 711h92l-11 9h-69zM351 707h-42l42-76zM355 707h32l-32-52z"/>`:''}</svg>`
 const pixels=await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer()
 for(let i=0;i<pixels.length;i+=3){const a=(rnd()-.5)*11;for(let j=0;j<3;j++)pixels[i+j]=Math.min(255,Math.max(0,pixels[i+j]+a))}
 await sharp(pixels,{raw:{width:720,height:1024,channels:3}}).webp({quality:88}).toFile('art'+k+'.webp')
}
