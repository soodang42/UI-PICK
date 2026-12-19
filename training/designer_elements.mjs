// Offline element measurements of the sanitized HCB documents. No source is executed.
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'

const directory='.local/designer/'
const documents=Object.entries(JSON.parse(readFileSync(directory+'static.json','utf8')))
const metrics={}
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
try{
 const context=await browser.newContext({viewport:{width:1280,height:800},offline:true,javaScriptEnabled:false,
   serviceWorkers:'block',acceptDownloads:false,reducedMotion:'reduce'})
 await context.route('**/*',route=>route.abort())
 async function worker(){
  const page=await context.newPage()
  while(documents.length){
   const [id,html]=documents.pop()
   if(!/^[a-f0-9-]{36}$/.test(id)||!html.startsWith('<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';'))throw Error('Unexpected static input')
   await page.setContent(html,{waitUntil:'load',timeout:7500})
   metrics[id]=await page.evaluate(()=>{
    const labels=[],buttons=[],icons=[],panels=[]
    const quantile=(values,q=.5)=>values.length?[...values].sort((a,b)=>a-b)[Math.round(q*(values.length-1))]:null
    const median=(rows,key)=>quantile(rows.map(r=>r[key]))
    const fraction=(rows,condition)=>rows.length?rows.filter(condition).length/rows.length:null
    const area=innerWidth*innerHeight
    const alpha=s=>s.startsWith('rgba')?Number(s.split(',').at(-1).slice(0,-1)):1
    for(const el of document.querySelectorAll('body *')){
     const r=el.getBoundingClientRect(),s=getComputedStyle(el)
     if(r.width<3||r.height<3||r.right<=0||r.left>=innerWidth||r.top>=innerHeight||
        r.bottom<=0||s.visibility!=='visible'||Number(s.opacity)<.08)continue
     const w=Math.min(innerWidth,r.right)-Math.max(0,r.left)
     const h=Math.min(innerHeight,r.bottom)-Math.max(0,r.top)
     const size=parseFloat(s.fontSize)||0
     const fill=alpha(s.backgroundColor)>.12||s.backgroundImage!=='none'
     const hasText=[...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())
     if(hasText&&size>0){
      const leading=parseFloat(s.lineHeight)/size
      labels.push({size,leading:Number.isFinite(leading)?leading:null,weight:parseFloat(s.fontWeight),
       x:Math.round(Math.max(0,r.left)/4),y:r.top,align:s.textAlign,role:el.localName})
     }
     if(['button','input','select','textarea'].includes(el.localName)||el.getAttribute('role')==='button'||
        (el.localName==='a'&&fill)){
      if(h>=16&&h<=100&&w>=16&&w<=innerWidth*.6)
       buttons.push({height:h,draw:fill,icon:!!el.querySelector('svg'),size,
        round:Math.min(1,2*(parseFloat(s.borderTopLeftRadius)||0)/h)})
     }
     if(el.localName==='svg'&&w<=56&&h<=56&&w>=10&&h>=10)
      icons.push({size:Math.round(Math.sqrt(w*h))})
     if(w*h>area*.009&&w*h<area*.38&&(fill||parseFloat(s.borderTopWidth)>0))
      panels.push({round:Math.min(32,parseFloat(s.borderTopLeftRadius)||0),shadow:s.boxShadow!=='none'})
    }
    const headings=labels.filter(t=>t.role==='h1'||t.role==='h2'||t.size>=25)
    const body=labels.filter(t=>t.size>=12&&t.size<=21)
    const groups=new Map()
    for(const t of labels)groups.set(t.x,(groups.get(t.x)||0)+1)
    const total=labels.length||1
    const distinct=values=>new Set(values).size
    return {
     labels:labels.length,
     bodySize:median(body,'size'),bodyLeading:median(body.filter(t=>t.leading),'leading'),
     headingSize:median(headings,'size'),headingWeight:median(headings,'weight'),
     headingLeading:median(headings.filter(t=>t.leading),'leading'),
     centered:fraction(labels,t=>t.align==='center'),small:fraction(labels,t=>t.size<12),
     aligned:[...groups.values()].filter(n=>n>1).reduce((a,b)=>a+b,0)/total,
     fontGroups:distinct(labels.map(t=>Math.round(t.size))),weightGroups:distinct(labels.map(t=>t.weight)),
     buttons:buttons.length,buttonHeight:median(buttons,'height'),buttonRound:median(buttons,'round'),
     buttonFill:fraction(buttons,t=>t.draw),buttonGlyph:fraction(buttons,t=>t.icon),
     icons:icons.length,iconSize:median(icons,'size'),iconGroups:distinct(icons.map(t=>t.size)),
     panels:panels.length,panelRound:median(panels,'round'),elevated:fraction(panels,t=>t.shadow)
    }
   })
  }
 }
 await Promise.all([worker(),worker(),worker()])
 writeFileSync(directory+'elements.json',JSON.stringify(metrics))
 console.log('Measured',Object.keys(metrics).length,'documents')
}finally{await browser.close()}
