import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {aggregate} from './aggregate-core.mjs'
export {aggregate}

const rate=(n,total)=>n+' / '+total+' ('+(100*n/total).toFixed(1)+'%)'
export function report(files,read=readFileSync){
 if(files.length!==3)throw Error('사용법  node aggregate.mjs A.json B.json C.json')
 const data=files.map((file,i)=>{
  try{return JSON.parse(read(file,'utf8').replace(/^\uFEFF/,''))}
  catch{throw new Error((i+1)+'번 파일을 읽지 못했습니다. 경로와 JSON 형식을 확인하세요.')}
 })
 const r=aggregate(data)
 return [
  'UI PICK · 추천평가 3개 파일 · 버전 '+r.version,
  '중복 요청 제외  '+r.duplicates+'건',
  '문장 통과  '+rate(r.passed,r.sentences),
  '기능 일치  '+rate(r.matched,r.expected),
  '누락 기능  '+(r.expected-r.matched)+'개 · 추가 그룹  '+r.extraGroups+'개'
 ].join('\n')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{console.log(report(process.argv.slice(2)))}
 catch(error){console.error(error.message);process.exitCode=1}
}
