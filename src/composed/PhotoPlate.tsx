import {photoId} from './CanvasModel'
import {artId,validArtwork} from './ProjectArt'
import './Photo.css'

export function Photo({id,shade=[0,0],artwork}:{id:string;shade?:[number,number];artwork?:string}){
 if(!photoId(id))return null
 const custom=artId(id)
 if(custom&&!validArtwork(artwork))return null
 const group=id.replace(/\d+$/,'')
 const i=+id.slice(group.length)-1
 const n=group==='daily'?4:3
 const center=(row:number)=>100*((row+.5)/n)
 const [t,b]=shade
 return <span className="uip-photo" aria-hidden>
   {custom?<img alt="" draggable={false} data-plate="art" src={artwork}
    style={{width:'100%',height:'100%',objectFit:'cover',left:0,top:0}}/>:
    <span data-plate={group} style={{width:n*103+'cqmax',height:n*103+'cqmax',transform:'translate(-'+center(i%n)+'%,-'+center(Math.floor(i/n))+'%)'}}/>}
   {!!(t||b)&&<span className="photo-shadow" style={{background:'linear-gradient(180deg,rgba(4,9,17,'+t/100+'),rgba(4,9,17,'+Math.min(t,b)/100+') 39%,rgba(4,9,17,'+b/100+'))'}}/>}
 </span>
}
