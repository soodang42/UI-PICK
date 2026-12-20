import {photoId} from './CanvasModel'
import './Photo.css'

export function Photo({id,shade=[0,0]}:{id:string;shade?:[number,number]}){
 if(!photoId(id))return null
 const group=id.replace(/\d+$/,'')
 const i=+id.slice(group.length)-1
 const n=group==='daily'?4:3
 const center=(row:number)=>100*((row+.5)/n)
 const [t,b]=shade
 return <span className="uip-photo" aria-hidden>
   <span data-plate={group} style={{width:n*103+'cqmax',height:n*103+'cqmax',transform:'translate(-'+center(i%n)+'%,-'+center(Math.floor(i/n))+'%)'}}/>
   {!!(t||b)&&<span className="photo-shadow" style={{background:'linear-gradient(180deg,rgba(4,9,17,'+t/100+'),rgba(4,9,17,'+Math.min(t,b)/100+') 39%,rgba(4,9,17,'+b/100+'))'}}/>}
 </span>
}
