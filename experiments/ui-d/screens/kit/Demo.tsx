import {Controls} from './Controls'
import {Milestones} from './Milestones'
import {Explore} from './Explore'
import type {entries} from '../ranker/model'

export function Demo({sample,app,v}:{sample:typeof entries[number],app:any,v:number}){
 const Widget=sample.actions.some(t=>['진행 표시','결과 알림','날짜 선택'].includes(t))?Milestones:
  sample.actions.some(t=>['목록 탐색','상세 보기'].includes(t))?Explore:Controls
 return <Widget id={sample.id} app={app} v={v}/>
}