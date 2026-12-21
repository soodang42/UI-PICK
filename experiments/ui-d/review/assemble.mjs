import {spawnSync} from 'node:child_process'
import {existsSync,cpSync,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {inputs,root,run,exists,here,ui,commit} from './check.mjs'
import {inspect} from './audit.mjs'

let stage='수신 자료 확인'
function execute(script,args=[]){
  stage=script
  console.log('→ '+script)
  if(!exists(script))throw Error(script+' 파일이 없습니다.')
  const res=spawnSync(process.execPath,[...args,'experiments/ui-d/'+script],{
    cwd:root,stdio:'inherit',env:{...process.env,npm_config_offline:'true',PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:'1'}
  })
  if(res.error||res.status!==0)throw Error(script+' 검사 실패 · '+(res.error?.message??res.status))
}
function save(){
  const dir=join(here,'local','backup')
  // A failed build can leave only some of its new capture files in the source
  // directory. Do not overwrite a known-good snapshot with that mixed state.
  if(exists('review/assembly.json')&&exists('review/local/backup/review/review.html')){
    const last=JSON.parse(readFileSync(join(here,'assembly.json'),'utf8'))
    if(!last.ok)return
  }
  for(const name of ['review/review.html','review/results.md','review/progress.json','screens/preview.html','screens/manifest.json','screens/shots']){
    if(!exists(name))continue
    mkdirSync(join(dir,name.split('/')[0]),{recursive:true})
    cpSync(join(ui,name),join(dir,name),{recursive:true})
  }
}
try{
  const input=inputs(true)
  console.log('UI PICK · '+inspect(input).mode)
  execute('review/review.test.mjs',['--test'])
  if(input.parts)execute('parts/check.mjs')
  // Request validation and labels stay with the private Day 11 study.
  stage='이전 통과본 복사'
  save()
  execute('screens/build.mjs')
  execute('screens/check.mjs')
  stage='캡처 확인'
  const built=inspect(inputs())
  if(!built.sj.size||!exists('screens/preview.html'))throw Error('홈 목록 또는 직접 체험 파일이 없습니다.')
  const missing=[...built.sj.keys()].filter(id=>!exists('screens/shots/'+id+'.png'))
  if(missing.length)throw Error('캡처 누락 '+missing.join(', '))
  stage='평가 자료와 결과표 생성'
  await run(undefined,true)
  commit('assembly.json',{ok:true,time:new Date().toISOString(),screens:built.sj.size,mode:built.mode})
  console.log('통합 완료 · experiments/ui-d/review/review.html')
}catch(error){
  const hasBackup=existsSync(join(here,'local/backup/review/review.html'))
  const status={ok:false,time:new Date().toISOString(),stage,error:error.message,backup:hasBackup?'./local/backup/review/review.html':null}
  commit('assembly.json',status)
  console.error('통합 중단 · '+stage+' · '+error.message+(hasBackup?'\n마지막 보관본 · '+status.backup:''))
  process.exitCode=1
}
