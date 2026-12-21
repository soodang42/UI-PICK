import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

export const familyBase={button:'primary-button',nav:'bottom-navigation',dialog:'modal',table:'pro-compare-table'}
export const text=x=>typeof x==='string' && !!x.trim()
export const list=x=>Array.isArray(x)&&x.every(text)
export const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
export const validId=id=>text(id)&&/^[\w.-]+$/.test(id)
export const reviewers=['r1','r2','r3']
const devices=x=>list(x)&&['iOS','Android'].every(d=>x.includes(d))
export function index(arr,field='project_id'){
  assert(Array.isArray(arr),'행 배열이 필요합니다.')
  const out=new Map()
  for(const row of arr){
    const id=row[field]
    assert(validId(id)&&!out.has(id),field+' 누락 또는 중복 '+id)
    out.set(id,row)
  }
  return out
}

export function inspect({manifest,parts,requests,catalog}){
  const apps=manifest?.apps??[], screens=manifest?.screens??[], slots=manifest?.slots??[]
  const sh=index(parts?.items??[],'id'), sj=index(screens,'id')
  const all=index(catalog.items,'id')
  const inventory=[]
  if(parts){
    assert(parts.version===1 && sh.size,'parts/catalog.json의 버전 또는 항목을 확인하세요.')
    for(const p of sh.values()){
      assert(p.id.startsWith('sh-'+p.family+'-')&&Object.hasOwn(familyBase,p.family)&&p.baseId===familyBase[p.family],p.id+' 연결 번호 오류')
      assert(['name','easyName','use','pro','con','caution','structure','interaction'].every(k=>text(p[k]))&&devices(p.devices)&&list(p.tags),p.id+' 필수 설명 또는 지원 기기 오류')
    }
  }
  if(manifest){
    assert(manifest.version===1&&sj.size&&Array.isArray(manifest.slots),'manifest 형식 또는 화면 수 오류')
    index(apps,'key')
    const seen=new Set(), positions=new Set()
    for(const a of apps){
      assert(text(a.prompt)&&text(a.title)&&list(a.variants)&&a.variants.length>0,a.key+' 앱 설명 누락')
      const variants=a.variants.map(id=>{
        const s=sj.get(id)
        assert(s?.appId===a.key&&!seen.has(id)&&/^sj-[\w-]+-\d+$/.test(id),id+' 앱 연결 오류')
        assert(text(s.title)&&text(s.action)&&s.layout&&s.nav&&s.theme&&s.steps?.length,id+' 첫 동작·구성·화면 정보 누락')
        seen.add(id)
        return s
      })
      inventory.push({key:a.key,title:a.title,count:variants.length,
        ...Object.fromEntries(['action','layout','nav'].map(k=>[k,new Set(variants.map(s=>JSON.stringify(s[k]))).size]))})
    }
    assert.equal(seen.size,sj.size,'앱에 속하지 않은 화면')
    for(const s of slots){
      const key=s.screenId+'#'+s.slotId
      assert(sj.has(s.screenId)&&text(s.slotId)&&!positions.has(key),key+' 연결 위치 오류')
      positions.add(key)
      assert(Object.hasOwn(familyBase,s.family)&&familyBase[s.family]===s.baseId,key+' 부품 계열·기존 도감 연결 오류')
      if(parts) assert(sh.get(s.partId)?.family===s.family,key+' 실제 부품 누락 '+s.partId)
    }
  }
  const rows=[],groups=new Map(), bridges=[]
  if(requests){
    const projects=index(requests.requests), intents=index(requests.intent), splits=index(requests.split)
    assert(projects.size>0&&projects.size===intents.size&&intents.size===splits.size,'요청·의도·분할 행 수 불일치')
    const phrases=new Map()
    for(const [id,r] of projects){
      const it=intents.get(id), sp=splits.get(id)
      assert(it&&sp&&validId(sp.group_id)&&it.group_id===sp.group_id&&['train','check'].includes(sp.split),id+' 그룹 또는 분할 오류')
      assert(!groups.has(sp.group_id)||groups.get(sp.group_id)===sp.split,id+' 훈련·확인 그룹 중복')
      groups.set(sp.group_id,sp.split)
      assert(text(r.text)&&r.surface==='app'&&['customer','admin'].includes(r.role)&&list(r.answered)&&Array.isArray(r.elements)&&Array.isArray(r.allowed_targets),id+' 모바일 요청 형식 오류')
      assert(['action','audience','context'].every(k=>text(it[k]))&&['required','preferences','avoid','keep'].every(k=>list(it[k]))&&['synthetic','team'].includes(it.source),id+' 의도 형식 오류')
      const norm=r.text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
      assert(!phrases.has(norm)||phrases.get(norm)===sp.group_id,id+' 동일 문장 그룹 중복')
      phrases.set(norm,sp.group_id)
      if(r.task==='clarify')continue
      assert(r.task==='recommend'&&list(r.candidate_ids)&&r.candidate_ids.length===5&&new Set(r.candidate_ids).size===5,id+' 후보 5개 필요')
      const candidates=r.candidate_ids.map(k=>all.get(k))
      assert(candidates.every(c=>c&&!c.id.startsWith('sh-')&&devices(c.devices)&&text(c.actions?.[0])&&text(c.structure)),id+' 도감 또는 기기 누락')
      assert(new Set(candidates.map(c=>c.actions[0])).size===1&&new Set(candidates.map(c=>c.structure)).size===5,id+' 후보 기능 또는 구조 중복 오류')
      rows.push({...sp, query:[r.text,...r.answered].join(' '), candidates})
    }
    for(const b of [...requests.bridge,...(requests['bridge-only']??[])]){
      const external=(requests['bridge-only']??[]).includes(b)
      assert(validId(b.project_id)&&(external?b.surface==='app'&&text(b.text):projects.has(b.project_id)),b.project_id+' 연결 대상 요청 오류')
      const base=external?familyBase[b.family]:b.baseId
      if(base===null)continue
      assert(Object.hasOwn(familyBase,b.family)&&familyBase[b.family]===base&&text(b.targetAction),b.project_id+' 연결 계열 오류')
      const options=[...sh.values()].filter(p=>p.family===b.family&&p.baseId===base)
      bridges.push({family:b.family,query:external?b.text:projects.get(b.project_id).text,options})
    }
  }
  return {mode:parts?(requests?'모두 수신':'부품만 수신'):(requests?'요청만 수신':'수진 단독'),rows,groups,bridges,inventory,sh,sj,slots,apps}
}

// A quoted reason may include commas, escaped quotes or multiple lines.
export function csv(input){
  const rows=[]
  let row=[],cell='',mode=0
  for(const ch of input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n'){
    if(mode===1){
      if(ch==='"')mode=2
      else cell+=ch
    }else if(ch===','||ch==='\n'){
      row.push(cell.trim())
      cell=''
      mode=0
      if(ch==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
    }else if(ch==='"'){
      assert(!cell||mode===2,'CSV 따옴표 오류')
      if(mode===2)cell+='"'
      mode=1
    }else{
      assert(mode!==2,'CSV 닫는 따옴표 오류')
      cell+=ch
    }
  }
  assert(mode===0,'CSV가 닫히지 않음')
  const keys=rows.shift()
  assert(keys?.join(',')==='project_id,group_id,candidate_id,reviewer,grade,reason','CSV 열 순서 오류')
  return rows.map(r=>{
    assert(r.length===keys.length,'CSV 열 수 오류')
    return Object.fromEntries(keys.map((k,i)=>[k,r[i]]))
  })
}

export function grades(rows,files,consensus=[]){
  const projects=index(rows), ballots=new Map(), seen=new Set()
  const issues={unknown:[],duplicates:[],invalid:[],differences:[],missingConsensus:[],unequalCoverage:[],flat:[]}
  for(const who of reviewers){
    if(!files[who])continue
    for(const v of csv(files[who])){
      const r=projects.get(v.project_id)
      const k=v.project_id+'/'+v.candidate_id, key=k+'/'+who
      if(!r||r.group_id!==v.group_id||!r.candidates.some(c=>c.id===v.candidate_id)){issues.unknown.push(key);continue}
      if(seen.has(key)){issues.duplicates.push(key);continue}
      seen.add(key)
      if(!v.grade)continue
      if(v.reviewer!==who||!/^[012]$/.test(v.grade)||!text(v.reason)){issues.invalid.push(key);continue}
      if(!ballots.has(k))ballots.set(k,[])
      ballots.get(k).push(Number(v.grade))
    }
  }
  for(const [k,values] of ballots)if(new Set(values).size>1)issues.differences.push(k)
  const agreed=index(consensus), ready=[]
  for(const [id,v] of agreed){
    const r=projects.get(id)
    if(!r||!text(v.reason)||!v.grades||Object.keys(v.grades).length!==5||!r.candidates.every(c=>[0,1,2].includes(v.grades[c.id]))){
      issues.invalid.push(id+'/consensus')
    }
  }
  for(const [id,r] of projects){
    const v=agreed.get(id)
    if(!r.candidates.every(c=>ballots.get(id+'/'+c.id)?.length===3)){issues.unequalCoverage.push(id);continue}
    if(!v){issues.missingConsensus.push(id);continue}
    if(issues.invalid.includes(id+'/consensus'))continue
    const labels=Object.values(v.grades)
    if(new Set(labels).size<2){issues.flat.push(id);continue}
    ready.push({...r,grades:v.grades})
  }
  const accepted=[...ballots.values()].reduce((a,b)=>a+b.length,0)
  const clean=!issues.unknown.length&&!issues.duplicates.length&&!issues.invalid.length
  return {issues,accepted,missing:rows.length*15-accepted,clean,ready:clean?ready:[]}
}
