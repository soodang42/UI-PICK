import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
const b=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1500,height:1024}})
 await p.goto(pathToFileURL(resolve('preview.html')).href+'?board')
 for(const a of JSON.parse(readFileSync('manifest.json','utf8')).apps){
  await p.selectOption('#project',a.key,{force:true})
  console.log(a.key,await p.evaluate(()=>[...document.querySelectorAll('.stage-wrap:not([hidden]) .device-body')].map(el=>
 [el.innerText.replace(/\n/g,' ').slice(0,13),...[...el.querySelectorAll('svg,canvas,img')].filter(v=>v.getBoundingClientRect().width>80).slice(0,2).map(v=>v.tagName+'.'+v.getAttribute('class')+' '+v.parentElement.className+' '+Math.floor(v.getBoundingClientRect().width)+'x'+Math.floor(v.getBoundingClientRect().height))].join(':')).join(' | ')))
 }
}finally{await b.close()}
