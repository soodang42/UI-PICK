import {useEffect,useRef,useState} from 'react'

// Four offline sound sketches. No microphone or location API is requested.
export function createTrack(context:AudioContext,point:number){
 const rate=context.sampleRate
 const data=context.createBuffer(1,rate*8,rate)
 const samples=data.getChannelData(0)
 let noise=0,seed=3201929+point,phase=0
 const sin=(t:number)=>Math.sin(Math.PI*2*t)
 const notes=[294,370,392,440,494,440,392,330]
 for(let i=0;i<samples.length;i++){
   const t=i/rate
   seed=seed*16807%2147483647
   noise=noise*(point===0?.91:.97)+(seed/2147483647-.5)*.1
   let y=noise*(1+.43*sin(t*.5)+.28*sin(t*.25))
   if(point===1){
     const pulse=t%.83
     phase+=(2200+380*sin(pulse*5)-350*pulse)/rate
     y=y*.22+sin(phase)*.07*Math.pow(Math.max(0,sin(pulse*3.2)),2)*Math.max(0,1-pulse*3)
   }
   if(point===2)y+=.025*sin(t*126+sin(t*.25))*(1+sin(t*.25))
   if(point===3){
     phase+=notes[Math.floor(t*2)%8]*(1+.006*sin(t*7))/rate
     y=y*.18+.085*(sin(phase)+.26*sin(phase*2)+.15*sin(phase*3))*Math.abs(sin(t))
   }
   samples[i]=y*Math.min(1,t*25,(8-t)*25)*.72
 }
 return data
}
export function usePlayback(){
 const ctx=useRef<AudioContext|null>(null)
 const playing=useRef<AudioBufferSourceNode|null>(null)
 const timer=useRef<number|undefined>(undefined)
 const [id,setId]=useState('')
 const [progress,setProgress]=useState(0)
 const [error,setError]=useState(false)
 const stop=()=>{
   if(playing.current){playing.current.onended=null;playing.current.stop();playing.current.disconnect();playing.current=null}
   window.clearInterval(timer.current);setId('');setProgress(0)
 }
 useEffect(()=>{
   const hide=()=>{if(document.hidden)stop()}
   document.addEventListener('visibilitychange',hide)
   return ()=>{document.removeEventListener('visibilitychange',hide);window.clearInterval(timer.current);if(playing.current)playing.current.onended=null;ctx.current?.close();ctx.current=null}
 },[])
 function play(key:string,point:number,from:number,length:number){
   stop()
   if(key===id)return
   try{
     const audio=ctx.current??(ctx.current=new AudioContext())
     audio.resume().catch(()=>{setError(true);stop()})
     const source=audio.createBufferSource()
     source.buffer=createTrack(audio,point)
     source.loop=true
     source.connect(audio.destination)
     const start=audio.currentTime
     source.onended=stop
     source.start(0,from%8,length)
     playing.current=source
     setId(key)
     setError(false)
     timer.current=window.setInterval(()=>setProgress(Math.min(1,(audio.currentTime-start)/length)),60)
   }catch {setError(true);stop()}
 }
 return {id,progress,play,stop,error}
}
