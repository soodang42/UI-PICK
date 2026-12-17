import {useMemo} from 'react'
import {routeMap,type Area} from '../routes/model'
import type {Project} from '../types'
import {label} from './model'
import {categories} from './types'

export function planningLinks(p:Project){
  const areas:Area[]=p.surface==='both'?['app','web']:[p.surface==='web'?'web':'app']
  const roles=p.roles.filter(r=>r.id!=='b'||!p.roles.some(x=>x.id==='a'))
  const available=new Map<string,string>()
  const warnings=new Set<string>()
  for(const area of areas){
    const type=area==='app'?'앱':'웹'
    for(const actor of roles)for(const signed of [false,true]){
      const result=routeMap(p,area,actor.id,signed)
      for(const {page} of result.nodes)available.set(page.id,type+' · '+page.name)
      for(const issue of result.issues)warnings.add([type,actor.name,result.lookup.get(issue.owner)?.name,issue.kind,issue.label].join(' · '))
    }
  }
  const rows=p.planning?.items.filter(i=>i.status==='confirmed').map(i=>({
    ...i,links:i.screenIds.filter(k=>available.has(k)).map(k=>({id:k,title:available.get(k)!}))
  }))||[]
  return {rows,warnings:[...warnings],deferred:p.planning?.deferred||[]}
}

export function Links({p}:{p:Project}){
  const {rows,warnings,deferred}=useMemo(()=>planningLinks(p),[p])
  return <div className="pl-links">
    <p>저장된 기획 기준 · 미결정 {deferred.length}개 · 연결 경고 {warnings.length}개</p>
    {deferred.length>0&&<p>나중에 정할 내용 · {deferred.map(t=>label[t]).join(', ')}</p>}
    {warnings.map(message=><p key={message}>{message}</p>)}
    <table><thead><tr><th>반영한 조건</th><th>연결한 화면과 번호</th></tr></thead>
      <tbody>{rows.map(i=><tr key={i.id}>
        <td><small>{categories[i.kind]}</small>{i.text}</td>
        <td>{i.kind==='exclude'?'제외 조건':!i.links.length?'연결 확인 필요':i.links.map(s=><div key={s.id}>{s.title}<code>{s.id}</code></div>)}</td>
      </tr>)}</tbody></table>
  </div>
}
