import {fieldsOf} from './entries'
export const likes=/^(?:좋아요|공감|추천|하트)\s*[\d,]+/,talks=/^(?:댓글|답글|답변)\s*[\d,]+/,seats=/^(\d+)\s*\/\s*(\d+)명?$/
export const timed=/\d:\d\d|^(?:방금|오늘|어제|그저께)|[월화수목금토일]요일|(?:분|시간|일)\s*전/
// The topics people can pick: what the rows really use, or the usual ones.
export function topicsFrom(items:string[],usual:string[]=[]){
 const parts=items.flatMap(s=>s.split('|').slice(1).join(' · ').split(' · '))
 if(usual.slice(1).some(t=>parts.includes(t)))return usual
 const field=fieldsOf(items).find(f=>f.kind==='pick'&&f.values.length>1&&!f.values.some(v=>likes.test(v)||talks.test(v)||seats.test(v)||timed.test(v)))
 return field?['전체',...field.values.slice(0,5)]:usual
}
