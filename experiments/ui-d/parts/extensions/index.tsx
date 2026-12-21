import type {PartProps} from '../index'
import type {ExtensionProps} from './types'
import type {ComponentType} from 'react'
import registry from './index.json'
import '../styles.css'
import './extensions.css'
import W0 from './list'
import W1 from './detail'
import W2 from './photo'
import W3 from './search'
import W4 from './filter'
import W5 from './sort'
import W6 from './date'
import W7 from './time'
import W8 from './loading'
import W9 from './feedback'
import W10 from './recovery'
import W11 from './empty'
import W12 from './permission'
import W13 from './multi'
import W14 from './steps'
import W15 from './file'
import W16 from './profile'
import W17 from './chat'
import W18 from './message'
import W19 from './inbox'
import W20 from './settings'
import W21 from './like'
import W22 from './bookmark'
import W23 from './invite'
import W24 from './week'
import W25 from './goal'
import W26 from './timer'
import W27 from './checklist'
import W28 from './stats'
import W29 from './chart'
import W30 from './quantity'
import W31 from './range'
import W32 from './map'
import W33 from './cam'
import W34 from './audio'
import W35 from './before-after'
const renderers:Record<string,ComponentType<ExtensionProps>>={
 'list':W0,
 'detail':W1,
 'photo':W2,
 'search':W3,
 'filter':W4,
 'sort':W5,
 'date':W6,
 'time':W7,
 'loading':W8,
 'feedback':W9,
 'recovery':W10,
 'empty':W11,
 'permission':W12,
 'multi':W13,
 'steps':W14,
 'file':W15,
 'profile':W16,
 'chat':W17,
 'message':W18,
 'inbox':W19,
 'settings':W20,
 'like':W21,
 'bookmark':W22,
 'invite':W23,
 'week':W24,
 'goal':W25,
 'timer':W26,
 'checklist':W27,
 'stats':W28,
 'chart':W29,
 'quantity':W30,
 'range':W31,
 'map':W32,
 'cam':W33,
 'audio':W34,
 'before-after':W35
}
export function Extension(p:PartProps){
 const info=registry.items.find(x=>x.id===p.id)
 if(!info||!renderers[info.family])return <div role="alert">알 수 없는 확장 부품입니다.</div>
 const Widget=renderers[info.family]
 return <div data-part={p.id} className="uid-parts up-ext" key={p.id}>
  <fieldset disabled={p.disabled||p.busy} aria-label={p.label}>
    {p.busy&&<small role="status">처리 중</small>}
    <Widget {...p} variant={Number(p.id.slice(-2))}/>
  </fieldset>
 </div>
}
