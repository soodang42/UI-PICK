export const friends=['다은','지호','하린','윤재']
export type Bill={id:number;name:string;value:number;by:number;who:number[];cat:number}
export type Transfer={from:number;to:number;value:number}
export const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
export const total=(items:Bill[])=>items.reduce((s,x)=>s+x.value,0)
export const sample:Bill[]=[
 {id:4,name:'레몬 젤라토',value:14500,by:0,who:[0,1,2],cat:0},
 {id:3,name:'해안 마을 페리',value:76000,by:2,who:[0,1,2,3],cat:1},
 {id:2,name:'항구 앞 파스타',value:118000,by:1,who:[1,2,3],cat:0},
 {id:1,name:'친퀘테레 숙소',value:324000,by:0,who:[0,1,2,3],cat:2},
]
export function shares(x:Bill){
 if(!Number.isSafeInteger(x.value)||x.value<1||!x.who.length||new Set(x.who).size!==x.who.length||![x.by,...x.who].every(v=>Number.isInteger(v)&&!!friends[v]))throw Error('잘못된 지출이에요')
 const n=x.who.length
 return x.who.slice().sort((a,b)=>a-b).map(i=>({i,value:Math.floor(x.value/n)})).map((a,j)=>({...a,value:a.value+(j<x.value%n?1:0)}))
}
export function settle(bills:Bill[]){
 const paid=friends.map(()=>0),spent=friends.map(()=>0)
 for(const x of bills){
   paid[x.by]+=x.value
   for(const {i,value} of shares(x))spent[i]+=value
 }
 const balance=paid.map((n,i)=>n-spent[i])
 const net=balance.slice()
 const tx:Transfer[]=[]
 for(let from=0;from<net.length;from++){
  for(let to=0;to<net.length&&net[from]<0;to++){
    if(net[to]<=0)continue
    const value=Math.min(net[to],-net[from])
    tx.push({from,to,value})
    net[to]-=value
    net[from]+=value
  }
 }
 if(net.some(n=>n!==0))throw Error('합계를 확인하세요')
 return {paid,spent,balance,tx}
}
