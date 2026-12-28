import {briefName} from '../intake/model'

type Section = 'purpose' | 'home' | 'flow' | 'features' | 'style' | 'excluded' | 'future' | 'context' | 'body'

const documentTitle=/^(.{1,36}?)\s+(?:앱\s+|서비스\s+)?(?:기획서|요구사항\s*정의서|Product Requirements(?: Document)?|PRD)$/i
const cleanHeading=(line:string)=>line.trim().replace(/^#{1,6}\s+/,'')
 .replace(/^(?:[①-⑳]|\d{1,2}[.)]|[IVXⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]+\.)\s+/,'').replace(/\*\*/g,'').trim()

export function splitProductBriefs(input:string){
 const lines=input.split(/\r?\n/)
 const starts:number[]=[]
 let previous=''
 for(const [index,line] of lines.entries()){
  const title=documentTitle.exec(cleanHeading(line))?.[1].replace(/\s+/g,' ').trim().toLowerCase()
  if(title&&title!==previous){starts.push(index);previous=title}
 }
 if(starts.length<2)return [input]
 return starts.map((start,i)=>lines.slice(i?start:0,starts[i+1]).join('\n'))
}

const headings: [Section, RegExp][] = [
 ['purpose', /^(?:서비스|앱|제품|프로젝트|기획)?\s*(?:개요|소개|목표|목적|한 줄 소개)$|^(?:기획 배경 및 목표|문제 정의|해결할 문제|overview|product goal|objective)$/i],
 ['home', /^(?:홈|메인|첫)\s*(?:화면|페이지)(?:\s*(?:구성|설계))?$|^home(?: screen)?$/i],
 ['flow', /^(?:사용자|이용|사용|화면|서비스)?\s*(?:이용\s*)?(?:흐름|시나리오|여정|동선)$|^(?:user flow|journey)$/i],
 ['features', /^(?:(?:MVP|핵심|주요|필수|상세|기능|화면|사용자)\s*)?(?:요구사항|기능(?:\s*(?:목록|정의|구성))?|화면 구성|구현 범위|MVP|functional requirements|features)$/i],
 ['style', /^(?:UI\/UX\s*)?(?:디자인|스타일|시각 디자인|디자인 가이드|디자인 방향|visual design|style)$/i],
 ['excluded', /^(?:제외(?:\s*범위)?|범위\s*외|out of scope)$/i],
 ['future', /^(?:미구현|향후\s*(?:계획|개발|기능|확장)|후속\s*(?:개발|기능)|추후\s*개발|로드맵|roadmap|future work)$/i],
 ['context', /^(?:개발\s*(?:기술|계획|일정|환경)|구현\s*(?:계획|방식)|기술\s*(?:스택|설계)|(?:API|DB|시스템|데이터베이스)\s*(?:설계|구조)|보안(?:\s*정책)?|비기능\s*요구사항|경쟁(?:사|\s*서비스)(?:\s*분석)?|시장\s*조사|참고\s*(?:자료|사례)|기획\s*배경|기대\s*효과|목차|담당자|일정|technology stack|architecture|competitive analysis|background)$/i],
]

// Preserve the source in the project. These sections are used only for UI inference.
export function readProductBrief(input:string){
 const lines=input.split(/\r?\n/)
 const buckets:Record<Section,string[]>={purpose:[],home:[],flow:[],features:[],style:[],excluded:[],future:[],context:[],body:[]}
 let section:Section='body'
 let sections=0
 let name=briefName(input)
 for(const [index,raw] of lines.entries()){
  const line=raw.trim()
  if(!line)continue
  const clean=cleanHeading(line)
  const [title,...rest]=clean.split(/[:：]/)
  const hit=headings.find(([,pattern])=>pattern.test(title.trim()))
  if(hit){
   section=hit[0]
   sections++
   const body=rest.join(':').trim()
   if(body)buckets[section].push(body)
   continue
  }
  if(index<4&&/프로젝트학기제|학년도.{0,10}학기/.test(clean))continue
  const cover=index<8&&clean.match(documentTitle)
  if(cover){name ||=cover[1];continue}
  if(name&&documentTitle.exec(clean)?.[1]===name)continue
  if(/^#{1,6}\s/.test(line)&&(['context','excluded','future'].includes(section)))section='body'
  buckets[section].push(line)
 }
 const structured=sections>=2||lines.length>=3&&/기획서|요구사항\s*정의서|프로젝트학기제|\bPRD\b/i.test(input)
 if(!structured)return {text:input,name:briefName(input),purpose:'',structured:false,missingPurpose:false}
 // Inline notes also occur in PDFs and in prose between headings.
 const userFacing=(value:string)=>value.split(/(?<=[.!?。])\s+|\s*[；;]\s*/).filter(sentence=>
  !/(?:향후|추후|후속|나중에|차기\s*버전).{0,48}(?:추가|개발|지원|도입|범위|예정)|(?:추가|개발|도입|지원).{0,24}(?:후속|미구현|검토 대상)|(?:DB|서버|백엔드|API)(?:는|에서|가).{0,60}(?:저장|검사|처리|검증)|^\s*(?:단위 테스트|중복\s*예약\s*방지|예약\s*중복\s*방지)\s*$/.test(sentence)
 ).join(' ')
 // Explicit home tasks precede the purpose, then the workflow and other requirements.
 const featureText=[...buckets.home,...buckets.purpose,...buckets.flow,...buckets.features,...buckets.body]
  .map(userFacing).filter(Boolean)
 const limits=buckets.excluded.filter(line=>line.length<100).slice(0,12)
  .map(line=>line.replace(/^[-*•]\s*/, '').replace(/[.!?。]+$/, '')+' 기능은 제외해 주세요.')
 const design=buckets.style.map(line=>'디자인의 참고 대상이나 분위기는 “'+line.replace(/[“”"]/g,'')+'”입니다.')
 return {
  text:[...new Set([...featureText,...limits,...design])].join('\n')||'서비스의 첫 화면',
  purpose:buckets.purpose.map(userFacing).find(Boolean)||buckets.home.map(userFacing).find(Boolean)||featureText[0]||'',
  name,structured:true,missingPurpose:!featureText.length,
 }
}

export const productBrief=(input:string)=>readProductBrief(input).text
