// These are controls on the shipped home screen. Never mount a demo to test a route.
export function routeStep([app,step]) {
 const visible=n=>n.getBoundingClientRect().height>0&&n.getBoundingClientRect().width>0&&!n.closest('[inert]')
 const phones=[...document.querySelectorAll('.phone')].filter(visible)
 return phones.map((s,v)=>{
 const id=s.dataset.id
 const text=n=>n?.getAttribute('aria-label')||n?.textContent?.trim()||''
 const check=(ok,msg)=>{if(!ok)throw Error(id+' · '+msg)}
 const navs=[...s.querySelectorAll('nav:not(.cl-tools)')].filter(visible)
 const nav=navs.at(-1),buttons=nav?[...nav.querySelectorAll('button')].filter(visible):[]
 const input=()=>[...s.querySelectorAll('input:not([type=range]):not([type=file]):not([type=number]):not([type=checkbox])')].find(visible)
 const exact=t=>buttons.find(b=>text(b)===t)
 const entry=buttons.find(n=>n.dataset.navKey==='search')
 if(step==='home'){
   check(navs.length===1,'expected one bottom menu, got '+navs.length)
   check(buttons.length>=3&&buttons.length<=5,'button count '+buttons.length)
   const r=s.getBoundingClientRect(),d=nav.getBoundingClientRect()
   check(!s.querySelector('.nb-root,[data-story]'),'separate preview opened')
   const overflow=[],short=[],covered=[]
   for(const n of buttons){
    const b=n.getBoundingClientRect(),word=n.querySelector('.xpl-word')
    if(b.left<r.left-1||b.right>r.right+1||b.bottom>r.bottom+1||(word?.offsetWidth&&word.scrollWidth>word.clientWidth+1))overflow.push(text(n))
    if(Math.min(b.width,b.height)<34)short.push(text(n))
    if(!n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))covered.push(text(n))
   }
   return {id,tabs:buttons.map(text),style:nav.dataset.dock||nav.className||app,tabY:Math.round(d.top-r.top),overflow,short,covered}
 }
 if(step==='start'){
   let btn=entry
   if(!btn){
    const cmd={audio:'보관함',basket:'상품 검색',cardcase:'짐 목록',circle:'검색',loop:'프리셋 찾기',lost:'찾기',perks:'메뉴 검색',podcast:'검색',resale:'검색',shelter:'좌석 찾기',sky:'시간 찾기',stage:'검색',stay:'검색',stitch:'도안 검색',tide:'보관함'}
    btn=app==='podcast'&&v===2?s.querySelector('[aria-label="검색 열기"]'):exact(cmd[app])
    if(input()&&['stay','podcast','loop','stitch','resale','cardcase'].includes(app))btn=null
   }
   if(btn){const t=text(btn);btn.click();return t}
   check(input(),'no entry control')
   input().focus({preventScroll:true});return '검색창 열기'
 }
 if(step==='type'){
   if(app==='sky'){
     const picker=s.querySelector('.skx-pick button:nth-child(2)')
     check(picker,'no date selector');picker.click();return '내일'
   }
   const field=input();check(field,'no search input')
   const title=s.querySelector('[data-find-result] b')?.textContent
   const native={audio:'소리',basket:'당근',cardcase:'충전기',circle:'유나',loop:'발라드',lost:'검정',perks:'비빔밥',podcast:'밤',resale:'실버',shelter:'창가',stage:'연습',stay:'제주',stitch:'목도리',tide:'코발트'}
   for(const row of s.querySelectorAll('.an-row')){
    check(row.offsetHeight+1>=row.firstElementChild.offsetHeight,'result height')
    check(row.clientWidth+1>=row.scrollWidth-10,'result width')
   }
   const q=title||native[app]
   check(q,'no candidate')
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,q)
   field.dispatchEvent(new Event('input',{bubbles:true}))
   return q
 }
 if(app==='sky'){check(s.querySelector('.skx-pick button:nth-child(2)')?.getAttribute('aria-pressed')==='true','date lost');return 'date'}
 const field=input();check(field?.value,'input lost')
 const row=s.querySelector('[data-find-result]')
 if(s.querySelector('.an-find')){
  check(row&&row.querySelector('b')?.textContent.replace(/\s+/g,'')===field.value.replace(/\s+/g,''),'result mismatch')
  if(step==='open')row.click()
  return 'linked'
 }
 return 'native'
 })
}
