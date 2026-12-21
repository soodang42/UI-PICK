import {useEffect,useState,useRef,type RefObject} from 'react'

// Local, loopable noise layers. No playback context exists before an explicit Play.
function source(ctx:AudioContext,index:number,sink:AudioNode){
 const rate=ctx.sampleRate,n=rate*12,buf=ctx.createBuffer(1,n,rate)
 const data=buf.getChannelData(0)
 let low=0,mid=0,pop=0,angle=0,f=0
 for(let i=0;i<n;i++){
   const t=i/rate,noise=Math.random()*2-1
   low+=.032*(noise-low);mid+=.18*(noise-mid)
   const fade=Math.min(1,i/(rate*.018),(n-1-i)/(rate*.018))
   if(index===0){
     const swell=.58+.29*Math.sin(t*Math.PI/3)+.12*Math.sin(5*t*Math.PI/6)
     data[i]=Math.tanh((mid+low)*2.3)*swell*fade
   }else if(index===1){
     if(Math.random()<9/rate){pop=.42;angle=0;f=(470+Math.random()*1030)*Math.PI*2/rate}
     angle+=f;pop*=.998
     data[i]=((noise-mid)*.25+mid*.42+Math.sin(angle)*pop)*fade
   }else{
     data[i]=Math.tanh(low*4)*(.68+.14*Math.cos(t*Math.PI/6)+.14*Math.sin(t*Math.PI/2))*fade
   }
 }
 const src=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),gain=ctx.createGain()
 gain.gain.value=0
 src.buffer=buf;src.loop=true;eq.type=index===1?'highpass':'lowpass'
 eq.frequency.value=[1750,540,580][index];eq.Q.value=.24
 src.connect(eq).connect(gain).connect(sink)
 src.start(0,index*3)
 return gain.gain
}
function create(){
 const ctx=new AudioContext()
 try{
   const out=ctx.createGain()
   out.gain.value=0;out.connect(ctx.destination)
   const bands=[0,1,2].map(i=>source(ctx,i,out))
   return {
     ctx,
     levels(values:number[]){bands.forEach((gain,i)=>gain.setTargetAtTime(values[i]/100,ctx.currentTime,.055))},
     timer(seconds:number){
       const time=ctx.currentTime
       out.gain.cancelScheduledValues(time)
       out.gain.setValueAtTime(out.gain.value,time)
       out.gain.linearRampToValueAtTime(.026,time+.5)
       if(seconds){
         out.gain.setValueAtTime(.026,time+seconds-5)
         out.gain.linearRampToValueAtTime(0,time+seconds)
       }
     },
     close(){out.disconnect();void ctx.close()}
   }
 }catch(e){void ctx.close();throw e}
}

const stopOthers='night:solo'
export function useMixer(root:RefObject<HTMLDivElement|null>,levels:number[],mins:number){
 const engine=useRef<ReturnType<typeof create>|null>(null)
 const [on,light]=useState(false),[remaining,count]=useState(0),[message,warn]=useState('')
 const end=useRef(0)
 function stop(){
   const p=engine.current
   engine.current=null
   p?.close()
   light(false);count(0)
 }
 function rewind(next:number){
   if(!engine.current)return
   engine.current.timer(next*60)
   end.current=next?Date.now()+next*60000:0
   count(next*60)
 }
 function toggle(){
   warn('')
   if(engine.current){stop();return}
   if(!levels.some(Boolean)){warn('한 가지 이상의 소리를 켜 주세요.');return}
   if(document.hidden||!root.current?.getClientRects().length)return
   window.dispatchEvent(new Event(stopOthers))
   try{
     const p=engine.current=create()
     p.levels(levels)
     rewind(mins)
     light(true)
     p.ctx.resume().catch(()=>{if(engine.current===p){stop();warn('재생이 차단됐어요. 브라우저에서 소리를 허용해 주세요.')}})
   }catch{stop();warn('이 기기에서 소리를 재생할 수 없어요.')}
 }
 useEffect(()=>{
   warn('')
   if(!levels.some(Boolean))stop()
   else engine.current?.levels(levels)
 },[levels])
 useEffect(()=>{
   if(!on)return
   const node=root.current!
   function watch(){
     if(document.hidden||!node.getClientRects().length||node.closest('[inert],[hidden]')||document.querySelector('dialog[open]')){stop();return}
     if(!end.current)return
     const left=Math.ceil((end.current-Date.now())/1000)
     if(left<=0){stop();warn('정한 시간이 되어 소리를 껐어요.')}
     else count(left)
   }
   const timer=window.setInterval(watch,400)
   const observer=new IntersectionObserver(es=>{if(!es[0].isIntersecting)stop()})
   observer.observe(node)
   document.addEventListener('visibilitychange',watch)
   window.addEventListener('pagehide',stop)
   window.addEventListener(stopOthers,stop)
   return ()=>{
     clearInterval(timer);observer.disconnect()
     document.removeEventListener('visibilitychange',watch)
     window.removeEventListener('pagehide',stop)
     window.removeEventListener(stopOthers,stop)
   }
 },[on,root])
 useEffect(()=>()=>{engine.current?.close();engine.current=null},[])
 return {on,remaining,toggle,stop,rewind,message}
}
