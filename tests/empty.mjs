import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
const errors=[]
try{
for(const mobile of [false,true]){
 const p=await b.newPage({offline:true,viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile})
 p.setDefaultTimeout(3400)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,180))})
 const tap=loc=>mobile?loc.first().tap():loc.first().click()
 const btn=name=>p.getByRole('button',{name,exact:true})
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('uipick.v1.projects')))
 await p.goto(pathToFileURL('UI-PICK-Demo.html').href)
 await tap(p.locator('.art-pet.home-sample'))
 const original=(await state())[0]
 await tap(p.locator('.u-current'));await tap(btn('스터디 모집'))
 await tap(p.locator('.u-current'));await tap(btn('내 프로젝트'))
 for (const n of [1,0]){
   await tap(p.locator('.home-files-list [title="삭제"]'))
   await tap(p.locator('dialog').getByRole('button',{name:'삭제',exact:true}))
   await p.waitForTimeout(180)
   assert.equal((await state()).length,n)
   if(n===1)assert.equal((await state())[0].name,original.name)
 }
 await p.locator('.home-empty').waitFor()
 await p.reload()
 await tap(btn('내 프로젝트'))
 await p.locator('.home-empty').waitFor()
 assert.deepEqual(await state(),[])
 await p.waitForTimeout(350)
 await p.screenshot({path:'evidence/empty-'+(mobile?'mobile':'desktop')+'.png'})
 await p.locator('input[type=file]').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,project:original}))})
 await p.locator('.editor').waitFor()
 assert.equal((await state())[0].name,original.name)
 await tap(p.locator('.u-current'));await tap(btn('내 프로젝트'))
 await tap(p.locator('[title="삭제"]'));await tap(p.locator('dialog .primary'))
 await tap(btn('아이디어 입력하기'))
 await tap(btn('빈 화면에서 시작'))
 await p.locator('.editor').waitFor()
 assert.equal((await state())[0].screens[0].elements.length,0)
 console.log('PASS delete all, reload empty, import and create again',mobile?'mobile':'desktop')
 await p.close()
}
assert.deepEqual(errors,[])
}finally{await b.close()}
