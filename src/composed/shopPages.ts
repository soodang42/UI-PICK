import {wareOf} from './artCues'
import type {Block,Kind,Page} from './schema'

export type Selling={text:string;said?:string;noun:string;used?:boolean;meals?:boolean;kinds:Kind[];look?:Block['look'];block:(kind:Kind)=>Block}
const without=(what:string,text:string)=>new RegExp(`(?:${what}).{0,6}(?:없|빼|제외|말고)`).test(text)
export const hasCart=(s:Pick<Selling,'text'|'used'|'kinds'>)=>!s.used&&s.kinds.includes('list')&&!without('장바구니',s.text)
// After a shop's home: look closely, collect, order. Used goods are asked
// about instead of ordered. Only kinds the request already has are used.
export function shopPages(s:Selling,home:string,others:(skip:Kind[],most:number)=>Page[]):Page[]|undefined{
 const main=(['cards','list'] as Kind[]).find(k=>s.kinds.includes(k))
 if(!main||!s.block(main).items.every(i=>/\d원/.test(i.split('|')[1]||'')))return
 const cart=hasCart(s),orders=!s.used&&!without('주문|결제|구매',s.text),kept:Kind=s.kinds.includes('list')?'list':main
 const ware=wareOf(s.noun,s.said||s.text)
 const part=(kind:Kind,view:'detail'|'bag'|'placed',label:string):Block=>{const {look:_,month:__,...b}=s.block(kind);return {...b,items:s.block(main).items,label,span:'full',part:{view,...(ware?{fields:[ware]}:{})}}}
 const go=(label:string,to:string):Block=>({kind:'button',label,items:[to],span:'full',look:s.look})
 // How to receive the food is decided where it is ordered.
 const receive=cart&&s.meals&&s.kinds.includes('choice')&&s.block('choice')
 // Looking for goods, goods kept for later, a talk with the seller and where
 // the food is: each in the pictures and prices of the home.
 const plain=(b:Block)=>{const {look:_,month:__,...rest}=b;return {...rest,span:'full' as const}},wares=ware?{fields:[ware]}:{}
 const renew=(p:Page):Page=>({...p,blocks:p.blocks.flatMap((b):Block[]=>b.part?[b]:b.kind==='search'?[{...plain(b),part:{view:'find',tight:true}},{...plain(s.block(main)),label:s.meals?'주문할 수 있는 메뉴':'모든 '+(/상품$/.test(s.noun)?'상품':s.noun),part:{view:'goods',...wares}}]:
  s.used&&b.kind==='list'&&main!=='list'?[{...plain(b),items:s.block(main).items,part:{view:'wish',...wares}}]:s.used&&b.kind==='chat'?[{...plain(b),part:{view:'talk',fields:['상품']}}]:
  s.meals&&b.kind==='map'&&b.items.length===2?[{...plain(b),part:{view:'mapview',fields:['배달']}}]:[b])})
 const skip:Kind[]=[main,...(cart||orders?[kept]:[]),...(receive?['choice' as Kind]:[])]
 const rest=others(skip,cart?3:4).map(renew),name=(s.meals?'메뉴':'상품')+' 상세'
 const holds=(kind:Kind)=>rest.find(p=>p.blocks.some(b=>b.kind===kind))?.name
 const chat=s.used&&holds('chat'),wish=s.used&&holds('list')
 const next=cart?go('장바구니에 담기','장바구니'):orders?go('바로 주문하기','주문 완료'):chat?go('채팅으로 문의하기',chat):wish?go('찜한 상품 보기',wish):undefined
 return [{name,blocks:[part(main,'detail',name),...(next?[next]:[])]},...rest,
  ...(cart?[{name:'장바구니',blocks:[part(kept,'bag','장바구니'),
   ...(receive?[{...receive,...(/정렬$/.test(receive.label)?{label:'어떻게 받을까요?',items:['배달로 받기','가서 받기']}:{}),span:'full' as const}]:[]),...(orders?[go('주문하기','주문 완료')]:[])]}]:[]),
  ...(orders?[{name:'주문 완료',blocks:[part(kept,'placed','주문이 완료됐어요'),go('홈으로 가기',home)]}]:[])]
}
