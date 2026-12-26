import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage({viewport:{width:1640,height:900}}),er=[];p.on('pageerror',e=>er.push(e.message));await p.goto(new URL('화면섞기.html',import.meta.url).href);await p.waitForTimeout(500)
const r=await p.evaluate(()=>[...document.querySelectorAll('.phone')].map(x=>{const b=x.querySelector('.body');return [b.scrollHeight-b.clientHeight,b.scrollWidth-b.clientWidth].join()}))
console.log('overflow',r.join(' | '),er);const s=await p.$$('.app');for(let i=0;i<s.length;i++)await s[i].screenshot({path:process.argv[2]+'/mix'+i+'.png'});await b.close()
