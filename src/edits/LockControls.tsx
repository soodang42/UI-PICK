import type {El,LockProperty} from '../types'
import {lockNames} from './locks'
export function Locks({el,change}:{el:El;change:(el:El)=>void}){
 return <details className="ins-fold se-locks"><summary>속성별 잠금</summary><div className="se-properties">{(Object.keys(lockNames) as LockProperty[]).map(key=><label key={key}><input aria-label={lockNames[key]+' 잠금'} type="checkbox" checked={!!el.locks?.[key]} disabled={el.locked} onChange={e=>change({...el,locks:{...el.locks,[key]:e.target.checked}})}/>{lockNames[key]}</label>)}</div><p className="u-sub">잠긴 속성은 직접 편집·그룹 이동·교체·전체 스타일·AI 수정에서도 유지해요.</p></details>
}
