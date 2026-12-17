import type {CardPartStyle,El} from '../../types'

export const partNames:Record<string,string>={
 title:'제목',heart:'하트 버튼',edition:'상단 문구',name:'이름',status:'교환 상태',arrow:'상세 화살표',
 detail:'상세 버튼',prev:'이전 버튼',next:'다음 버튼',dots:'페이지 표시',counter:'카드 번호'
}
export const cardLayers:Record<string,string[]>={
 poster:['title','heart','edition','name','status','arrow','prev','dots','next'],
 stack:['title','heart','name','status','detail','prev','next'],
 grid:['title','heart','name','status','detail','counter'],
 carousel:['title','heart','name','status','counter','prev','dots','next'],
 ticket:['title','heart','edition','name','status','detail','prev','dots','next'],
 film:['title','heart','name','status','detail','counter']
}
export const designKey=(el:El)=>el.type.slice('app-cards-'.length)
export const readPart=(el:El,name:string):CardPartStyle=>el.parts?.[designKey(el)+'.'+name]||{}
export type PartEditor={active:string;select:(name:string)=>void;change:(name:string,value:CardPartStyle,how:string)=>void}
