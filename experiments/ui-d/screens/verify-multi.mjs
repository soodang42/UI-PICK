// Works from any current directory. Checks committed artifacts without overwriting them.
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const dir=fileURLToPath(new URL('.',import.meta.url))
process.chdir(dir)
const full=process.argv.includes('--full')
const read=p=>readFileSync(p,'utf8')
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const review='../review/multi/'
const run=(...args)=>{
 console.log('→ node',...args)
 const p=spawnSync(process.execPath,args,{stdio:'inherit',env:{...process.env,REVIEW_FILE:dir+review+'design.html',STUDIO:dir+'preview.html',SHOTS:''}})
 if(p.error)throw p.error
 if(p.status!==0)process.exit(p.status??1)
}
const {apps}=JSON.parse(read('manifest.json'))
assert.equal(new Set(apps.map(a=>a.key)).size,apps.length)
assert.equal(new Set(apps.flatMap(a=>a.variants)).size,apps.length*3)
const html=read('preview.html')
const shots=JSON.parse(html.match(/<script id="home-shots">window\.homeShots=([\s\S]*?)<\/script>/)?.[1]??'{}')
assert.deepEqual(Object.keys(shots).sort(),apps.map(a=>a.key).sort(),'홈 미리보기 누락. capture.mjs 실행 필요')
const recording=JSON.parse(read(review+'playback.json'))
assert.equal(sha(review+recording.file),recording.sha256,'video file mismatch')
if(sha('preview.html')!==recording.source)console.warn('검토 영상 촬영 뒤 실행 파일이 변경되었습니다. 해당 장면을 다시 확인하세요.')
console.log({apps:apps.length,previews:Object.keys(shots).length,characters:html.length})
run('ranker/audit-data.mjs')
run('ranker/train-intent.mjs','--check','--validate')
run('ranker/learn-multi.mjs','--check')
run('ranker/learn-language.mjs','--check')
run('ranker/learn-language.mjs','--expanded','--check')
run('visual/train.mjs','--check')
run('ranker/evaluate-compound.mjs','--dialog')
run('ranker/evaluate-compound.mjs','--external')
run('ranker/evaluate-compound.mjs','--field26','--gate')
run('ranker/evaluate-compound.mjs','--field27','--gate')
run('ranker/evaluate-compound.mjs','--mix28','--gate','--first')
run('ranker/field/check.mjs',review+'recommend.html')
run('ranker/field/check-summary.mjs',review+'recommend.html')
run('--test','--test-concurrency=2','--test-reporter=spec',...('ranker/editor.test.mjs ranker/index.test.mjs ranker/language.test.mjs ranker/compose.test.mjs ranker/multi.test.mjs recommend-language.test.mjs assembly-language.test.mjs assembly.test.mjs kit-preview.test.mjs kit-tools.test.mjs widget.test.mjs portable.test.mjs recommend.test.mjs visual/review-test.mjs compound.test.mjs ranker/field/score.test.mjs ranker/field/aggregate.test.mjs').split(' '))
if(full){
 run('editing.test.mjs')
 run('visual/check-controls.mjs','--release')
 run('check.mjs',...apps.map(a=>a.key))
}
console.log('검사 완료 · 실제 평가·외부 모델 호출 없음')
