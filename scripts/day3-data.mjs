// Run offline: node --import tsx scripts/day3-data.mjs [train|compare|final|all]
// Holdout requests are only read if explicitly rebuilding the sealed split.
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {categories} from '../src/library/catalog.ts'
import {searchCatalog,describePattern} from '../src/library/search.ts'

const root=new URL('../data/',import.meta.url)
const read=async name=>JSON.parse(await readFile(new URL(name,root),'utf8'))
const catalog=(await read('ui-catalog.json')).items.map(item=>({...item,category:categories.indexOf(item.category)}))
const byId=new Map(catalog.map(item=>[item.id,item]))
if(catalog.length!==140||byId.size!==catalog.length)throw Error('Review UI catalog changes before rebuilding')
const names={
 train: ['bakery','parcel','gallery','fleet','lecture','orchard','theatre','water','hotel','library','plant','recycling','volunteer','recipe','pool','appliance','ceramics','parking','furniture','customs','quiz','laundry','flower','podcast','fitness','farm','textile','postcard','concert','astronomy'],
 compare:['workshop','lunch','trails','contest','repair','shops','science','translator','cinema','journal','tailor','clouds','scores','aquarium','school'],
 final:['boat','board','museum','warehouse','choir','taxi','adoption','printing','studio','campus','booth','bookclub','camp','language','fund']
}
const devices={app:['iOS','Android'],web:['desktop','mobile','tablet'],both:['iOS','Android','desktop','mobile','tablet']}
const hash=s=>createHash('sha256').update(s).digest('hex')
const blocked=Object.freeze({
 '하단 선택':['share-sheet','summary-sheet'],
 '결과 알림':['progress-toast']
})
function select(project_id,action,surface,role,text,kind){
 // Use a human-assigned action, not a model answer. Require every platform in the brief.
 const applicable=catalog.filter(item=>item.actions[0]===action&&
  devices[surface].every(d=>item.devices.includes(d))&&!blocked[action]?.includes(item.id))
 const platform=surface==='web'?'web':'app'
 const {results}=searchCatalog(applicable,{query:'',project:{idea:text,plan:{features:[]}},
   role,surface:platform,requiredActions:[action],dedupe:false})
 const priority=id=>{
  if(id===kind)return 3
  if((/위치|지도|동네|근처|거리/.test(text)&&['pro-map','pro-map-list'].includes(id))||
     (/일정|시간표|관람권|표를|공연|강연|행사|티켓|입장권/.test(text)&&id==='pro-ticket')||
     (/작가|소개|회원|프로필|연주자/.test(text)&&id==='pro-profile')||
     (/구매|쇼핑|상품|가격|제품|판매/.test(text)&&id==='pro-products')||
     (/다음 달|한 달|월간|매달/.test(text)&&id==='pro-month')||
     (/직접 입력/.test(text)&&id==='pro-direct'))return 2
  return ['pro-map','pro-map-list','pro-profile','pro-ticket','pro-products'].includes(id)?0:1
 }
 const chosen=[]
 const structures=new Set()
 for(const {item,structure} of results.sort((a,b)=>priority(b.item.id)-priority(a.item.id))){
  if(structures.has(structure))continue
  structures.add(structure)
  chosen.push(item.id)
  if(chosen.length===5)break
 }
 if(chosen.length!==5||kind&&!chosen.includes(kind))throw Error(project_id+': candidate set cannot be formed')
 // Never give either provider (or a human reviewer) the original search ranking.
 const seed=id=>hash('ui-pick-day3/v1/'+project_id+'/'+id)
 return chosen.sort((a,b)=>seed(a).localeCompare(seed(b),'en'))
}
function makeRequest(part,[title,action,surface,role,task,text,answer,kind,fixed],i){
 const suffix=names[part][i]
 const project_id=(part==='compare'?'trial':part)+'-'+String(i+1).padStart(2,'0')+'-'+suffix
 if(!title||!suffix||!text||!devices[surface]||!['customer','admin'].includes(role)||!['recommend','clarify','edit'].includes(task))
  throw Error(project_id+' malformed brief')
 if(task==='edit'&&(!kind||!fixed||!describePattern(fixed)||!describePattern(kind)))throw Error(project_id+' missing editable or locked element')
 const elements=task==='edit'?[{id:'focus',kind,locked:false},{id:'fixed',kind:fixed,locked:true}]:[]
 return {project_id,task,text,surface,role,candidate_ids:select(project_id,action,surface,role,text,kind),
  answered:answer?[answer]:[],elements,allowed_targets:task==='edit'?['focus']:[]}
}
const csvCell=v=>'"'+String(v).replaceAll('"','""')+'"'
function ratings(requests){
 const rows=[['프로젝트 ID','작업','기기','사용자','요청','이미 답한 내용','수정 가능 요소','잠긴 요소','UI 번호','UI 이름','평가자 A 점수','A 근거','평가자 B 점수','B 근거','합의 점수','합의 근거']]
 for(const r of requests){
  for(const id of r.candidate_ids){
   rows.push([r.project_id,r.task,r.surface,r.role,r.text,r.answered.join(' / '),r.elements[0]?.kind??'',r.elements[1]?.kind??'',id,byId.get(id).name,'','','','','',''])
  }
 }
 return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\n')+'\n'
}
const split=process.argv[2]??'train'
for(const part of split==='all'?Object.keys(names):[split]){
 if(!Object.hasOwn(names,part))throw Error('Expected train | compare | final | all')
 const briefs=await read('day3/source/'+part+'.json')
 if(briefs.length!==names[part].length)throw Error(part+' length mismatch')
 const requests=briefs.map((row,i)=>makeRequest(part,row,i))
 await writeFile(new URL('day3/'+part+'.json',root),JSON.stringify(requests,null,2)+'\n')
 await writeFile(new URL('day3/'+part+'.csv',root),ratings(requests))
 console.log(part,requests.length,'projects,',requests.length*5,'unlabelled pairs')
}
