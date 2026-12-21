import type {ReactNode} from 'react'

export type ExploreProps = {
 app:string; v:number; brand:string; object:string; cats:string[];
 items:{i:number;cat:string;name:string;views:number}[]
 mode:'home'|'discover'
 media:(n:number)=>ReactNode;star:(n:number)=>ReactNode
 open:(n:number)=>void; find:(word?:string)=>void; category:(n:number)=>void;filter:()=>void
 saved:number[]; data:Record<string,any>; set:(d:Record<string,any>)=>void
 field:ReactNode
}
