import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {digest,inspect,reviewers} from './audit.mjs'
import {panel,root,ui,here,tally} from './check.mjs'

// Fixed before reviewing the screenshots. Order 60 app keys by digest(['D10-home-v1',key]),
// keep the first ten and use variant indices 0, 1, 2 cyclically. Never substitute a missing home.
export const selected=Object.freeze([
  'sj-perks-01','sj-post-02','sj-walk-03','sj-lost-01','sj-app-02',
  'sj-closet-03','sj-scanner-01','sj-court-02','sj-kiosk-03','sj-laundry-01'
])
const text=path=>readFileSync(path,'utf8').replace(/^\uFEFF/,'').replaceAll('\r\n','\n')
const read=path=>JSON.parse(text(path))
const toJSON=value=>JSON.stringify(value,null,2)+'\n'
const base=join(root,'.local','review-d10')
const short=round=>round.slice(0,8)
const shifts={r1:0,r2:3,r3:7}
function rotate(list,shift){return [...list.slice(shift),...list.slice(0,shift)]}
export const name=(round,person,ext)=>'home-'+short(round)+'-'+person+'.'+ext

export function makePacket(manifest,shot){
  const {apps,sj}=inspect({manifest,catalog:{items:[]}})
  const chosen=selected.map(id=>{
    const screen=sj.get(id)
    assert(screen,'고정 대상이 없어요. 다른 홈으로 대체하지 않습니다. '+id)
    const {title,prompt,key}=apps.find(a=>a.key===screen.appId)
    const img=shot(id)
    assert(img,'홈 캡처 누락 '+id)
    return {title,prompt,key,id,img,code:digest([prompt,id,img]).slice(0,24)}
  })
  assert.equal(new Set(chosen.map(c=>c.key)).size,10,'서로 다른 앱 열 개가 필요합니다.')
  assert.equal(new Set(chosen.map(c=>c.img)).size,10,'같은 홈 캡처를 두 번 포함할 수 없어요.')
  const snapshot=chosen.map(({img,...rest})=>rest)
  const round=digest(['UI PICK D10 v1',snapshot,shifts,text(join(here,'panel.tpl'))])
  const orders={},files={},checksums={}
  const byId=new Map(chosen.map(c=>[c.id,c.img]))
  for(const reviewer of reviewers){
    const order=rotate(chosen,shifts[reviewer])
    orders[reviewer]=order.map(c=>c.code)
    const state={apps:order.map(c=>({title:c.title,prompt:c.prompt,variants:[c.id]})),bridges:[],sh:new Map()}
    const output=panel(state,id=>byId.get(id),false,{round,reviewer})
    assert.deepEqual([...output.pairs.keys()],orders[reviewer])
    const file=name(round,reviewer,'html')
    files[file]=output.html.replaceAll('\r\n','\n')
    checksums[file]=digest(files[file])
  }
  const roster={round,homes:snapshot,orders,checksums}
  return {roster,files}
}

export function validatePacket({round,homes,orders,checksums},dir){
  assert(/^[a-f0-9]{64}$/.test(round),'버전 번호 오류')
  assert.deepEqual(homes.map(h=>h.id),selected,'고정 대상 목록이 바뀌었어요.')
  assert.equal(new Set(homes.map(h=>h.code)).size,10,'시안 번호 중복')
  for(const person of reviewers){
    const file=name(round,person,'html')
    const html=text(join(dir,file))
    assert.equal(digest(html),checksums[file],file+' 평가 파일이 바뀌었어요.')
    const data=JSON.parse(html.match(/<script type="application\/json" id="bundle">([\s\S]+?)<\/script>/)?.[1]??'null')
    assert.deepEqual(data?.fixed,{round,reviewer:person},file+' 평가자·버전 불일치')
    const order=rotate(homes,shifts[person])
    assert.deepEqual(orders[person],order.map(h=>h.code),'시안 순서가 달라요.')
    assert.deepEqual(data.apps,order.map(({title,prompt,code})=>({title,prompt,shots:[code]})),file+' 평가 요청 또는 노출 순서 불일치')
    assert.equal(Object.keys(data.shots).length,10)
    for(const h of order){
      const shot=data.shots[h.code]
      assert(shot?.img&&!shot.anchor&&digest([h.prompt,h.id,shot.img]).slice(0,24)===h.code,file+' 홈 버전 불일치')
    }
  }
}

export function savePacket({roster,files},baseDir=base){
  const dir=join(baseDir,short(roster.round))
  mkdirSync(dir,{recursive:true})
  const all={...files,'organizer.json':toJSON(roster)}
  for(const [file,content] of Object.entries(all)){
    const path=join(dir,file)
    if(existsSync(path))assert(text(path)===content,'기존 파일이 다릅니다. 덮어쓰지 않습니다. '+file)
    else writeFileSync(path,content,{flag:'wx'})
  }
  mkdirSync(join(dir,'responses'),{recursive:true})
  validatePacket(roster,dir)
  return dir
}

export function collect(roster,inputs){
  const {round,homes,orders}=roster
  const files={}
  for(const {file,data} of inputs){
    const reviewer=data?.reviewer
    assert(reviewers.includes(reviewer)&&data.kind==='home'&&data.version===1,'홈 평가 파일 형식을 확인하세요.')
    assert(!files[reviewer],reviewer+' 중복 응답입니다. 한 파일만 남겨 주세요.')
    assert(data.round===round,'다른 버전의 평가 파일입니다.')
    assert(file===name(round,reviewer,'json'),reviewer+' 평가자 번호와 파일명이 다릅니다.')
    assert(data.votes&&!Array.isArray(data.votes)&&Object.keys(data.votes).length===10,reviewer+' 홈 10장이 필요합니다.')
    orders[reviewer].forEach((code,i)=>{
      const v=data.votes[code]
      assert(v&&v.order===i&&[0,1,2,null].includes(v.grade)&&typeof v.reason==='string'&&typeof v.known==='boolean',
        reviewer+' 시안·순서·등급·평가 이유 형식을 확인하세요.')
    })
    files[reviewer]=data
  }
  const totals=tally(new Map(homes.map(h=>[h.code,h.id])),files,round)
  const missing=reviewers.filter(p=>!files[p])
  const report={round,missing,remaining:totals.remaining,done:totals.done,pass:null,goal:null}
  // No intermediate preferences. Each person should finish before anybody sees the aggregate.
  if(!totals.remaining){
    report.pass=totals.pass
    report.goal=totals.pass>=8
    report.rows=totals.rows
  }
  return report
}

export function readPacket(code,baseDir=base){
  assert(/^[a-f0-9]{8}$/.test(code),'발급한 버전의 앞 8자리를 적어 주세요.')
  const dir=join(baseDir,code)
  const roster=read(join(dir,'organizer.json'))
  assert(short(roster.round)===code,'폴더와 버전 불일치')
  validatePacket(roster,dir)
  const path=join(dir,'responses')
  const files=readdirSync(path).filter(f=>/\.json$/i.test(f)).sort()
  return collect(roster,files.map(file=>({file,data:read(join(path,file))})))
}

// Recover a team's clean packet without regenerating device-specific pixels or reading responses.
export function restorePacket(code,dir=join(here,'home-round'),baseDir=base){
  assert(/^[a-f0-9]{8}$/.test(code),'발급한 버전의 앞 8자리를 적어 주세요.')
  const html=text(join(dir,name(code,'r1','html')))
  const data=JSON.parse(html.match(/<script type="application\/json" id="bundle">([\s\S]+?)<\/script>/)?.[1]??'null')
  assert(data?.fixed?.reviewer==='r1'&&short(data.fixed.round)===code,'원본 평가 파일 번호를 확인하세요.')
  const packet=makePacket(read(join(ui,'screens','manifest.json')),id=>{
    const item=data.apps?.[selected.indexOf(id)]
    return data.shots?.[item?.shots?.[0]]?.img
  })
  assert.equal(packet.roster.round,data.fixed.round,'현재 화면 목록과 평가 파일의 버전이 달라요.')
  validatePacket(packet.roster,dir)
  return savePacket(packet,baseDir)
}

function main(args){
  if(args.length===2&&args[0]==='--restore'){
    console.log('팀용 평가 파일 3개를 검증했습니다. 기존 응답은 보존합니다.\n'+restorePacket(args[1]))
    return
  }
  if(!args.length){
    const shots=join(ui,'screens','shots')
    const packet=makePacket(read(join(ui,'screens','manifest.json')),id=>{
      const path=join(shots,id+'.png')
      assert(existsSync(path),'홈 캡처 누락 '+id)
      const bytes=readFileSync(path)
      assert(bytes.length>24&&bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a',id+' PNG 형식을 확인하세요.')
      return 'data:image/png;base64,'+bytes.toString('base64')
    })
    const dir=savePacket(packet)
    console.log('고정 홈 10장 · 평가자별 빈 HTML 3개 검증 완료\n'+dir)
    console.log('응답을 responses에 모은 뒤 실행\nnode experiments/ui-d/review/cohort.mjs --collect '+short(packet.roster.round))
    return
  }
  assert(args.length===2&&args[0]==='--collect','지원하는 명령은 발급 또는 --collect 버전번호입니다.')
  const result=readPacket(args[1])
  console.log('고정 홈 10장 · '+(30-result.remaining)+' / 30표 · 세 명이 평가한 홈 '+result.done+'장')
  if(result.missing.length)console.log('미수신 · '+result.missing.join(', '))
  if(result.remaining)console.log('등급과 이유를 모두 입력한 30표가 모일 때까지 판단 보류')
  else{
    console.table(result.rows)
    console.log('세 명 중 두 명 이상이 그대로 쓰고 싶은 홈 '+result.pass+' / 10장 · 8장 목표 '+(result.goal?'도달':'미달'))
    console.log('팀 내부 평가입니다. 전체 앱이나 모델의 성능으로 일반화하지 않습니다.')
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{main(process.argv.slice(2))}catch(e){console.error('평가 파일 확인 중단 · '+e.message);process.exitCode=1}
}
